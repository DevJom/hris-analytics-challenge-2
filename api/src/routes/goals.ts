import { Router } from 'express';
import { prisma } from '../db.js';
import { currentUser, requireAuth } from '../lib/auth.js';
import { assessGoals } from '../goals/metrics.js';
import { loadObservations } from '../goals/observations.js';

export const goalsRouter = Router();

goalsRouter.get('/goals', requireAuth, async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { month: requested, team } = req.query;
  if ((requested !== undefined && (typeof requested !== 'string' || !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(requested)))
    || (team !== undefined && (typeof team !== 'string' || !/^[1-9]\d*$/.test(team) || Number(team) > 2147483647))) {
    res.status(400).json({ error: 'Use month=YYYY-MM and a positive team ID.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: currentUser(res).userId },
    select: { employeeId: true, role: true, isActive: true },
  });
  if (!user?.isActive || !['employee', 'team_lead', 'hr', 'admin'].includes(user.role)) {
    res.status(403).json({ error: 'Goals unavailable for this account.' });
    return;
  }

  const { employeeId, role } = user;
  const showMembers = role === 'team_lead' || role === 'hr';
  const teams = role === 'employee' ? [] : await prisma.team.findMany({
    where: {
      ...(role === 'team_lead' && { leadEmployeeId: employeeId }),
      ...(team && { id: Number(team) }),
    },
    select: { id: true, name: true, leadEmployeeId: true, department: { select: { name: true } } },
    orderBy: { name: 'asc' },
  });
  if (team && !teams.length) {
    res.status(403).json({ error: 'Team unavailable for this account.' });
    return;
  }

  const teamIds = teams.map(t => t.id);
  const scope = { OR: [
    { employeeId }, { teamId: { in: teamIds } },
    ...(showMembers ? [{ employee: { teamId: { in: teamIds } } }] : []),
  ] };
  const months = await prisma.goal.groupBy({
    by: ['month'], where: scope, orderBy: { month: 'desc' },
  });
  const availableMonths = months.map(row => row.month.toISOString().slice(0, 7));
  const month = requested ?? availableMonths[0]
    ?? new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 7);
  const start = new Date(month + '-01T00:00:00Z');
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);

  const people = await prisma.employee.findMany({
    where: {
      OR: [{ id: employeeId }, { teamId: { in: teamIds } }],
      hireDate: { lt: end }, AND: [{ OR: [{ endDate: null }, { endDate: { gte: start } }] }],
    },
    select: {
      id: true, teamId: true, employeeNo: true, firstName: true, lastName: true,
      position: { select: { title: true } },
    },
    orderBy: { employeeNo: 'asc' },
  });
  const ids = people.map(p => p.id);
  const targets = await prisma.goal.findMany({
    where: { month: start, OR: [{ employeeId: { in: showMembers ? ids : [employeeId] } }, { teamId: { in: teamIds } }] },
    select: {
      employeeId: true, teamId: true, target: true,
      kpiMetric: { select: { code: true, unit: true, higherIsBetter: true } },
    },
    orderBy: { kpiMetricId: 'asc' },
  });
  if (!targets.length) {
    res.json({ month, availableMonths, personal: null, teams: [] });
    return;
  }
  const observations = new Map((await loadObservations(month, ids)).map(row => [row.id, row]));
  function member(p: typeof people[number]) {
    return {
      employeeNo: p.employeeNo, name: p.firstName + ' ' + p.lastName, position: p.position.title,
      goals: assessGoals(targets.filter(g => g.employeeId === p.id), [observations.get(p.id)!]),
    };
  }
  const self = people.find(p => p.id === employeeId);
  res.json({
    month, availableMonths, personal: self ? member(self) : null,
    teams: teams.map(t => {
      const members = people.filter(p => p.teamId === t.id);
      return {
        id: t.id, name: t.name, department: t.department.name, memberCount: members.length,
        goals: assessGoals(targets.filter(g => g.teamId === t.id), members.map(p => observations.get(p.id)!)),
        ...(showMembers && { members: members.map(p => ({ ...member(p), isTeamLead: p.id === t.leadEmployeeId })) }),
      };
    }),
  });
});
