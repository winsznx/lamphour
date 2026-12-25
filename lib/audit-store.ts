"use client";

import { useSyncExternalStore } from "react";
import { emptyAudit, type Audit } from "./audit";
import { loadAudit, saveAudit } from "./storage";

export interface AuditSnapshot {
  ready: boolean;
  audit: Audit;
  saveFailed: boolean;
}

const SERVER_SNAPSHOT: AuditSnapshot = { ready: false, audit: emptyAudit(), saveFailed: false };
let snapshot: AuditSnapshot = SERVER_SNAPSHOT;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(next: AuditSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

function persist(audit: Audit): void {
  saveAudit(audit).then(
    () => {
      if (snapshot.saveFailed) emit({ ...snapshot, saveFailed: false });
    },
    () => emit({ ...snapshot, saveFailed: true }),
  );
}

/** Reads the saved audit from IndexedDB once per page load. */
export function loadSavedAudit(): Promise<void> {
  loading ??= loadAudit().then(
    (saved) => emit({ ready: true, audit: saved ?? snapshot.audit, saveFailed: false }),
    () => emit({ ...snapshot, ready: true }),
  );
  return loading;
}

export function updateAudit(change: (audit: Audit) => Audit): void {
  const audit = change(snapshot.audit);
  emit({ ...snapshot, audit });
  persist(audit);
}

export function resetAudit(): void {
  loading = null;
  emit({ ready: true, audit: emptyAudit(), saveFailed: false });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void loadSavedAudit();
  return () => listeners.delete(listener);
}

export function useAudit(): AuditSnapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => SERVER_SNAPSHOT,
  );
}
