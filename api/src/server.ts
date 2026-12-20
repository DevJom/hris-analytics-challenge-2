import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './db.js';
import { assertAuthConfig } from './lib/auth.js';

const port = Number(process.env.PORT ?? 4000);

async function main() {
  assertAuthConfig();
  await prisma.$connect();
  createApp().listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error('The API could not start:', err);
  process.exit(1);
});
