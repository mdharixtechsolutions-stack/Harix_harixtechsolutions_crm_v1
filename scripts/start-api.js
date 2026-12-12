import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

const port = Number(process.env.PORT) || 3001;
const healthUrl = `http://127.0.0.1:${port}/api/health`;

try {
  const response = await fetch(healthUrl, { signal: AbortSignal.timeout(1200) });
  const health = response.ok ? await response.json() : null;
  if (health?.service === 'Harix Tech CRM REST API') {
    if (health.apiVersion !== 5) {
      console.error(`[API] An older Harix API is running on port ${port}. Stop it with Ctrl+C in its terminal, then run npm start again to load the updated CRUD routes.`);
      process.exit(1);
    }
    if (health.database === 'disconnected') {
      console.error(`[API] Harix API is running on port ${port}, but its database is disconnected.`);
      process.exitCode = 1;
    } else {
      console.log(`[API] Harix API is already running on port ${port}; reusing it.`);
    }
    process.exit();
  }
} catch {
  // No API is listening; start a new process below.
}

const child = spawn(process.execPath, ['backend/server.js'], { cwd: rootDir, stdio: 'inherit' });
child.on('error', error => {
  console.error('[API] Could not launch backend:', error.message);
  process.exitCode = 1;
});
child.on('exit', code => {
  process.exitCode = code || 0;
});
process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
