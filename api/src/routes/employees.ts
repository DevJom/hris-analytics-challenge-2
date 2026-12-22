import { Router } from 'express';
import { prisma } from '../db.js';
import { currentUser, requireAuth } from '../lib/auth.js';
import { dayKey, daysInRange, isDay } from '../lib/dates.js';
import { AccessLevel, personalInfoAccessLevel, resolveCurrentViewer } from '../lib/personal-info-access.js';
import { logMultiplePersonalInfoAccess, logPersonalInfoAccess, type PersonalInfoDisclosure } from '../lib/personal-info-audit.js';
import { serializeEmployee, serializePersonalInfo } from '../lib/personal-info-serializer.js';

export const employeesRouter = Router();

employeesRouter.use('/employees', requireAuth);

employeesRouter.get('/employees', async (req, res) => {
  const viewer = await resolveCurrentViewer(res);
  if (!viewer) { res.status(403).json({ error: 'Account unavailable.' }); return; }
  // The work directory needs no protected fields. Detail views load them on demand.
  const includePersonalInfo = req.query.includePersonalInfo !== 'false';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  let where = {};
  if (search) {
    const pattern = `%${search}%`;
    const matches = await prisma.$queryRaw<{ id: number }[]>`SELECT id FROM employees
       WHERE first_name || ' ' || last_name ILIKE ${pattern}
          OR employee_no ILIKE ${pattern}
          OR work_email ILIKE ${pattern}`;
    where = { id: { in: matches.map((m) => m.id) } };
  }
  const employees = await prisma.employee.findMany({
    where,
    select: {
      id: true, employeeNo: true, firstName: true, lastName: true, workEmail: true,
      teamId: true, positionId: true, employmentType: true, hireDate: true, endDate: true,
      status: true, team: true, position: true,
    },
    orderBy: { employeeNo: 'asc' },
  });
  const visibleIds = employees.filter((employee) => includePersonalInfo &&
    personalInfoAccessLevel(viewer, employee) !== AccessLevel.DENIED)
    .map((employee) => employee.id);
  const personalRows = visibleIds.length ? await prisma.employeePersonalInfo.findMany({
    where: { employeeId: { in: visibleIds } },
  }) : [];
  const personalById = new Map(personalRows.map((row) => [row.employeeId, row]));
  const disclosures: PersonalInfoDisclosure[] = [];
  const data = employees.map((employee) => {
    const access = personalInfoAccessLevel(viewer, employee);
    const personalInfo = serializePersonalInfo(access, personalById.get(employee.id));
    if (personalInfo && access !== AccessLevel.DENIED) disclosures.push({ employeeId: employee.id, accessLevel: access });
    return serializeEmployee(employee, personalInfo);
  });
  try {
    await logMultiplePersonalInfoAccess(viewer, disclosures, 'GET /employees');
  } catch {
    res.status(503).json({ error: 'Personal information is temporarily unavailable.' });
    return;
  }
  res.set('Cache-Control', 'private, no-store').json({ data, total: data.length });
});

employeesRouter.get('/employees/export', async (_req, res) => {
  // Check current access even if the role changed since the session began.
  const user = await prisma.user.findUnique({
    where: { id: currentUser(res).userId },
    select: { role: true, isActive: true },
  });
  if (!user?.isActive || (user.role !== 'admin' && user.role !== 'hr')) {
    res.status(403).json({ error: 'Only HR and admins can export the employee directory.' });
    return;
  }

  const data = await prisma.employee.findMany({
    select: {
      employeeNo: true, firstName: true, lastName: true, workEmail: true, status: true,
      team: { select: { name: true } },
      position: { select: { title: true } },
    },
    orderBy: { employeeNo: 'asc' },
  });
  res.set('Cache-Control', 'private, no-store').json({ data });
});

employeesRouter.get('/employees/:id', async (req, res) => {
  const viewer = await resolveCurrentViewer(res);
  if (!viewer) { res.status(403).json({ error: 'Account unavailable.' }); return; }
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Employee id must be a number.' });
    return;
  }
  const employee = await prisma.employee.findUnique({
    where: { id },
    select: {
      id: true, employeeNo: true, firstName: true, lastName: true, workEmail: true,
      teamId: true, positionId: true, employmentType: true, hireDate: true, endDate: true,
      status: true,
      team: true,
      position: true,
      manager: { select: { id: true, employeeNo: true, firstName: true, lastName: true } },
    },
  });
  if (!employee) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }
  const access = personalInfoAccessLevel(viewer, employee);
  const personal = access === AccessLevel.DENIED ? null
    : await prisma.employeePersonalInfo.findUnique({ where: { employeeId: id } });
  const personalInfo = serializePersonalInfo(access, personal);
  if (personalInfo && access !== AccessLevel.DENIED) {
    try {
      await logPersonalInfoAccess(viewer, { employeeId: id, accessLevel: access }, 'GET /employees/:id');
    } catch {
      res.status(503).json({ error: 'Personal information is temporarily unavailable.' });
      return;
    }
  }
  res.set('Cache-Control', 'private, no-store').json({
    ...serializeEmployee(employee, personalInfo), personalInfoAccessLevel: access,
  });
});

/** Daily totals for one employee: messages sent and idle minutes. */
employeesRouter.get('/employees/:id/activity', async (req, res) => {
  const id = Number(req.params.id);
  const { from, to } = req.query;
  if (!Number.isInteger(id) || !isDay(from) || !isDay(to)) {
    res.status(400).json({ error: 'Use /employees/:id/activity?from=YYYY-MM-DD&to=YYYY-MM-DD' });
    return;
  }
  const start = new Date(`${from}T00:00:00+08:00`);
  const end = new Date(`${to}T23:59:59+08:00`);
  const [messages, idle] = await Promise.all([
    prisma.message.findMany({ where: { senderId: id, sentAt: { gte: start, lte: end } }, select: { sentAt: true } }),
    prisma.idlePeriod.findMany({ where: { employeeId: id, startedAt: { gte: start, lte: end } }, select: { startedAt: true, endedAt: true } }),
  ]);

  const totals = new Map(daysInRange(from, to).map((day) => [day, { day, messages: 0, idleMinutes: 0 }]));
  const bucket = (day: string) => totals.get(day) ?? totals.set(day, { day, messages: 0, idleMinutes: 0 }).get(day)!;
  for (const m of messages) bucket(dayKey(m.sentAt)).messages++;
  for (const p of idle) bucket(dayKey(p.startedAt)).idleMinutes += (p.endedAt.getTime() - p.startedAt.getTime()) / 60000;

  const days = [...totals.values()]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((d) => ({ ...d, idleMinutes: Math.round(d.idleMinutes) }));
  res.json({ employeeId: id, from, to, days });
});
