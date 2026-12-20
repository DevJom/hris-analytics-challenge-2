import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './db.js';
import { validateJwtSecret } from './lib/auth.js';
import { migratePersonalInfo } from './scripts/migrate-personal-info.js';

const port = Number(process.env.PORT ?? 4000);

async function main() {
  validateJwtSecret();
  await prisma.$connect();
  await migratePersonalInfo().catch(() => { throw new Error('Personal information migration failed.'); });
  createApp().listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error('The API could not start:', err);
  process.exit(1);
});
