import { describe, expect, it } from "vitest";
import { sunYears, toHourlyWeather } from "./nasa-power";

describe("NASA POWER client", () => {
  it("asks for the last five full years", () => {
    expect(sunYears(new Date("2026-12-25T12:00:00Z"))).toEqual({ start: 2021, end: 2025 });
  });

  it("reads each hour from its start stamp in UTC", () => {
    // #given one hour of POWER's response for 06:00 UTC on 1 Dec 2023
    const rows = toHourlyWeather({
      ALLSKY_SFC_SW_DWN: { "2023120106": 102.95 },
      ALLSKY_SFC_SW_DNI: { "2023120106": 160.42 },
      ALLSKY_SFC_SW_DIFF: { "2023120106": 66 },
      T2M: { "2023120106": 26.15 },
    });
    // #then it is one row stamped at 06:00 UTC
    expect(rows).toEqual([
      { time: new Date("2023-12-01T06:00:00Z"), irradiance: { ghi: 102.95, dni: 160.42, dhi: 66 }, airTemperature: 26.15 },
    ]);
  });

  it("drops hours marked with the fill value", () => {
    const rows = toHourlyWeather({
      ALLSKY_SFC_SW_DWN: { "2023120106": -999 },
      ALLSKY_SFC_SW_DNI: { "2023120106": 160 },
      ALLSKY_SFC_SW_DIFF: { "2023120106": 66 },
      T2M: { "2023120106": 26 },
    });
    expect(rows).toEqual([]);
  });
});
