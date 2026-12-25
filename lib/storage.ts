import type { Audit } from "./audit";

const DB_NAME = "lamphour";
const DB_VERSION = 1;
const AUDIT_STORE = "audit";
const PHOTO_STORE = "photos";
const AUDIT_KEY = "current";

export interface StoredPhoto {
  blob: Blob;
  width: number;
  height: number;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIT_STORE)) db.createObjectStore(AUDIT_STORE);
      if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexedDB open failed"));
  });
}

function run<T>(store: string, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const request = action(tx.objectStore(store));
        tx.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
        const fail = (): void => {
          db.close();
          reject(tx.error ?? new Error("indexedDB transaction failed"));
        };
        tx.onerror = fail;
        tx.onabort = fail;
      }),
  );
}

function isAudit(value: unknown): value is Audit {
  return typeof value === "object" && value !== null && "version" in value && value.version === 1;
}

export async function loadAudit(): Promise<Audit | null> {
  const value: unknown = await run(AUDIT_STORE, "readonly", (s) => s.get(AUDIT_KEY));
  return isAudit(value) ? value : null;
}

export async function saveAudit(audit: Audit): Promise<void> {
  await run(AUDIT_STORE, "readwrite", (s) => s.put(audit, AUDIT_KEY));
}

export async function savePhoto(id: string, photo: StoredPhoto): Promise<void> {
  await run(PHOTO_STORE, "readwrite", (s) => s.put(photo, id));
}

export async function loadPhoto(id: string): Promise<StoredPhoto | null> {
  const value: unknown = await run(PHOTO_STORE, "readonly", (s) => s.get(id));
  if (typeof value === "object" && value !== null && "blob" in value && value.blob instanceof Blob && "width" in value && "height" in value) {
    return { blob: value.blob, width: Number(value.width), height: Number(value.height) };
  }
  return null;
}

/** Removes the whole database, so nothing from the audit is left on this device. */
export function deleteEverything(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("indexedDB delete failed"));
  });
}

export async function storedKeys(): Promise<{ audit: number; photos: number }> {
  const audit = await run(AUDIT_STORE, "readonly", (s) => s.count());
  const photos = await run(PHOTO_STORE, "readonly", (s) => s.count());
  return { audit, photos };
}
