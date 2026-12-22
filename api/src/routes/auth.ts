import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { prisma } from '../db.js';
import { currentUser, requireAuth, signToken, type Role } from '../lib/auth.js';

export const authRouter = Router();

const employeeSummary = { select: { id: true, employeeNo: true, firstName: true, lastName: true, teamId: true } } as const;

authRouter.post('/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() }, include: { employee: employeeSummary } });
  if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: 'Wrong email or password.' });
    return;
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const token = signToken({ userId: user.id, employeeId: user.employeeId, role: user.role as Role });
  res.json({ token, user: { id: user.id, email: user.email, role: user.role, employee: user.employee } });
});

authRouter.get('/auth/me', requireAuth, async (_req, res) => {
  const { userId } = currentUser(res);
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { employee: employeeSummary } });
  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Sign in first.' });
    return;
  }
  res.json({ id: user.id, email: user.email, role: user.role, employee: user.employee });
});
