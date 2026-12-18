import { Router } from 'express';
import { currentUser, requireAuth } from '../lib/auth.js';
import { payPreview } from '../payroll/preview.js';

export const payrollRouter = Router();

payrollRouter.get('/payroll/preview', requireAuth, async (req, res) => {
  const employeeId = Number(req.query.employeeId);
  const periodId = Number(req.query.periodId);
  if (!Number.isInteger(employeeId) || !Number.isInteger(periodId)) {
    res.status(400).json({ error: 'Use /payroll/preview?employeeId=<id>&periodId=<id>' });
    return;
  }
  const user = currentUser(res);
  if (user.role !== 'hr' && user.role !== 'admin' && user.employeeId !== employeeId) {
    res.status(403).json({ error: 'You can only see your own pay.' });
    return;
  }
  const preview = await payPreview(employeeId, periodId);
  if (!preview) {
    res.status(404).json({ error: 'Employee or pay period not found.' });
    return;
  }
  res.json(preview);
});
