import { createMMKV } from 'react-native-mmkv';
import { globalToastRef } from '../components/ToastProvider';
import { 
  getUnsyncedAttendanceLogs, 
  markBatchAttendanceLogsSynced, 
  insertFailedSyncQueue, 
  getRetryableQueueItems,
  incrementQueueRetry,
  markQueueItemDone,
  purgeSyncedLogs,
  clearSyncQueue
} from './database';
import { SecureStorage } from '../utils/config';

const storage = createMMKV();
const BATCH_SIZE = 20;

/**
 * Execute the Sync Service pipeline.
 * Returns a promise that resolves with an object detailing successes and failures.
 * Provides real-time string logs via the onLog callback.
 */
export async function runSync(onLog) {
  onLog('Starting sync engine...');
  const token = await SecureStorage.getToken();
  let successCount = 0;
  let failedCount = 0;

  // --- Phase 1: Retry previously failed queued items ---
  onLog('Checking for retryable queued payloads...');
  try {
    const retryableItems = await getRetryableQueueItems();
    if (retryableItems && retryableItems.length > 0) {
      onLog(`Found ${retryableItems.length} queued payload(s) for retry.`);
      
      for (let i = 0; i < retryableItems.length; i++) {
        const item = retryableItems[i];
        onLog(`Retrying queued payload #${item.id} (Attempt ${item.retry_count + 1}/3)...`);
        
        try {
          const endpoint = storage.getString('SYNC_ENDPOINT') || 'https://httpbin.org/post';
          let isOk = false;
          const isDemoMode = storage.getBoolean('DEMO_MODE') || false;

          if (isDemoMode) {
            await new Promise(res => setTimeout(res, 500));
            isOk = true;
          } else {
            const response = await fetch(endpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: item.payload
            });
            isOk = response.ok;
            if (!isOk) {
              onLog(`ERROR: Server rejected retry payload #${item.id} with status ${response.status}`);
            }
          }

          if (isOk) {
            onLog(`Queued payload #${item.id} accepted by server.`);
            const batch = JSON.parse(item.payload);
            const ids = batch.map(log => log.id);
            await markQueueItemDone(item.id, ids);
            successCount += batch.length;
          } else {
            await incrementQueueRetry(item.id);
            failedCount += JSON.parse(item.payload).length;
            globalToastRef.current?.showToast(`Failed to retry batch #${item.id}`, 'error');
          }
        } catch (err) {
          onLog(`ERROR: Network failed on retry payload #${item.id}: ${err.message}`);
          await incrementQueueRetry(item.id);
          failedCount += JSON.parse(item.payload).length;
          globalToastRef.current?.showToast(`Network error on retry batch #${item.id}`, 'error');
        }
      }
    } else {
      onLog('No retryable payloads found in queue.');
    }
  } catch (e) {
    onLog(`ERROR: Failed to process queue: ${e.message}`);
  }

  // --- Phase 2: Process new unsynced records ---
  onLog('Fetching new unsynced records from local database...');
  let unsyncedLogs;
  try {
    unsyncedLogs = await getUnsyncedAttendanceLogs();
  } catch (error) {
    onLog(`ERROR: Database read failed: ${error.message}`);
    return { success: successCount, failed: failedCount };
  }

  if (!unsyncedLogs || unsyncedLogs.length === 0) {
    onLog('No new pending records found.');
  } else {
    onLog(`Found ${unsyncedLogs.length} new records. Chunking into batches of ${BATCH_SIZE}...`);
    
    const batches = [];
    for (let i = 0; i < unsyncedLogs.length; i += BATCH_SIZE) {
      batches.push(unsyncedLogs.slice(i, i + BATCH_SIZE));
    }

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      onLog(`Uploading new batch ${i + 1}/${batches.length} (${batch.length} records)...`);
      const payloadJson = JSON.stringify(batch);

      try {
        const endpoint = storage.getString('SYNC_ENDPOINT') || 'https://httpbin.org/post';
        
        let isOk = false;
        const isDemoMode = storage.getBoolean('DEMO_MODE') || false;

        if (isDemoMode) {
          // Simulate network delay and return success
          await new Promise(res => setTimeout(res, 500));
          isOk = true;
        } else {
          // Real Fetch
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: payloadJson
          });
          isOk = response.ok;
        }

        if (isOk) {
          onLog(`Batch ${i + 1} accepted by server. Committing changes...`);
          const ids = batch.map(log => log.id);
          await markBatchAttendanceLogsSynced(ids);
          successCount += batch.length;
          onLog(`Batch ${i + 1} synced successfully.`);
        } else {
          onLog(`ERROR: Server returned error for batch ${i + 1}. Moving to offline queue.`);
          await insertFailedSyncQueue(payloadJson);
          failedCount += batch.length;
          globalToastRef.current?.showToast(`Batch ${i + 1} failed. Queued for retry.`, 'warning');
        }
      } catch (error) {
        onLog(`ERROR: Network request failed for batch ${i + 1}: ${error.message}. Moving to offline queue.`);
        await insertFailedSyncQueue(payloadJson);
        failedCount += batch.length;
        globalToastRef.current?.showToast(`Network error. Batch ${i + 1} queued for retry.`, 'warning');
      }
    }
  }

  onLog(`Sync process finished. Success: ${successCount}, Failed: ${failedCount}`);

  // Write summary to MMKV
  const summary = {
    timestamp: new Date().toISOString(),
    successCount,
    failedCount
  };
  storage.set('SYNC_SUMMARY', JSON.stringify(summary));

  return { success: successCount, failed: failedCount };
}

/**
 * Execute the destructive purge command.
 * Purges all synced records and clears the queue table.
 */
export async function executePurge(onLog) {
  onLog('WARNING: Initiating secure data purge...');
  try {
    await purgeSyncedLogs();
    onLog('Cleared all synced records from attendance_logs.');
    
    await clearSyncQueue();
    onLog('Cleared all telemetry records from sync_queue.');
    
    onLog('Purge completed successfully.');
    return true;
  } catch (error) {
    onLog(`ERROR: Purge failed: ${error.message}`);
    return false;
  }
}
