const DEG = Math.PI / 180;

function sinDeg(x: number): number {
  return Math.sin(x * DEG);
}
function cosDeg(x: number): number {
  return Math.cos(x * DEG);
}

export interface SunPosition {
  /** Degrees from straight up, refraction included. */
  zenith: number;
  /** Degrees clockwise from north. */
  azimuth: number;
  declination: number;
  equationOfTimeMinutes: number;
}

function julianDay(date: Date): number {
  return date.getTime() / 86_400_000 + 2_440_587.5;
}

function refractionDegrees(elevation: number): number {
  if (elevation > 85) return 0;
  const t = Math.tan(elevation * DEG);
  let arcSeconds: number;
  if (elevation > 5) arcSeconds = 58.1 / t - 0.07 / t ** 3 + 0.000086 / t ** 5;
  else if (elevation > -0.575)
    arcSeconds = 1735 + elevation * (-518.2 + elevation * (103.4 + elevation * (-12.79 + elevation * 0.711)));
  else arcSeconds = -20.772 / t;
  return arcSeconds / 3600;
}

/**
 * Sun position by the NOAA solar calculator equations (after Meeus), accurate to about 0.01 degree
 * between 1800 and 2100. Longitude is east positive.
 */
export function sunPosition(date: Date, latitude: number, longitude: number): SunPosition {
  const t = (julianDay(date) - 2_451_545) / 36_525;
  const meanLongitude = (((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360) + 360) % 360;
  const meanAnomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const center =
    sinDeg(meanAnomaly) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    sinDeg(2 * meanAnomaly) * (0.019993 - 0.000101 * t) +
    sinDeg(3 * meanAnomaly) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const apparentLongitude = meanLongitude + center - 0.00569 - 0.00478 * sinDeg(omega);
  const meanObliquity = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliquity = meanObliquity + 0.00256 * cosDeg(omega);
  const declination = Math.asin(sinDeg(obliquity) * sinDeg(apparentLongitude)) / DEG;

  const y = Math.tan((obliquity / 2) * DEG) ** 2;
  const l0 = meanLongitude * DEG;
  const m = meanAnomaly * DEG;
  const equationOfTimeMinutes =
    (4 / DEG) *
    (y * Math.sin(2 * l0) -
      2 * eccentricity * Math.sin(m) +
      4 * eccentricity * y * Math.sin(m) * Math.cos(2 * l0) -
      0.5 * y * y * Math.sin(4 * l0) -
      1.25 * eccentricity * eccentricity * Math.sin(2 * m));

  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const trueSolarMinutes = (((utcMinutes + equationOfTimeMinutes + 4 * longitude) % 1440) + 1440) % 1440;
  const hourAngle = trueSolarMinutes / 4 - 180;

  const cosZenith = Math.min(
    1,
    Math.max(-1, sinDeg(latitude) * sinDeg(declination) + cosDeg(latitude) * cosDeg(declination) * cosDeg(hourAngle)),
  );
  const geometricZenith = Math.acos(cosZenith) / DEG;

  const sinZenith = Math.sin(geometricZenith * DEG);
  let azimuth: number;
  if (sinZenith < 1e-9) {
    azimuth = 180;
  } else {
    const cosAzimuth = Math.min(
      1,
      Math.max(-1, (sinDeg(latitude) * cosZenith - sinDeg(declination)) / (cosDeg(latitude) * sinZenith)),
    );
    const fromSouth = Math.acos(cosAzimuth) / DEG;
    azimuth = hourAngle > 0 ? (fromSouth + 180) % 360 : (540 - fromSouth) % 360;
  }

  const elevation = 90 - geometricZenith;
  return {
    zenith: 90 - (elevation + refractionDegrees(elevation)),
    azimuth,
    declination,
    equationOfTimeMinutes,
  };
}

/** Angle between the sun and the panel's normal, in degrees. Panel azimuth is clockwise from north. */
export function incidenceAngle(sun: SunPosition, tilt: number, panelAzimuth: number): number {
  const cosIncidence =
    cosDeg(sun.zenith) * cosDeg(tilt) + sinDeg(sun.zenith) * sinDeg(tilt) * cosDeg(sun.azimuth - panelAzimuth);
  return Math.acos(Math.min(1, Math.max(-1, cosIncidence))) / DEG;
}

/** The azimuth of a panel facing the equator, turned by an offset (positive west). */
export function equatorFacingAzimuth(latitude: number, offset: number): number {
  const base = latitude >= 0 ? 180 : 0;
  const turned = latitude >= 0 ? base + offset : base - offset;
  return ((turned % 360) + 360) % 360;
}

export interface Irradiance {
  /** Beam on a surface facing the sun, W/m². */
  dni: number;
  /** Diffuse on a horizontal surface, W/m². */
  dhi: number;
  /** Global on a horizontal surface, W/m². */
  ghi: number;
}

/** Sunlight on the tilted panel: beam, isotropic sky diffuse and ground reflection. */
export function planeOfArray(sun: SunPosition, irradiance: Irradiance, tilt: number, panelAzimuth: number, albedo: number): number {
  if (sun.zenith >= 90) return 0;
  const beam = irradiance.dni * Math.max(0, cosDeg(incidenceAngle(sun, tilt, panelAzimuth)));
  const sky = irradiance.dhi * ((1 + cosDeg(tilt)) / 2);
  const ground = irradiance.ghi * albedo * ((1 - cosDeg(tilt)) / 2);
  return Math.max(0, beam + sky + ground);
}

export interface HourlyWeather {
  /** Start of the hour, UTC. */
  time: Date;
  irradiance: Irradiance;
  airTemperature: number;
}

export interface DayHour {
  /** Mean sunlight on the panel over the local hour, W/m². */
  poa: number;
  airTemperature: number;
}

export interface MonthDays {
  month: number;
  typical: readonly DayHour[];
  poor: readonly DayHour[];
  days: number;
}

export interface PanelGeometry {
  latitude: number;
  longitude: number;
  tilt: number;
  azimuthOffset: number;
  albedo: number;
  /** Offset of local clock time from UTC in minutes, for example 60 in Lagos. */
  utcOffsetMinutes: number;
}

/**
 * Groups hourly weather into local days, then for each month returns the mean day and the day at the
 * 10th percentile of daily sunlight on the panel.
 */
export function typicalAndPoorDays(rows: readonly HourlyWeather[], geometry: PanelGeometry): MonthDays[] {
  const panelAzimuth = equatorFacingAzimuth(geometry.latitude, geometry.azimuthOffset);
  const days = new Map<string, { month: number; hours: (DayHour | null)[] }>();

  for (const row of rows) {
    const middle = new Date(row.time.getTime() + 30 * 60_000);
    const sun = sunPosition(middle, geometry.latitude, geometry.longitude);
    const poa = planeOfArray(sun, row.irradiance, geometry.tilt, panelAzimuth, geometry.albedo);
    const local = new Date(row.time.getTime() + geometry.utcOffsetMinutes * 60_000);
    const key = local.toISOString().slice(0, 10);
    const entry = days.get(key) ?? { month: local.getUTCMonth() + 1, hours: Array.from({ length: 24 }, () => null) };
    entry.hours[local.getUTCHours()] = { poa, airTemperature: row.airTemperature };
    days.set(key, entry);
  }

  const result: MonthDays[] = [];
  for (let month = 1; month <= 12; month++) {
    const complete = [...days.values()]
      .filter((d) => d.month === month && d.hours.every((h) => h !== null))
      .map((d) => d.hours.filter((h): h is DayHour => h !== null));
    if (complete.length === 0) continue;

    const typical = Array.from({ length: 24 }, (_, h) => ({
      poa: complete.reduce((sum, d) => sum + (d[h]?.poa ?? 0), 0) / complete.length,
      airTemperature: complete.reduce((sum, d) => sum + (d[h]?.airTemperature ?? 0), 0) / complete.length,
    }));
    const ranked = [...complete].sort((a, b) => dayEnergy(a) - dayEnergy(b));
    const poor = ranked[Math.floor(0.1 * (ranked.length - 1))] ?? typical;
    result.push({ month, typical, poor, days: complete.length });
  }
  return result;
}

export function dayEnergy(day: readonly DayHour[]): number {
  return day.reduce((sum, h) => sum + h.poa, 0);
}
