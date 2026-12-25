"use client";

import { Camera, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useStoredPhoto } from "@/components/review/photo-crop";
import { Stepper } from "@/components/stepper";
import { Button, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { APPLIANCE_POWER_FACTOR, valueFor } from "@/engine/assumptions";
import { applianceWatts, TYPICAL_WATTS } from "@/engine/load";
import { APPLIANCE_TYPES, type ApplianceType } from "@/engine/types";
import { defaultRuns, newId, toEngineAppliance, type Audit, type AuditAppliance } from "@/lib/audit";
import type { AuditChange } from "@/lib/audit-store";
import { fileToBase64 } from "@/lib/images";
import { number, watts } from "@/lib/format";
import { failureText, keepPhoto, photoFailureReason, readLabelPhoto, type PhotoReady, type ReadFailure } from "@/lib/read-client";
import { loadPhoto } from "@/lib/storage";

function patch(onChange: AuditChange, id: string, change: Partial<AuditAppliance>): void {
  onChange((a) => ({ ...a, appliances: a.appliances.map((x) => (x.id === id ? { ...x, ...change } : x)) }));
}

async function read(onChange: AuditChange, id: string, photo: PhotoReady): Promise<void> {
  const result = await readLabelPhoto(photo);
  if (result.kind === "label") {
    const type = result.label.applianceType;
    patch(onChange, id, { status: "read", read: result.label, type, name: result.label.name || copy.fields.appliance[type], runs: defaultRuns(type) });
  } else if (result.kind === "no-label") {
    patch(onChange, id, { status: "no-label" });
  } else {
    patch(onChange, id, { status: result.error === "offline" ? "offline" : "unreadable", error: result.error });
  }
}

async function retry(onChange: AuditChange, appliance: AuditAppliance): Promise<void> {
  if (!appliance.photoId) return;
  const stored = await loadPhoto(appliance.photoId);
  if (!stored) return;
  patch(onChange, appliance.id, { status: "reading", error: null });
  await read(onChange, appliance.id, { photoId: appliance.photoId, base64: await fileToBase64(stored.blob), width: stored.width, height: stored.height });
}

function Thumbnail({ photoId }: { photoId: string | null }): ReactNode {
  const photo = useStoredPhoto(photoId);
  if (!photo) return <span className="block size-16 shrink-0 rounded-sm bg-hairline" aria-hidden />;
  return <span className="block size-16 shrink-0 rounded-sm bg-cover bg-center" style={{ backgroundImage: `url(${photo.src})` }} aria-hidden />;
}

function withSource(value: string, confirmed: boolean): string {
  const line = copy.audit.appliances.watts(value);
  return confirmed ? line : `${line}, ${copy.audit.appliances.toConfirm}`;
}

function ApplianceCard({ appliance, overrides, onChange }: { appliance: AuditAppliance; overrides: Audit["overrides"]; onChange: AuditChange }): ReactNode {
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const engine = toEngineAppliance(appliance);
  const typed = Number(draft);
  const status = appliance.status;
  const failure: ReadFailure | null = appliance.error ?? null;
  const reading = status === "reading";
  const derivedLine = (volts: number, amps: number, confirmed: boolean): string => {
    const pf = engine.powerFactor ?? valueFor(APPLIANCE_POWER_FACTOR, "likely", overrides[APPLIANCE_POWER_FACTOR.id]);
    const line = copy.review.derivedWattsWithPf(watts(applianceWatts({ ...engine, volts, amps }, "likely", overrides)), number(volts), number(amps), number(pf));
    return confirmed ? line : `${line}, ${copy.audit.appliances.confirmNext}`;
  };
  const wattsLine =
    appliance.typedWatts !== null
      ? copy.audit.appliances.watts(watts(appliance.typedWatts))
      : appliance.read?.watts
        ? withSource(watts(appliance.read.watts.value), appliance.review.watts !== undefined)
        : status === "read" && engine.watts === null && appliance.read?.volts && appliance.read.amps
          ? derivedLine(appliance.read.volts.value, appliance.read.amps.value, appliance.review.volts !== undefined && appliance.review.amps !== undefined)
          : status === "manual"
            ? `${copy.audit.appliances.watts(watts(TYPICAL_WATTS[appliance.type].likely))}, ${copy.audit.appliances.typical}`
            : null;

  return (
    <li className="border-t border-hairline py-4">
      <div className="flex gap-3">
        <Thumbnail photoId={appliance.photoId} />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold">{reading ? copy.audit.appliances.reading : appliance.name}</p>
          {wattsLine && !reading ? <p className="tabular-nums text-quiet">{wattsLine}</p> : null}
          {status === "no-label" ? <p className="mt-1 text-fail">{copy.audit.appliances.noLabel}</p> : null}
          {status === "unreadable" ? <p className="mt-1 text-fail">{failure && failure !== "model-unavailable" ? failureText(failure) : copy.audit.appliances.unreadable}</p> : null}
          {status === "offline" ? <p className="mt-1 text-fail">{copy.audit.appliances.offline}</p> : null}
        </div>
        <button
          type="button"
          aria-label={copy.audit.appliances.remove(appliance.name)}
          onClick={() => onChange((a) => ({ ...a, appliances: a.appliances.filter((x) => x.id !== appliance.id), plan: null }))}
          className="flex size-12 shrink-0 items-center justify-center rounded-sm text-quiet hover:text-ink"
        >
          <Trash2 size={18} aria-hidden />
        </button>
      </div>
      {!reading ? (
        <div className="mt-3">
          <Stepper
            label={copy.audit.appliances.quantity(appliance.name)}
            value={appliance.quantity}
            min={1}
            max={20}
            step={1}
            display={`x ${appliance.quantity}`}
            onChange={(quantity) => patch(onChange, appliance.id, { quantity })}
          />
        </div>
      ) : null}
      {(status === "unreadable" || status === "offline") && appliance.photoId ? (
        <Button variant="secondary" className="mt-3" onClick={() => void retry(onChange, appliance)}>
          {copy.audit.appliances.retry}
        </Button>
      ) : null}
      {!reading && status !== "read" ? (
        typing ? (
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed > 0) {
                patch(onChange, appliance.id, { typedWatts: typed });
                setTyping(false);
              }
            }}
          >
            <input
              inputMode="decimal"
              aria-label={copy.audit.appliances.wattsLabel(appliance.name)}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-h-12 w-28 rounded-sm border border-hairline bg-transparent px-3 text-lg tabular-nums"
              autoFocus
            />
            <Button type="submit" disabled={!(typed > 0)}>
              {copy.review.save}
            </Button>
          </form>
        ) : (
          <Button variant="quiet" className="mt-2 px-0" onClick={() => setTyping(true)}>
            {copy.audit.appliances.typeNumbers}
          </Button>
        )
      ) : null}
    </li>
  );
}

export function AppliancesStep({ audit, onChange }: { audit: Audit; onChange: AuditChange }): ReactNode {
  const cameraRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);

  const addPhotos = (files: FileList | null): void => {
    for (const file of Array.from(files ?? [])) {
      const id = newId("appliance");
      const photoId = newId("photo");
      const appliance: AuditAppliance = {
        id,
        photoId: null,
        status: "reading",
        error: null,
        read: null,
        type: "other",
        name: copy.fields.appliance.other,
        quantity: 1,
        typedWatts: null,
        review: {},
        runs: defaultRuns("other"),
        locked: false,
      };
      onChange((a) => ({ ...a, appliances: [...a.appliances, appliance], plan: null }));
      keepPhoto(file, photoId).then(
        (photo) => {
          patch(onChange, id, { photoId });
          return read(onChange, id, photo);
        },
        (error: unknown) => patch(onChange, id, { status: "unreadable", error: photoFailureReason(error) }),
      );
    }
  };

  const addByHand = (type: ApplianceType): void => {
    const appliance: AuditAppliance = {
      id: newId("appliance"),
      photoId: null,
      status: "manual",
      error: null,
      read: null,
      type,
      name: copy.fields.appliance[type],
      quantity: 1,
      typedWatts: null,
      review: {},
      runs: defaultRuns(type),
      locked: false,
    };
    onChange((a) => ({ ...a, appliances: [...a.appliances, appliance], plan: null }));
    setAdding(false);
  };

  return (
    <section>
      <h1 className="text-3xl font-semibold leading-tight">{copy.audit.appliances.title}</h1>
      <div className="mt-6 grid gap-2">
        <Button className="min-h-16 text-lg" onClick={() => cameraRef.current?.click()}>
          <Camera size={22} aria-hidden />
          {copy.audit.appliances.camera}
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => chooseRef.current?.click()}>
            <ImagePlus size={18} aria-hidden />
            {copy.audit.appliances.choose}
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
            <Plus size={18} aria-hidden />
            {copy.audit.appliances.addByHand}
          </Button>
        </div>
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            addPhotos(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={chooseRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            addPhotos(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {adding ? (
        <fieldset className="mt-4">
          <legend className="mb-2 text-quiet">{copy.audit.appliances.pickType}</legend>
          <div className="grid grid-cols-2 gap-2">
            {APPLIANCE_TYPES.map((type) => (
              <Button key={type} variant="secondary" onClick={() => addByHand(type)}>
                {copy.fields.appliance[type]}
              </Button>
            ))}
          </div>
        </fieldset>
      ) : null}
      {audit.appliances.length === 0 ? (
        <Quiet className="mt-8 text-lg">{copy.audit.appliances.empty}</Quiet>
      ) : (
        <>
          <Quiet className="mt-8">{copy.audit.appliances.count(audit.appliances.length)}</Quiet>
          <ul className="mt-2">
            {audit.appliances.map((a) => (
              <ApplianceCard key={a.id} appliance={a} overrides={audit.overrides} onChange={onChange} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
