import { Router } from 'express';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../db.js';
import { requireAuth } from '../lib/auth.js';
import { resolveCurrentViewer } from '../lib/personal-info-access.js';

export const auditLogsRouter = Router();
auditLogsRouter.use('/audit-logs', requireAuth);

const roles = ['admin', 'hr', 'team_lead', 'employee'];
const levels = ['FULL', 'MASKED'];
const endpoints = ['GET /employees', 'GET /employees/:id'];
const sizes = [10, 20, 50, 100];
const selection = { id: true, viewerId: true, employeeId: true, viewerRole: true,
  accessLevel: true, endpoint: true, accessedAt: true } as const;

function single(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function day(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function manilaStart(value: string): Date { return new Date(`${value}T00:00:00+08:00`); }
function manilaNextDay(value: string): Date { return new Date(manilaStart(value).getTime() + 86400000); }

export function manilaToday(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', year: 'numeric',
    month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (name: string) => parts.find(item => item.type === name)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

type Query = Record<string, unknown>;
export function parseAuditQuery(query: Query) {
  const allowed = ['page', 'limit', 'search', 'viewerRole', 'accessLevel', 'endpoint', 'dateFrom', 'dateTo', 'sort'];
  if (Object.keys(query).some(key => !allowed.includes(key))) return null;
  if (Object.values(query).some(value => typeof value !== 'string')) return null;
  const pageText = single(query.page) ?? '1';
  const limitText = single(query.limit) ?? '20';
  if (!/^\d+$/.test(pageText) || !/^\d+$/.test(limitText)) return null;
  const page = Number(pageText);
  const limit = Number(limitText);
  if (!Number.isSafeInteger(page) || page < 1 || !sizes.includes(limit)) return null;
  const search = (single(query.search) ?? '').trim();
  if (search.length > 32 || (search && !/^[1-9]\d*$/.test(search))) return null;
  const searchId = search ? Number(search) : undefined;
  if (searchId !== undefined && !Number.isSafeInteger(searchId)) return null;
  const viewerRole = single(query.viewerRole) ?? '';
  const accessLevel = single(query.accessLevel) ?? '';
  const endpoint = single(query.endpoint) ?? '';
  const dateFrom = single(query.dateFrom) ?? '';
  const dateTo = single(query.dateTo) ?? '';
  const sort = single(query.sort) ?? 'newest';
  if ((viewerRole && !roles.includes(viewerRole)) || (accessLevel && !levels.includes(accessLevel)) ||
    (endpoint && !endpoints.includes(endpoint)) || (dateFrom && !day(dateFrom)) ||
    (dateTo && !day(dateTo)) || (dateFrom && dateTo && dateFrom > dateTo) ||
    !['newest', 'oldest'].includes(sort)) return null;
  const where: Prisma.PersonalInfoAuditLogWhereInput = {
    ...(searchId && { OR: [{ viewerId: searchId }, { employeeId: searchId }] }),
    ...(viewerRole && { viewerRole }), ...(accessLevel && { accessLevel }),
    ...(endpoint && { endpoint }),
    ...((dateFrom || dateTo) && { accessedAt: {
      ...(dateFrom && { gte: manilaStart(dateFrom) }),
      ...(dateTo && { lt: manilaNextDay(dateTo) }),
    } }),
  };
  return { page, limit, where, sort: sort as 'newest' | 'oldest' };
}

auditLogsRouter.get('/audit-logs', async (req, res) => {
  const viewer = await resolveCurrentViewer(res);
  if (!viewer || viewer.role !== 'admin') {
    res.status(403).json({ error: 'Audit logs are available to active administrators only.' });
    return;
  }
  const parsed = parseAuditQuery(req.query);
  if (!parsed) { res.status(400).json({ error: 'Invalid audit log filters.' }); return; }
  const { where, limit, sort } = parsed;
  const today = manilaToday(new Date());
  const todayWhere: Prisma.PersonalInfoAuditLogWhereInput = { AND: [where, {
    accessedAt: { gte: manilaStart(today), lt: manilaNextDay(today) },
  }] };
  const [total, todayCount, full, masked] = await Promise.all([
    prisma.personalInfoAuditLog.count({ where }),
    prisma.personalInfoAuditLog.count({ where: todayWhere }),
    prisma.personalInfoAuditLog.count({ where: { AND: [where, { accessLevel: 'FULL' }] } }),
    prisma.personalInfoAuditLog.count({ where: { AND: [where, { accessLevel: 'MASKED' }] } }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(parsed.page, pageCount);
  const rows = await prisma.personalInfoAuditLog.findMany({ where, select: selection,
    orderBy: [{ accessedAt: sort === 'newest' ? 'desc' : 'asc' }, { id: sort === 'newest' ? 'desc' : 'asc' }],
    skip: (page - 1) * limit, take: limit,
  });
  res.set('Cache-Control', 'private, no-store').json({
    data: rows.map(row => ({ ...row, id: row.id.toString() })),
    total, page, limit, pageCount,
    summary: { totalDisclosures: total, todayDisclosures: todayCount, fullAccess: full, maskedAccess: masked },
  });
});
