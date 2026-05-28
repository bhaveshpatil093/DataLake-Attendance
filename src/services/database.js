import * as SQLite from 'expo-sqlite';
import { globalToastRef } from '../components/ToastProvider';
import { encryptData, decryptData } from '../utils/crypto';

let dbPromise = null;

/**
 * Returns a singleton promise that resolves to the opened SQLite database.
 */
export async function getDatabase() {
  if (!dbPromise) {
    dbPromise = initDatabase();
  }
  return dbPromise;
}

/**
 * Initializes the database schema. Creates tables if they do not exist.
 * Uses snake_case for table and column names to ensure valid SQL syntax.
 */
export async function initDatabase() {
  const _db = await SQLite.openDatabaseAsync('datalake-attendance.db');

  try {
    await _db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS enrolled_faces (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        department TEXT,
        embedding TEXT NOT NULL, -- JSON serialized vector
        thumbnail_uri TEXT,
        enrolled_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS attendance_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id TEXT NOT NULL,
        verified_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        liveness_passed INTEGER NOT NULL, -- 0 or 1
        confidence_score REAL NOT NULL,
        device_id TEXT,
        location_lat REAL,
        location_long REAL,
        synced INTEGER DEFAULT 0, -- 0 or 1
        sync_attempted_at DATETIME,
        FOREIGN KEY (employee_id) REFERENCES enrolled_faces(employee_id)
      );

      CREATE TABLE IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        payload TEXT NOT NULL, -- JSON serialized payload
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'failed', 'done', 'failed-permanent')),
        retry_count INTEGER DEFAULT 0
      );
    `);
  } catch (e) {
    console.error('Database schema initialization failed:', e);
    globalToastRef.current?.showToast('Critical Error: Failed to initialize SQLite tables.', 'error');
    throw e;
  }
  
  return _db;
}

// --- Typed Utility Functions ---

export async function insertEnrolledFace(employeeId, name, department, embeddingJson, thumbnailUri) {
  const db = await getDatabase();
  const encryptedEmbedding = await encryptData(embeddingJson);
  
  return await db.runAsync(
    'INSERT INTO enrolled_faces (employee_id, name, department, embedding, thumbnail_uri, enrolled_at) VALUES (?, ?, ?, ?, ?, ?)',
    [employeeId, name, department, encryptedEmbedding, thumbnailUri, new Date().toISOString()]
  );
}

export async function getEnrolledFaces() {
  const db = await getDatabase();
  return await db.getAllAsync('SELECT * FROM enrolled_faces');
}

export async function getFaceByEmployeeId(employeeId) {
  const db = await getDatabase();
  const record = await db.getFirstAsync('SELECT * FROM enrolled_faces WHERE employee_id = ?', [employeeId]);
  
  if (record && record.embedding) {
    try {
      record.embedding = await decryptData(record.embedding);
    } catch (e) {
      console.error('Failed to decrypt embedding for', employeeId, e);
      throw new Error('Biometric data corrupted or encrypted with different key.');
    }
  }
  return record;
}

export async function insertAttendanceLog(employeeId, livenessPassed, confidenceScore, deviceId, lat, long) {
  const db = await getDatabase();
  return await db.runAsync(
    'INSERT INTO attendance_logs (employee_id, verified_at, liveness_passed, confidence_score, device_id, location_lat, location_long, synced) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [
      employeeId, 
      new Date().toISOString(), 
      livenessPassed ? 1 : 0, 
      confidenceScore, 
      deviceId, 
      lat, 
      long, 
      0 // Default synced to false
    ]
  );
}

export async function getUnsyncedAttendanceLogs() {
  const db = await getDatabase();
  return await db.getAllAsync('SELECT * FROM attendance_logs WHERE synced = 0');
}

export async function getAllAttendanceLogs(searchQuery = '', filterType = 'All') {
  const db = await getDatabase();
  
  let baseQuery = `
    SELECT 
      a.*,
      e.name, e.thumbnail_uri
    FROM attendance_logs a
    LEFT JOIN enrolled_faces e ON a.employee_id = e.employee_id
    WHERE 1=1
  `;
  const params = [];

  if (searchQuery) {
    baseQuery += ` AND (e.name LIKE ? OR a.employee_id LIKE ?)`;
    params.push(`%${searchQuery}%`, `%${searchQuery}%`);
  }

  if (filterType === 'Today') {
    const today = new Date().toISOString().split('T')[0];
    baseQuery += ` AND a.verified_at LIKE ?`;
    params.push(`${today}%`);
  } else if (filterType === 'This Week') {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    const lastWeek = d.toISOString();
    baseQuery += ` AND a.verified_at >= ?`;
    params.push(lastWeek);
  } else if (filterType === 'Pending Sync') {
    baseQuery += ` AND a.synced = 0`;
  } else if (filterType === 'Verified') {
    baseQuery += ` AND a.confidence_score >= 0.75`;
  }

  baseQuery += ` ORDER BY a.verified_at DESC`;

  return await db.getAllAsync(baseQuery, params);
}

export async function markAttendanceLogSynced(logId) {
  const db = await getDatabase();
  return await db.runAsync(
    'UPDATE attendance_logs SET synced = 1, sync_attempted_at = ? WHERE id = ?',
    [new Date().toISOString(), logId]
  );
}

export async function markBatchAttendanceLogsSynced(ids) {
  if (!ids || ids.length === 0) return;
  const db = await getDatabase();
  const placeholders = ids.map(() => '?').join(',');
  const params = [new Date().toISOString(), ...ids];
  
  return await db.runAsync(
    `UPDATE attendance_logs SET synced = 1, sync_attempted_at = ? WHERE id IN (${placeholders})`,
    params
  );
}

export async function insertFailedSyncQueue(payloadJson) {
  const db = await getDatabase();
  return await db.runAsync(
    'INSERT INTO sync_queue (payload, created_at, status, retry_count) VALUES (?, ?, ?, ?)',
    [payloadJson, new Date().toISOString(), 'pending', 0]
  );
}

export async function getRetryableQueueItems() {
  const db = await getDatabase();
  return await db.getAllAsync(
    "SELECT * FROM sync_queue WHERE status IN ('pending', 'failed') AND retry_count < 3"
  );
}

export async function getPermanentFailedItems() {
  const db = await getDatabase();
  return await db.getAllAsync(
    "SELECT * FROM sync_queue WHERE status = 'failed-permanent'"
  );
}

export async function incrementQueueRetry(id) {
  const db = await getDatabase();
  const item = await db.getFirstAsync('SELECT retry_count FROM sync_queue WHERE id = ?', [id]);
  if (!item) return;

  const newCount = item.retry_count + 1;
  const newStatus = newCount >= 3 ? 'failed-permanent' : 'failed';

  return await db.runAsync(
    'UPDATE sync_queue SET retry_count = ?, status = ? WHERE id = ?',
    [newCount, newStatus, id]
  );
}

export async function markQueueItemDone(id, logIds) {
  const db = await getDatabase();
  // We should ideally run this in a transaction, but runAsync individually is okay for prototype
  await db.runAsync(
    "UPDATE sync_queue SET status = 'done' WHERE id = ?",
    [id]
  );
  if (logIds && logIds.length > 0) {
    await markBatchAttendanceLogsSynced(logIds);
  }
}

export async function resetPermanentFailure(id) {
  const db = await getDatabase();
  return await db.runAsync(
    "UPDATE sync_queue SET status = 'pending', retry_count = 0 WHERE id = ?",
    [id]
  );
}

export async function updateSyncQueueStatus(id, status) {
  const db = await getDatabase();
  return await db.runAsync(
    'UPDATE sync_queue SET status = ? WHERE id = ?',
    [status, id]
  );
}

export async function purgeSyncedLogs() {
  const db = await getDatabase();
  return await db.runAsync('DELETE FROM attendance_logs WHERE synced = 1');
}

export async function clearSyncQueue() {
  const db = await getDatabase();
  return await db.runAsync('DELETE FROM sync_queue');
}

export async function wipeAllData() {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM attendance_logs');
  await db.runAsync('DELETE FROM enrolled_faces');
  await db.runAsync('DELETE FROM sync_queue');
}
