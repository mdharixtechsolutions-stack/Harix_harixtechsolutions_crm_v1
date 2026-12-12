import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The API may be launched from the repository root; always load backend/.env
// relative to this module so startup location cannot select another config.
const backendDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(backendDir, '../.env') });

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'harix_crm_db',
  port: Number(process.env.DB_PORT) || 3306,
  // Preserve DATE columns as YYYY-MM-DD to prevent timezone day shifts.
  dateStrings: ['DATE'],
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
};

let pool = null;
let isConnected = false;

try {
  pool = mysql.createPool(dbConfig);
} catch (err) {
  console.warn('[MySQL Pool] Could not create MySQL pool:', err.message);
}

export const query = async (sql, params = []) => {
  if (!pool) throw new Error('Database pool not initialized');
  const [results] = await pool.execute(sql, params);
  return results;
};

export const testConnection = async () => {
  try {
    if (!pool) return false;
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    isConnected = true;
    console.log('[MySQL] Successfully connected to database pool.');
    return true;
  } catch (error) {
    isConnected = false;
    console.warn('[MySQL] Database offline or credentials not configured. Operating in resilient memory store mode.');
    return false;
  }
};

export const getIsConnected = () => isConnected;

export default {
  query,
  testConnection,
  getIsConnected,
  pool
};
