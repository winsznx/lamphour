"use client";

import { Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { FACE_KEY } from "@/components/face-toggle";
import { BottomBar, Button } from "@/components/ui";
import { copy } from "@/content/copy";
import { resetDeviceAudit } from "@/lib/audit-store";
import { deleteEverything } from "@/lib/storage";

type State = "idle" | "deleting" | "done" | "failed";

export function DeleteEverything(): ReactNode {
  const [state, setState] = useState<State>("idle");
  const remove = (): void => {
    setState("deleting");
    deleteEverything().then(
      () => {
        resetDeviceAudit();
        try {
          localStorage.removeItem(FACE_KEY);
        } catch (error) {
          console.warn("face setting not removed", error instanceof Error ? error.name : error);
        }
        setState("done");
      },
      (error: unknown) => {
        console.warn("delete failed", error instanceof Error ? error.name : error);
        setState("failed");
      },
    );
  };
  return (
    <>
      <p className="mt-8 min-h-7 text-lg" aria-live="polite">
        {state === "done" ? copy.privacy.deleted : state === "failed" ? <span className="text-fail">{copy.privacy.deleteFailed}</span> : null}
      </p>
      <BottomBar>
        <Button variant="secondary" className="w-full border-fail text-fail" onClick={remove} disabled={state === "deleting"}>
          <Trash2 size={18} aria-hidden />
          {state === "deleting" ? copy.privacy.deleting : copy.privacy.delete}
        </Button>
      </BottomBar>
    </>
  );
}
