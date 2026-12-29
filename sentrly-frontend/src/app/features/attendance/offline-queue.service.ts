import { Injectable } from '@angular/core';
import { IDBPDatabase, openDB } from 'idb';
import { OfflineScan } from './offline-sync';

const DB_NAME = 'sentrly-attendance';
const STORE = 'scans';

/**
 * IndexedDB, not localStorage: the spec requires it, and localStorage is
 * synchronous and small - it loses scans when the page is closed mid-write.
 */
@Injectable({ providedIn: 'root' })
export class OfflineQueueService {
  private db?: Promise<IDBPDatabase>;

  private database(): Promise<IDBPDatabase> {
    this.db ??= openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' });
        }
      },
    });
    return this.db;
  }

  async add(scan: OfflineScan): Promise<void> {
    const db = await this.database();
    await db.put(STORE, scan);
  }

  async all(): Promise<OfflineScan[]> {
    const db = await this.database();
    return (await db.getAll(STORE)) as OfflineScan[];
  }

  async pending(): Promise<OfflineScan[]> {
    const scans = await this.all();
    return scans.filter((scan) => scan.syncStatus === 'pending');
  }

  async update(id: string, patch: Partial<OfflineScan>): Promise<void> {
    const db = await this.database();
    const existing = (await db.get(STORE, id)) as OfflineScan | undefined;
    if (existing) {
      await db.put(STORE, { ...existing, ...patch });
    }
  }

  async clearSynced(): Promise<void> {
    const db = await this.database();
    const scans = await this.all();
    await Promise.all(scans.filter((scan) => scan.syncStatus === 'synced').map((scan) => db.delete(STORE, scan.id)));
  }
}
