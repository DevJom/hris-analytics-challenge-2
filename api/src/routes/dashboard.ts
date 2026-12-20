import { Router } from 'express';
import { activity } from '../analytics/query.js';
import { summarize } from '../analytics/summary.js';
import { prisma } from '../db.js';
import { currentUser, requireAuth } from '../lib/auth.js';
import { dayKey, isDay } from '../lib/dates.js';

export const dashboardRouter = Router();

function validDay(value: unknown): value is string {
  if (!isDay(value) || value.startsWith('0000')) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && dayKey(date) === value;
}

function identifier(value: unknown) {
  if (value === undefined) return undefined;
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number(value) <= 2147483647
    ? Number(value) : null;
}

dashboardRouter.get('/dashboard', requireAuth, async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { from, to, bucket = 'day', ...filters } = req.query;
  const departmentId = identifier(filters.departmentId);
  const teamId = identifier(filters.teamId);
  const employeeId = identifier(filters.employeeId);
  if (!validDay(from) || !validDay(to) || from > to || Date.parse(to) - Date.parse(from) > 365 * 86400000 ||
      (bucket !== 'day' && bucket !== 'month') || departmentId === null || teamId === null ||
      employeeId === null || Object.keys(filters).some(k => !['departmentId', 'teamId', 'employeeId'].includes(k))) {
    return res.status(400).json({ error: 'Invalid dashboard filters or date range.' });
  }

  const user = await prisma.user.findUnique({
    where: { id: currentUser(res).userId },
    select: { role: true, isActive: true, employeeId: true },
  });
  if (!user?.isActive || !['employee', 'team_lead', 'hr', 'admin'].includes(user.role)) {
    return res.status(403).json({ error: 'Dashboard access denied.' });
  }

  const people = await prisma.employee.findMany({
    where: {
      AND: [
        user.role === 'employee' ? { id: user.employeeId } : {},
        user.role === 'team_lead' ? { team: { leadEmployeeId: user.employeeId } } : {},
        { id: employeeId, teamId, team: { departmentId } },
      ],
    },
    orderBy: { id: 'asc' },
    select: {
      id: true, firstName: true, lastName: true,
      team: { select: { id: true, name: true, department: { select: { id: true, name: true } } } },
    },
  });
  if (!people.length && Object.keys(filters).length) {
    return res.status(404).json({ error: 'Dashboard selection not found.' });
  }
  const rows = people.length ? await activity(people.map(p => p.id), from, to, sql => prisma.$transaction(async tx => {
    // Compilation alone took over a second on the seeded six-month plan.
    await tx.$executeRaw`SET LOCAL jit = off`;
    return tx.$queryRaw(sql);
  })) : [];
  return res.json({ from, to, bucket, data: summarize(people, rows, bucket) });
});
