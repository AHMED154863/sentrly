export interface OfflineScan {
  id: string;
  sessionId: string;
  qrToken: string;
  scannedAt: string;
  idempotencyKey: string;
  syncStatus: 'pending' | 'synced' | 'failed';
  error?: string;
}

export type SyncResult = 'synced' | 'duplicate' | 'failed';

export interface SyncOutcome {
  id: string;
  result: SyncResult;
  error?: string;
}

/**
 * Sends the scans that were stored while offline, one by one.
 *
 * A "duplicate" answer from the server is a success, not a failure: it means the
 * scan did arrive earlier (for example the request timed out after the server saved
 * it), so the local row must not be retried forever.
 */
export async function syncPendingScans(
  scans: OfflineScan[],
  send: (scan: OfflineScan) => Promise<void>,
): Promise<SyncOutcome[]> {
  const outcomes: SyncOutcome[] = [];

  for (const scan of scans) {
    if (scan.syncStatus !== 'pending') {
      continue;
    }
    try {
      await send(scan);
      outcomes.push({ id: scan.id, result: 'synced' });
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'ATTENDANCE_DUPLICATE') {
        outcomes.push({ id: scan.id, result: 'duplicate' });
        continue;
      }
      outcomes.push({
        id: scan.id,
        result: 'failed',
        error: (error as { message?: string })?.message ?? 'sync failed',
      });
    }
  }

  return outcomes;
}
