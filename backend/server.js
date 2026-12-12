import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import apiRoutes from './routes/apiRoutes.js';
import { testConnection } from './config/db.js';
import { initializeSchema } from './config/initializeSchema.js';
import { initializeUsersDatabase } from './controllers/authController.js';
import { startAttendanceAutoStatusJob } from './utils/attendanceAutoStatus.js';
import { initializeLeaveRequests } from './controllers/hrmsController.js';
import { initializeCatalogData } from './controllers/catalogController.js';

const app = express();
const PORT = process.env.PORT || 3001;
const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Mount REST API routes
app.use('/api', apiRoutes);

export const startServer = async () => {
  const connected = await testConnection();
  if (!connected) {
    throw new Error('MySQL is unavailable. Check DB_HOST, DB_PORT, DB_NAME, DB_USER, and DB_PASSWORD in backend/.env.');
  }
  await initializeSchema();
  await initializeUsersDatabase();
  await initializeLeaveRequests();
  await initializeCatalogData();
  startAttendanceAutoStatusJob();
  const server = app.listen(PORT, () => {
    console.log(`[API] Harix CRM listening on port ${PORT}`);
  });
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[API] Port ${PORT} is already in use. Reuse the running CRM API or change PORT in backend/.env, then restart.`);
      process.exit(1);
    }
    console.error('[API] Could not start:', error.message);
    process.exit(1);
  });
  return server;
};

if (isMainModule) {
  startServer().catch(error => {
    console.error('[API] Startup failed:', error.message);
    process.exitCode = 1;
  });
}

export default app;
