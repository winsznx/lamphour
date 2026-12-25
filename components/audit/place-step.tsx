"use client";

import { LocateFixed } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import type { Audit, Place } from "@/lib/audit";
import type { AuditChange } from "@/lib/audit-store";
import { fetchSunFor } from "@/lib/read-client";

type CityKey = keyof typeof copy.audit.place.cities;

const CITIES: readonly { key: CityKey; latitude: number; longitude: number; utcOffsetMinutes: number }[] = [
  { key: "lagos", latitude: 6.5244, longitude: 3.3792, utcOffsetMinutes: 60 },
  { key: "abuja", latitude: 9.0765, longitude: 7.3986, utcOffsetMinutes: 60 },
  { key: "portHarcourt", latitude: 4.8156, longitude: 7.0498, utcOffsetMinutes: 60 },
  { key: "ibadan", latitude: 7.3775, longitude: 3.947, utcOffsetMinutes: 60 },
  { key: "kano", latitude: 12.0022, longitude: 8.592, utcOffsetMinutes: 60 },
  { key: "enugu", latitude: 6.4584, longitude: 7.5464, utcOffsetMinutes: 60 },
  { key: "beninCity", latitude: 6.335, longitude: 5.6037, utcOffsetMinutes: 60 },
  { key: "kaduna", latitude: 10.5105, longitude: 7.4165, utcOffsetMinutes: 60 },
  { key: "accra", latitude: 5.6037, longitude: -0.187, utcOffsetMinutes: 0 },
  { key: "nairobi", latitude: -1.2921, longitude: 36.8219, utcOffsetMinutes: 180 },
];

type SunState = "idle" | "loading" | "failed";

function browserOffset(): number {
  return -new Date().getTimezoneOffset();
}

export function PlaceStep({ audit, onChange }: { audit: Audit; onChange: AuditChange }): ReactNode {
  const [sunState, setSunState] = useState<SunState>("idle");
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");

  const choose = (place: Place): void => {
    onChange((a) => ({ ...a, place, sun: null }));
    setSunState("loading");
    fetchSunFor(place).then((sun) => {
      if (sun) {
        onChange((a) => (a.place?.latitude === place.latitude && a.place.longitude === place.longitude ? { ...a, sun } : a));
        setSunState("idle");
      } else setSunState("failed");
    }, (error: unknown) => {
      console.warn("sun fetch failed", error instanceof Error ? error.name : error);
      setSunState("failed");
    });
  };

  const locate = (): void => {
    if (!("geolocation" in navigator)) {
      setDenied(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setDenied(false);
        choose({ name: copy.audit.place.myLocation, latitude: position.coords.latitude, longitude: position.coords.longitude, utcOffsetMinutes: browserOffset() });
      },
      () => {
        setLocating(false);
        setDenied(true);
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };

  const latitude = Number(lat);
  const longitude = Number(lon);
  const coordinatesValid = lat.trim() !== "" && lon.trim() !== "" && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;

  return (
    <section>
      <h1 className="text-3xl font-semibold leading-tight">{copy.audit.place.title}</h1>
      <Button className="mt-6 w-full" onClick={locate} disabled={locating}>
        <LocateFixed size={18} aria-hidden />
        {locating ? copy.audit.place.locating : copy.audit.place.useLocation}
      </Button>
      {denied ? <p className="mt-2 text-fail">{copy.audit.place.locationDenied}</p> : null}

      <h2 className="mt-8 text-lg font-semibold">{copy.audit.place.chooseCity}</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {CITIES.map((city) => {
          const name = copy.audit.place.cities[city.key];
          const chosen = audit.place?.name === name;
          return (
            <Button
              key={city.key}
              variant={chosen ? "primary" : "secondary"}
              aria-pressed={chosen}
              onClick={() => choose({ name, latitude: city.latitude, longitude: city.longitude, utcOffsetMinutes: city.utcOffsetMinutes })}
            >
              {name}
            </Button>
          );
        })}
      </div>

      <h2 className="mt-8 text-lg font-semibold">{copy.audit.place.enterCoordinates}</h2>
      <form
        className="mt-2 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (coordinatesValid) choose({ name: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`, latitude, longitude, utcOffsetMinutes: browserOffset() });
        }}
      >
        <label className="grid gap-1">
          <span className="text-sm text-quiet">{copy.audit.place.latitude}</span>
          <input inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} className="min-h-12 w-32 rounded-sm border border-hairline bg-transparent px-3 tabular-nums" />
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-quiet">{copy.audit.place.longitude}</span>
          <input inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} className="min-h-12 w-32 rounded-sm border border-hairline bg-transparent px-3 tabular-nums" />
        </label>
        <Button type="submit" variant="secondary" disabled={!coordinatesValid}>
          {copy.audit.place.useCoordinates}
        </Button>
      </form>

      <div className="mt-8" aria-live="polite">
        {sunState === "loading" ? <Quiet>{copy.audit.place.loadingSun}</Quiet> : null}
        {sunState === "failed" && audit.place ? (
          <div>
            <p className="text-fail">{copy.audit.place.sunFailed}</p>
            <Button variant="secondary" className="mt-2" onClick={() => audit.place && choose(audit.place)}>
              {copy.audit.place.retry}
            </Button>
          </div>
        ) : null}
        {sunState === "idle" && audit.place && audit.sun ? <p>{copy.audit.place.chosen(audit.place.name)}</p> : null}
      </div>
    </section>
  );
}
