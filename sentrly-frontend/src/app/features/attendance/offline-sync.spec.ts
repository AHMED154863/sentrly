import { describe, expect, it } from 'vitest';
import { OfflineScan, syncPendingScans } from './offline-sync';

function scan(overrides: Partial<OfflineScan> = {}): OfflineScan {
  return {
    id: 'local-1',
    sessionId: 'session-1',
    qrToken: 'token-1',
    scannedAt: '2026-12-29T16:00:00.000Z',
    idempotencyKey: 'offline-1',
    syncStatus: 'pending',
    ...overrides,
  };
}

describe('offline attendance sync', () => {
  it('marks a successfully sent scan as synced', async () => {
    const outcomes = await syncPendingScans([scan()], async () => undefined);
    expect(outcomes).toEqual([{ id: 'local-1', result: 'synced' }]);
  });

  it('treats a duplicate answer as synced, so it is never retried forever', async () => {
    const outcomes = await syncPendingScans([scan()], async () => {
      throw { code: 'ATTENDANCE_DUPLICATE', message: 'already recorded' };
    });
    expect(outcomes[0].result).toBe('duplicate');
  });

  it('keeps a failed scan pending with its error', async () => {
    const outcomes = await syncPendingScans([scan()], async () => {
      throw { code: 'NETWORK', message: 'offline' };
    });
    expect(outcomes[0].result).toBe('failed');
    expect(outcomes[0].error).toBe('offline');
  });

  it('skips scans that are already synced', async () => {
    const outcomes = await syncPendingScans([scan({ syncStatus: 'synced' })], async () => undefined);
    expect(outcomes).toEqual([]);
  });

  it('keeps the original scan time so a late sync is still marked late correctly', async () => {
    const seen: string[] = [];
    await syncPendingScans([scan({ scannedAt: '2026-12-29T15:00:00.000Z' })], async (value) => {
      seen.push(value.scannedAt);
    });
    expect(seen).toEqual(['2026-12-29T15:00:00.000Z']);
  });
});
