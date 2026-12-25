import { describe, expect, it } from "vitest";
import spa from "./fixtures/spa-example.json";
import { dayEnergy, equatorFacingAzimuth, incidenceAngle, planeOfArray, sunPosition, typicalAndPoorDays, type HourlyWeather } from "./solar";

describe("sun position against the NREL SPA worked example (Table A5.1)", () => {
  const sun = sunPosition(new Date(spa.inputs.utc), spa.inputs.latitude, spa.inputs.longitude);
  const panelAzimuth = 180 + spa.inputs.surfaceAzimuthRotationFromSouth;

  it("matches the zenith", () => {
    expect(Math.abs(sun.zenith - spa.published.topocentricZenith)).toBeLessThan(0.05);
  });

  it("matches the azimuth", () => {
    expect(Math.abs(sun.azimuth - spa.published.topocentricAzimuth)).toBeLessThan(0.05);
  });

  it("matches the declination and the equation of time", () => {
    expect(Math.abs(sun.declination - spa.published.declination)).toBeLessThan(0.01);
    expect(Math.abs(sun.equationOfTimeMinutes - spa.published.equationOfTimeMinutes)).toBeLessThan(0.05);
  });

  it("matches the incidence angle on the tilted surface", () => {
    expect(Math.abs(incidenceAngle(sun, spa.inputs.surfaceSlope, panelAzimuth) - spa.published.incidenceAngle)).toBeLessThan(0.05);
  });
});

describe("transposition", () => {
  const noon = sunPosition(new Date("2023-12-01T11:30:00Z"), 6.5244, 3.3792);

  it("gives the global value on a flat panel", () => {
    const flat = planeOfArray(noon, { dni: 500, dhi: 300, ghi: 300 + 500 * Math.cos((noon.zenith * Math.PI) / 180) }, 0, 180, 0.2);
    expect(flat).toBeCloseTo(300 + 500 * Math.cos((noon.zenith * Math.PI) / 180), 6);
  });

  it("gives nothing when the sun is down", () => {
    const night = sunPosition(new Date("2023-12-01T23:30:00Z"), 6.5244, 3.3792);
    expect(planeOfArray(night, { dni: 100, dhi: 100, ghi: 100 }, 10, 180, 0.2)).toBe(0);
  });

  it("faces the equator", () => {
    expect(equatorFacingAzimuth(6.5, 0)).toBe(180);
    expect(equatorFacingAzimuth(-26, 0)).toBe(0);
    expect(equatorFacingAzimuth(6.5, 30)).toBe(210);
  });
});

describe("typical and poor day", () => {
  function december(days: number, scale: (day: number) => number): HourlyWeather[] {
    const rows: HourlyWeather[] = [];
    for (let d = 1; d <= days; d++) {
      for (let h = 0; h < 24; h++) {
        const time = new Date(Date.UTC(2023, 11, d, h) - 60 * 60_000);
        const daylight = h >= 7 && h <= 17 ? Math.sin(((h - 6) / 12) * Math.PI) : 0;
        const ghi = 800 * daylight * scale(d);
        rows.push({ time, irradiance: { dni: 0, dhi: ghi, ghi }, airTemperature: 28 });
      }
    }
    return rows;
  }

  const geometry = { latitude: 6.5244, longitude: 3.3792, tilt: 0, azimuthOffset: 0, albedo: 0.2, utcOffsetMinutes: 60 };

  it("takes the mean day and the 10th percentile day", () => {
    const [month] = typicalAndPoorDays(december(31, (d) => d / 31), geometry);
    if (!month) throw new Error("no month");
    expect(month.month).toBe(12);
    expect(month.days).toBe(31);
    expect(dayEnergy(month.poor)).toBeLessThan(dayEnergy(month.typical));
    const meanScale = (31 * 32) / 2 / 31 / 31;
    expect(dayEnergy(month.typical) / dayEnergy(month.poor)).toBeCloseTo(meanScale / (4 / 31), 1);
  });

  it("puts the local hours in Lagos time", () => {
    const [month] = typicalAndPoorDays(december(5, () => 1), geometry);
    expect(month?.typical[6]?.poa ?? -1).toBe(0);
    expect(month?.typical[12]?.poa ?? 0).toBeGreaterThan(700);
  });
});
