import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

const apiPort = Number(process.env.PORT) || 3001;
const apiHealthUrl = `http://127.0.0.1:${apiPort}/api/health`;
const children = [];
let stopping = false;

const getRunningApiStatus = async () => {
  try {
    const response = await fetch(apiHealthUrl, { signal: AbortSignal.timeout(1200) });
    if (!response.ok) return 'occupied';
    const health = await response.json();
    if (health?.service !== 'Harix Tech CRM REST API') return 'occupied';
    if (health.apiVersion !== 5) return 'outdated';
    if (health.database === 'disconnected') return 'database-offline';
    return 'ready';
  } catch {
    return 'unavailable';
  }
};

const stop = (code = 0) => {
  if (stopping) return;
  stopping = true;
  children.forEach(child => {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM');
  });
  process.exitCode = code;
};

const spawnService = (label, args) => {
  const child = spawn(process.execPath, args, { cwd: rootDir, stdio: 'inherit' });
  children.push(child);
  child.on('error', error => {
    console.error(`[dev] Could not start ${label}:`, error.message);
    if (label === 'web') stop(1);
  });
  child.on('exit', code => {
    if (stopping) return;
    if (label === 'web') stop(code || 0);
    else if (code) console.error(`[dev] API process exited with code ${code}; web server remains running.`);
  });
  return child;
};

const apiStatus = await getRunningApiStatus();
if (apiStatus === 'outdated') {
  console.error(`[dev] An older Harix API is using port ${apiPort}. Stop it with Ctrl+C in its terminal, then run npm run dev again.`);
  process.exit(1);
}
if (apiStatus === 'database-offline') {
  console.error(`[dev] Harix API is running on port ${apiPort}, but its database is disconnected. Check backend/.env and restart the API.`);
  process.exit(1);
}
if (apiStatus === 'occupied') {
  console.error(`[dev] Port ${apiPort} is occupied by a different service. Stop that service or set PORT in backend/.env to a free port, then restart.`);
  process.exit(1);
}
if (apiStatus === 'ready') {
  console.log(`[dev] Reusing Harix API already running on port ${apiPort}.`);
} else {
  spawnService('API', ['backend/server.js']);
}

spawnService('web', ['node_modules/vite/bin/vite.js', '--port=3000', '--host=0.0.0.0']);

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
