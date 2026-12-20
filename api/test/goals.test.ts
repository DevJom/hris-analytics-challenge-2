import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { signToken } from '../src/lib/auth.js';
import { assessGoals, calculateMetrics } from '../src/goals/metrics.js';

process.env.JWT_SECRET = 'test-only-jwt-secret';

const row = {
  workedDays: 2, expectedDays: 4, lateDays: 1, replies: 3, replySeconds: 90,
  clockSeconds: 64800, idleSeconds: 7200, restrictedMessages: 4,
  restrictedSeconds: 150, overtimeSeconds: 5400,
  scheduledDaysAttended: 2, missingClockOutCount: 0,
};
const target = (code: string, threshold: number, higherIsBetter = false) => ({
  target: threshold, kpiMetric: { code, higherIsBetter, unit: 'days' },
});

describe('monthly goals', () => {
  it('converts durations and computes all seven personal actuals', () => {
    expect(calculateMetrics([row]).values).toEqual({
      attendance_rate: 50, late_days: 1, avg_reply_time: 30, active_hours: 8,
      restricted_messages: 4, restricted_app_minutes: 2.5, approved_overtime_hours: 1.5,
    });
  });

  it('pools days and replies while averaging counts across members including zeros', () => {
    const second = { ...row, workedDays: 1, expectedDays: 1, scheduledDaysAttended: 1, lateDays: 0, replies: 1, replySeconds: 90,
      clockSeconds: 14400, idleSeconds: 0, restrictedMessages: 0, restrictedSeconds: 0, overtimeSeconds: 0 };
    expect(calculateMetrics([row, second]).values).toEqual({
      attendance_rate: 60, late_days: 0.5, avg_reply_time: 45, active_hours: 20 / 3,
      restricted_messages: 2, restricted_app_minutes: 1.25, approved_overtime_hours: 0.75,
    });
  });

  it('distinguishes no measurement from a measured zero', () => {
    const goals = assessGoals([target('avg_reply_time', 60), target('late_days', 0)],
      [{ ...row, replies: 0, replySeconds: 0, lateDays: 0 }]);
    expect(goals[0]).toMatchObject({ actual: null, status: 'no_data' });
    expect(goals[1]).toMatchObject({ actual: 0, status: 'on_track' });
    expect(calculateMetrics([]).values.active_hours).toBeNull();
    expect(calculateMetrics([{ ...row, expectedDays: 0 }]).values.attendance_rate).toBeNull();
  });

  it.each([
    [18, 19, 94.736842, 'behind'],
    [19, 20, 95, 'on_track'],
  ] as const)('assesses one missed day with %i of %i expected days worked', (workedDays, expectedDays, rate, status) => {
    const [goal] = assessGoals([target('attendance_rate', 95, true)],
      [{ ...row, workedDays, expectedDays, scheduledDaysAttended: workedDays }]);
    expect(goal.actual).toBeCloseTo(rate, 5);
    expect(goal.status).toBe(status);
    expect(goal.attendance).toMatchObject({ missedScheduledDays: 1, additionalWorkedDays: 0 });
  });

  it('keeps worked holidays, accepts equality and compares before display rounding', () => {
    const goals = assessGoals([target('attendance_rate', 105, true), target('late_days', 1),
      target('avg_reply_time', 30)], [{ ...row, workedDays: 21, expectedDays: 20, scheduledDaysAttended: 18, replySeconds: 90.03 }]);
    expect(goals[0].attendance).toMatchObject({ scheduledDaysAttended: 18, missedScheduledDays: 2, additionalWorkedDays: 3 });
    expect(goals[0]).toMatchObject({ actual: 105, status: 'on_track', attendance: { workedDays: 21, expectedDays: 20 } });
    expect(goals[1].status).toBe('on_track');
    expect(goals[2].status).toBe('behind');
  });

  it.each([
    [0, 20, 0],
    [0, 0, null],
    [1, 0, null],
  ] as const)('distinguishes %i worked days and %i expected days', (workedDays, expectedDays, rate) => {
    const { attendance, values } = calculateMetrics([{ ...row, workedDays, expectedDays, scheduledDaysAttended: 0 }]);
    expect(attendance).toMatchObject({ missedScheduledDays: expectedDays, additionalWorkedDays: workedDays });
    expect(values.attendance_rate).toBe(rate);
  });

  it('compares unrounded values on both sides of the target', () => {
    const result = assessGoals([target('active_hours', 7, true), target('restricted_app_minutes', 7)],
      [{ ...row, workedDays: 1, scheduledDaysAttended: 1, clockSeconds: 6.999 * 3600, idleSeconds: 0, restrictedSeconds: 420.06 }]);
    expect(result.map(g => g.status)).toEqual(['behind', 'behind']);
  });

  it('preserves missed days when another member worked extra shifts and sums estimated shifts', () => {
    const team = assessGoals([target('attendance_rate', 95, true), target('active_hours', 6, true)], [
      { ...row, missingClockOutCount: 1 },
      { ...row, workedDays: 4, expectedDays: 2, scheduledDaysAttended: 2, missingClockOutCount: 2 },
    ]);
    expect(team[0]).toMatchObject({ actual: 100, status: 'on_track',
      attendance: { workedDays: 6, expectedDays: 6, scheduledDaysAttended: 4, missedScheduledDays: 2, additionalWorkedDays: 2 },
    });
    expect(team[0]).not.toHaveProperty('missingClockOutCount');
    expect(team[1].missingClockOutCount).toBe(3);
  });
});

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() }, team: { findMany: vi.fn() }, employee: { findMany: vi.fn() },
  goal: { findMany: vi.fn(), groupBy: vi.fn() }, $queryRaw: vi.fn(),
}));
vi.mock('../src/db.js', () => ({ prisma: db }));

describe('GET /goals', () => {
  let server: Server;
  let url: string;
  const headers = { Authorization: 'Bearer ' + signToken({ userId: 1, employeeId: 1, role: 'admin' }) };
  beforeAll(async () => {
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No port');
    url = 'http://127.0.0.1:' + address.port + '/goals';
  });
  afterAll(() => { server.close(); });
  beforeEach(() => {
    vi.resetAllMocks();
    db.user.findUnique.mockResolvedValue({ employeeId: 1, role: 'employee', isActive: true });
    db.team.findMany.mockResolvedValue([]);
    db.goal.groupBy.mockResolvedValue([{ month: new Date('2026-11-01') }, { month: new Date('2026-06-01') }]);
    db.employee.findMany.mockResolvedValue([{ id: 1, teamId: 2, employeeNo: 'TEST-1',
      firstName: 'Test', lastName: 'Agent', position: { title: 'Agent' } }]);
    db.goal.findMany.mockResolvedValue([{ ...target('late_days', 2), employeeId: 1 }]);
    db.$queryRaw.mockResolvedValue([{ ...row, id: 1 }]);
  });

  it('uses the latest visible month and current account role despite an old admin token', async () => {
    const response = await fetch(url, { headers });
    expect(await response.json()).toMatchObject({ month: '2026-11', teams: [],
      personal: { employeeNo: 'TEST-1', goals: [{ actual: 1, target: 2, status: 'on_track' }] } });
    expect(db.team.findMany).not.toHaveBeenCalled();
  });
  it.each(['month=2026-13', 'month=2026-2', 'month=2026-01&month=2026-02', 'team=0', 'team=2.5'])('rejects %s', async query => {
    expect((await fetch(url + '?' + query, { headers })).status).toBe(400);
  });
  it('requires sign-in and rejects inactive accounts', async () => {
    expect((await fetch(url)).status).toBe(401);
    db.user.findUnique.mockResolvedValue({ isActive: false, role: 'admin' });
    expect((await fetch(url, { headers })).status).toBe(403);
  });
  it.each(['employee', 'team_lead'])('denies another team to %s before loading observations', async role => {
    db.user.findUnique.mockResolvedValue({ employeeId: 1, role, isActive: true });
    expect((await fetch(url + '?team=9', { headers })).status).toBe(403);
    if (role === 'team_lead') expect(db.team.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 9, leadEmployeeId: 1 },
    }));
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
  it.each(['hr', 'admin', 'team_lead'])('limits member disclosure for %s', async role => {
    db.user.findUnique.mockResolvedValue({ employeeId: 1, role, isActive: true });
    db.team.findMany.mockResolvedValue([{ id: 2, name: 'Test', department: { name: 'Support' } }]);
    db.goal.findMany.mockResolvedValue([{ employeeId: 1 }, { teamId: 2 }].flatMap(subject => [
      { ...target('attendance_rate', 95, true), ...subject },
      { ...target('active_hours', 6, true), ...subject },
    ]));
    const data = await (await fetch(url + '?month=2026-06&team=2', { headers })).json();
    expect(data.teams[0].memberCount).toBe(1);
    expect(data.personal.goals[0].attendance).toMatchObject({ workedDays: 2, missedScheduledDays: 2 });
    expect(data.personal.goals[1].missingClockOutCount).toBe(0);
    expect(data.teams[0].goals).toEqual(data.personal.goals);
    if (role === 'admin') {
      expect(data.teams[0]).not.toHaveProperty('members');
    } else {
      expect(data.teams[0].members[0].employeeNo).toBe('TEST-1');
      expect(data.teams[0].members[0].goals).toEqual(data.personal.goals);
    }
    const scope = db.goal.groupBy.mock.calls[0][0].where.OR;
    if (role === 'admin') expect(scope).not.toContainEqual({ employee: { teamId: { in: [2] } } });
    else expect(scope).toContainEqual({ employee: { teamId: { in: [2] } } });
  });
  it('returns a successful empty month without loading events', async () => {
    db.goal.findMany.mockResolvedValue([]);
    expect(await (await fetch(url + '?month=2026-12', { headers })).json())
      .toEqual({ month: '2026-12', availableMonths: ['2026-11', '2026-06'], personal: null, teams: [] });
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
  it.each(['hr', 'team_lead'])('identifies the assigned lead within authorized members for %s', async role => {
    db.user.findUnique.mockResolvedValue({ employeeId: 1, role, isActive: true });
    db.team.findMany.mockResolvedValue([{ id: 2, name: 'Test', leadEmployeeId: 1, department: { name: 'Support' } }]);
    const data = await (await fetch(url + '?month=2026-06&team=2', { headers })).json();
    expect(data.teams[0].members).toHaveLength(1);
    expect(data.teams[0].members[0]).toMatchObject({ employeeNo: 'TEST-1', isTeamLead: true });
    expect(data.teams[0]).not.toHaveProperty('leadEmployeeId');
    expect(db.team.findMany).toHaveBeenCalledWith(expect.objectContaining({ select: expect.objectContaining({ leadEmployeeId: true }) }));
  });
  it('does not add an out-of-team leader to membership or expose leader metadata to Admin', async () => {
    db.user.findUnique.mockResolvedValue({ employeeId: 1, role: 'hr', isActive: true });
    db.team.findMany.mockResolvedValue([{ id: 2, name: 'Test', leadEmployeeId: 999, department: { name: 'Support' } }]);
    const data = await (await fetch(url + '?team=2', { headers })).json();
    expect(data.teams[0].members).toHaveLength(1);
    expect(data.teams[0].members[0].isTeamLead).toBe(false);
    db.user.findUnique.mockResolvedValue({ employeeId: 1, role: 'admin', isActive: true });
    const admin = await (await fetch(url + '?team=2', { headers })).json();
    expect(admin.teams[0]).not.toHaveProperty('members');
    expect(admin.teams[0]).not.toHaveProperty('leadEmployeeId');
  });
});
