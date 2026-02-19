import { synchronize } from '@nozbe/watermelondb/sync'
import { database } from './database'

const SYNC_URL = 'http://192.168.20.6:8082/api/sync'

export async function sync() {
    console.log('--- Starting Sync ---');
    try {
        await synchronize({
            database,
            pullChanges: async ({ lastPulledAt, schemaVersion }) => {
                const url = `${SYNC_URL}/pull?lastPulledAt=${lastPulledAt || 0}&schemaVersion=${schemaVersion}`;
                console.log('Sync: Pulling from', url);

                const response = await fetch(url);
                if (!response.ok) throw new Error(`Pull failed: ${response.status}`);

                const data = await response.json();
                console.log('Sync: Pull success, records:', data.changes.orders.created.length + data.changes.orders.updated.length);

                return {
                    changes: data.changes,
                    timestamp: data.timestamp
                };
            },
            pushChanges: async ({ changes, lastPulledAt }) => {
                console.log('Sync: Pushing changes');
                const response = await fetch(`${SYNC_URL}/push?lastPulledAt=${lastPulledAt}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ changes })
                });

                if (!response.ok) throw new Error(`Push failed: ${response.status}`);
                console.log('Sync: Push success');
            },
            submissionsPerBatch: 1,
        });
        console.log('--- Sync Finished ---');
    } catch (error) {
        console.error('Critical sync error:', error);
        throw error;
    }
}


