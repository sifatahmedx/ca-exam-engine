import { CLOUDFLARE_API_BASE_URL } from '../config/api';
import { validateExamData } from '../domain/parser';
import type { SavedCustomExam } from '../domain/types';
import {
  CUSTOM_EXAMS_STORE_NAME,
  formatError,
  openAppDb,
  requestToPromise,
  waitForTransaction,
} from './indexedDb';

export { CUSTOM_EXAMS_STORE_NAME };

export interface CustomExamListResult {
  exams: SavedCustomExam[];
  available: boolean;
  source?: 'cloud' | 'local';
  error?: string;
}

export interface CustomExamMutationResult {
  ok: boolean;
  available: boolean;
  error?: string;
}

function normalizeApiBase(apiBaseUrlOverride?: string): string {
  return (apiBaseUrlOverride ?? CLOUDFLARE_API_BASE_URL)
    .trim()
    .replace(/\/+$/, '');
}

function sortNewestFirst(exams: SavedCustomExam[]): SavedCustomExam[] {
  return [...exams].sort((a, b) => {
    if (b.addedAt !== a.addedAt) {
      return b.addedAt - a.addedAt;
    }
    return b.id.localeCompare(a.id);
  });
}

async function listLocalCustomExams(): Promise<CustomExamListResult> {
  let db: IDBDatabase | null = null;
  try {
    db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readonly');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    const raw = (await requestToPromise(store.getAll())) as SavedCustomExam[];
    await waitForTransaction(tx);
    return {
      exams: sortNewestFirst(raw),
      available: true,
      source: 'local',
    };
  } catch (error) {
    return {
      exams: [],
      available: false,
      source: 'local',
      error: formatError(error),
    };
  } finally {
    db?.close();
  }
}

async function syncCloudExamsToLocalCache(exams: SavedCustomExam[]): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    await requestToPromise(store.clear());
    for (const entry of exams) {
      await requestToPromise(store.put(entry));
    }
    await waitForTransaction(tx);
  } catch {
    // Local cache sync is best-effort; Cloudflare D1 remains the source of truth
  } finally {
    db?.close();
  }
}

function parseRemoteCustomExams(raw: unknown): SavedCustomExam[] {
  if (typeof raw !== 'object' || raw === null) return [];
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.exams)) return [];

  const valid: SavedCustomExam[] = [];
  for (const item of record.exams) {
    if (typeof item !== 'object' || item === null) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const addedAt = Number(obj.addedAt);
    if (!id || !Number.isFinite(addedAt)) continue;
    const validation = validateExamData(obj.exam);
    if (!validation.ok) continue;
    valid.push({
      id,
      addedAt,
      exam: validation.exam,
    });
  }

  return sortNewestFirst(valid);
}

export async function listCustomExams(
  apiBaseUrlOverride?: string,
): Promise<CustomExamListResult> {
  const apiBase = normalizeApiBase(apiBaseUrlOverride);
  if (apiBase) {
    try {
      const response = await fetch(`${apiBase}/api/exams?_t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload: unknown = await response.json();
      const exams = parseRemoteCustomExams(payload);
      await syncCloudExamsToLocalCache(exams);
      return {
        exams,
        available: true,
        source: 'cloud',
      };
    } catch {
      // Fall back to local IndexedDB cache if offline
    }
  }

  return listLocalCustomExams();
}

export async function saveCustomExam(
  entry: SavedCustomExam,
  apiBaseUrlOverride?: string,
): Promise<CustomExamMutationResult> {
  const apiBase = normalizeApiBase(apiBaseUrlOverride);

  let localOk = false;
  let localError: string | undefined;
  let db: IDBDatabase | null = null;
  try {
    db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    await requestToPromise(store.put(entry));
    await waitForTransaction(tx);
    localOk = true;
  } catch (error) {
    localError = formatError(error);
  } finally {
    db?.close();
  }

  let cloudOk = false;
  let cloudError: string | undefined;
  if (apiBase) {
    try {
      const response = await fetch(`${apiBase}/api/exams`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: entry.id,
          addedAt: entry.addedAt,
          exam: entry.exam,
        }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      cloudOk = true;
    } catch (error) {
      cloudError = formatError(error);
    }
  }

  if (cloudOk || localOk) {
    return {
      ok: true,
      available: true,
    };
  }

  return {
    ok: false,
    available: false,
    error: cloudError ?? localError ?? 'Unable to save Custom Exam.',
  };
}

export async function deleteCustomExam(
  id: string,
  apiBaseUrlOverride?: string,
): Promise<CustomExamMutationResult> {
  const apiBase = normalizeApiBase(apiBaseUrlOverride);

  let localOk = false;
  let localError: string | undefined;
  let db: IDBDatabase | null = null;
  try {
    db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    await requestToPromise(store.delete(id));
    await waitForTransaction(tx);
    localOk = true;
  } catch (error) {
    localError = formatError(error);
  } finally {
    db?.close();
  }

  let cloudOk = false;
  let cloudError: string | undefined;
  if (apiBase) {
    try {
      const response = await fetch(
        `${apiBase}/api/exams/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        },
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      cloudOk = true;
    } catch (error) {
      cloudError = formatError(error);
    }
  }

  if (cloudOk || localOk) {
    return {
      ok: true,
      available: true,
    };
  }

  return {
    ok: false,
    available: false,
    error: cloudError ?? localError ?? 'Unable to delete Custom Exam.',
  };
}

export async function clearCustomExams(): Promise<CustomExamMutationResult> {
  let db: IDBDatabase | null = null;
  try {
    db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    await requestToPromise(store.clear());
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
  } finally {
    db?.close();
  }
}
