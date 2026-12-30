export const APP_DB_NAME = 'ca-exam-engine-db';
export const APP_DB_VERSION = 1;
export const HISTORY_STORE_NAME = 'history';
export const CUSTOM_EXAMS_STORE_NAME = 'custom_exams';

let cachedDbPromise: Promise<IDBDatabase> | null = null;
let cachedFactory: IDBFactory | null = null;

function getIndexedDBFactory(): IDBFactory | null {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
    return null;
  } catch {
    return null;
  }
}

export function resetAppDbCache(): void {
  const prev = cachedDbPromise;
  cachedDbPromise = null;
  cachedFactory = null;
  if (prev) {
    void prev
      .then((db) => {
        try {
          db.close();
        } catch {
          // Ignore close errors
        }
      })
      .catch(() => {
        // Ignore prior open errors
      });
  }
}

export function openAppDb(): Promise<IDBDatabase> {
  const factory = getIndexedDBFactory();
  if (!factory) {
    cachedDbPromise = null;
    cachedFactory = null;
    return Promise.reject(
      new Error('IndexedDB is not available in this browser environment.'),
    );
  }

  if (cachedDbPromise && cachedFactory === factory) {
    return cachedDbPromise;
  }

  cachedFactory = factory;
  let trackedPromise: Promise<IDBDatabase> | null = null;

  const openPromise = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(APP_DB_NAME, APP_DB_VERSION);
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(HISTORY_STORE_NAME)) {
        const historyStore = db.createObjectStore(HISTORY_STORE_NAME, {
          keyPath: 'id',
        });
        historyStore.createIndex('submittedAt', 'submittedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(CUSTOM_EXAMS_STORE_NAME)) {
        const customStore = db.createObjectStore(CUSTOM_EXAMS_STORE_NAME, {
          keyPath: 'id',
        });
        customStore.createIndex('addedAt', 'addedAt', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      const invalidateIfCurrent = () => {
        if (trackedPromise !== null && cachedDbPromise === trackedPromise) {
          cachedDbPromise = null;
          cachedFactory = null;
        }
      };

      db.onclose = invalidateIfCurrent;
      db.onversionchange = () => {
        invalidateIfCurrent();
        try {
          db.close();
        } catch {
          // Ignore close errors
        }
      };

      resolve(db);
    };

    request.onerror = () => {
      reject(request.error ?? new Error('Failed to open IndexedDB database.'));
    };

    request.onblocked = () => {
      reject(new Error('IndexedDB open request was blocked.'));
    };
  });

  trackedPromise = openPromise.catch((error) => {
    if (trackedPromise !== null && cachedDbPromise === trackedPromise) {
      cachedDbPromise = null;
      cachedFactory = null;
    }
    throw error;
  });
  cachedDbPromise = trackedPromise;

  return cachedDbPromise;
}

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

export function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

export function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
