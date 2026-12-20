import express, { type NextFunction, type Request, type Response } from 'express';
import { authRouter } from './routes/auth.js';
import { auditLogsRouter } from './routes/audit-logs.js';
import { dashboardRouter } from './routes/dashboard.js';
import { employeesRouter } from './routes/employees.js';
import { healthRouter } from './routes/health.js';
import { goalsRouter } from './routes/goals.js';
import { payrollRouter } from './routes/payroll.js';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.use(healthRouter);
  app.use(authRouter);
  app.use(auditLogsRouter);
  app.use(dashboardRouter);
  app.use(goalsRouter);
  app.use(employeesRouter);
  app.use(payrollRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  });

  return app;
}
