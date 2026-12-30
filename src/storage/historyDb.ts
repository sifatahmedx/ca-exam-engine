import type { HistoryEntry } from '../domain/types';
import {
  APP_DB_NAME,
  APP_DB_VERSION,
  HISTORY_STORE_NAME,
  formatError,
  openAppDb,
  requestToPromise,
  waitForTransaction,
} from './indexedDb';

export const HISTORY_DB_NAME = APP_DB_NAME;
export { HISTORY_STORE_NAME };
export const HISTORY_DB_VERSION = APP_DB_VERSION;
export const MAX_HISTORY_ENTRIES = 15;

export interface HistoryListResult {
  entries: HistoryEntry[];
  available: boolean;
  error?: string;
}

export interface HistoryItemResult {
  entry: HistoryEntry | null;
  available: boolean;
  error?: string;
}

export interface HistoryMutationResult {
  ok: boolean;
  available: boolean;
  evictedIds?: string[];
  error?: string;
}

function sortNewestFirst(entries: HistoryEntry[]): HistoryEntry[] {
  return [...entries].sort((a, b) => {
    if (b.submittedAt !== a.submittedAt) {
      return b.submittedAt - a.submittedAt;
    }
    return b.id.localeCompare(a.id);
  });
}

export async function listHistory(): Promise<HistoryListResult> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(HISTORY_STORE_NAME, 'readonly');
    const store = tx.objectStore(HISTORY_STORE_NAME);
    const rawEntries = (await requestToPromise(store.getAll())) as HistoryEntry[];
    await waitForTransaction(tx);
    return {
      entries: sortNewestFirst(rawEntries),
      available: true,
    };
  } catch (error) {
    return {
      entries: [],
      available: false,
      error: formatError(error),
    };
  }
}

export async function getHistoryEntry(id: string): Promise<HistoryItemResult> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(HISTORY_STORE_NAME, 'readonly');
    const store = tx.objectStore(HISTORY_STORE_NAME);
    const found = (await requestToPromise(store.get(id))) as HistoryEntry | undefined;
    await waitForTransaction(tx);
    return {
      entry: found ?? null,
      available: true,
    };
  } catch (error) {
    return {
      entry: null,
      available: false,
      error: formatError(error),
    };
  }
}

export async function saveHistoryEntry(
  entry: HistoryEntry,
): Promise<HistoryMutationResult> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(HISTORY_STORE_NAME, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE_NAME);

    store.put(entry);

    const evictedIds: string[] = [];
    const submittedAtIndex = store.index('submittedAt');

    await new Promise<void>((resolve, reject) => {
      let keptCount = 0;
      const cursorReq = submittedAtIndex.openKeyCursor(null, 'prev');
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor) {
          resolve();
          return;
        }
        if (keptCount < MAX_HISTORY_ENTRIES) {
          keptCount += 1;
        } else {
          const idKey = String(cursor.primaryKey);
          evictedIds.push(idKey);
          store.delete(cursor.primaryKey);
        }
        cursor.continue();
      };
      cursorReq.onerror = () => {
        reject(cursorReq.error ?? new Error('Failed to prune history entries.'));
      };
    });

    await waitForTransaction(tx);
    return {
      ok: true,
      available: true,
      evictedIds,
    };
  } catch (error) {
    return {
      ok: false,
      available: false,
      error: formatError(error),
    };
  }
}

export async function deleteHistoryEntry(id: string): Promise<HistoryMutationResult> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(HISTORY_STORE_NAME, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE_NAME);
    store.delete(id);
    await waitForTransaction(tx);
    return {
      ok: true,
      available: true,
    };
  } catch (error) {
    return {
      ok: false,
      available: false,
      error: formatError(error),
    };
  }
}

export async function clearHistory(): Promise<HistoryMutationResult> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(HISTORY_STORE_NAME, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE_NAME);
    store.clear();
    await waitForTransaction(tx);
    return {
      ok: true,
      available: true,
    };
  } catch (error) {
    return {
      ok: false,
      available: false,
      error: formatError(error),
    };
  }
}
