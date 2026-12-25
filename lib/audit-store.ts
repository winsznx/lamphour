"use client";

import { useSyncExternalStore } from "react";
import { DEMO_AUDIT } from "@/data/demo-flat/flat";
import { emptyAudit, type Audit } from "./audit";
import { loadAudit, saveAudit } from "./storage";

export interface AuditSnapshot {
  ready: boolean;
  audit: Audit;
  saveFailed: boolean;
}

export type AuditChange = (change: (audit: Audit) => Audit) => void;

interface AuditStore {
  subscribe: (listener: () => void) => () => void;
  get: () => AuditSnapshot;
  server: () => AuditSnapshot;
  update: AuditChange;
  reset: () => void;
}

interface Persistence {
  load: () => Promise<Audit | null>;
  save: (audit: Audit) => Promise<void>;
}

function createAuditStore(initial: () => Audit, persistence: Persistence | null): AuditStore {
  const serverSnapshot: AuditSnapshot = { ready: persistence === null, audit: initial(), saveFailed: false };
  let snapshot = serverSnapshot;
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const emit = (next: AuditSnapshot): void => {
    snapshot = next;
    for (const listener of listeners) listener();
  };

  const load = (): void => {
    if (!persistence || loading) return;
    loading = persistence.load().then(
      (saved) => emit({ ready: true, audit: saved ?? snapshot.audit, saveFailed: false }),
      (error: unknown) => {
        console.warn("audit not loaded", error instanceof Error ? error.name : error);
        emit({ ...snapshot, ready: true });
      },
    );
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      load();
      return () => listeners.delete(listener);
    },
    get: () => snapshot,
    server: () => serverSnapshot,
    update(change) {
      const audit = change(snapshot.audit);
      emit({ ...snapshot, audit });
      persistence?.save(audit).then(
        () => {
          if (snapshot.saveFailed) emit({ ...snapshot, saveFailed: false });
        },
        (error: unknown) => {
          console.warn("audit not saved", error instanceof Error ? error.name : error);
          emit({ ...snapshot, saveFailed: true });
        },
      );
    },
    reset() {
      emit({ ready: true, audit: initial(), saveFailed: false });
    },
  };
}

/** The person's own audit, kept in this browser's IndexedDB. */
const deviceStore = createAuditStore(emptyAudit, { load: loadAudit, save: saveAudit });
/** The sample flat. Changes last until the tab is closed and are never saved. */
const demoStore = createAuditStore(() => DEMO_AUDIT, null);

export type FlatSource = "device" | "demo";

const STORES: Record<FlatSource, AuditStore> = { device: deviceStore, demo: demoStore };

export function useFlat(source: FlatSource): AuditSnapshot & { change: AuditChange } {
  const store = STORES[source];
  const snapshot = useSyncExternalStore(store.subscribe, store.get, store.server);
  return { ...snapshot, change: store.update };
}

export function resetDeviceAudit(): void {
  deviceStore.reset();
}

export function flatSource(param: string | string[] | undefined): FlatSource {
  return param === "demo" ? "demo" : "device";
}
