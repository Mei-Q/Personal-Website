import proj4 from "proj4";
export const rad = Math.PI / 180;
export function dipAngle(
  dip: number,
  strike: number,
  section: number,
  inverse = false
) {
  if (
    ![dip, strike, section].every(Number.isFinite) ||
    dip < 0 ||
    dip > 90 ||
    strike < 0 ||
    strike > 360 ||
    section < 0 ||
    section > 360
  )
    return NaN;
  const factor = Math.abs(Math.sin((section - strike) * rad));
  if (factor < 1e-10) return inverse || dip === 90 ? NaN : 0;
  return Math.atan(Math.tan(dip * rad) * (inverse ? 1 / factor : factor)) / rad;
}
export function utm(
  x: number,
  y: number,
  zone: number,
  south = false,
  inverse = false
) {
  if (
    !Number.isInteger(zone) ||
    zone < 1 ||
    zone > 60 ||
    ![x, y].every(Number.isFinite)
  )
    throw Error();
  const spec =
    "+proj=utm +datum=WGS84 +units=m +zone=" + zone + (south ? " +south" : "");
  const p = inverse
    ? proj4(spec, "EPSG:4326", [x, y])
    : proj4("EPSG:4326", spec, [x, y]);
  const [lon, lat] = inverse ? p : [x, y];
  if (
    !p.every(Number.isFinite) ||
    Math.abs(lon) > 180 ||
    lat < -80 ||
    lat > 84 ||
    (south ? lat > 0 : lat < 0) ||
    Math.abs(lon - (zone * 6 - 183)) > 6
  )
    throw Error();
  return p;
}
export function angleText(n: number) {
  if (!Number.isFinite(n) || Math.abs(n) > 180) return "超出范围";
  const v = Math.round(Math.abs(n) * 360000);
  return (
    (n < 0 ? "−" : "") +
    Math.floor(v / 360000) +
    "° " +
    (Math.floor(v / 6000) % 60) +
    "′ " +
    ((v % 6000) / 100).toFixed(2) +
    "″"
  );
}

/** Ratio of target to physical units. The reference particle is a sphere. */
export function demScale(
  d: number,
  rho: number,
  g: number,
  d2: number,
  m2: number,
  g2: number
) {
  if (![d, rho, g, d2, m2, g2].every((v) => Number.isFinite(v) && v > 0))
    return null;
  const length = d2 / d,
    mass = m2 / ((Math.PI * rho * d ** 3) / 6),
    time = Math.sqrt((length * g) / g2);
  const factors = {
    length,
    mass,
    time,
    density: mass / length ** 3,
    stress: mass / (length * time ** 2),
    speed: length / time,
    force: (mass * length) / time ** 2
  };
  return Object.values(factors).every((v) => v > 0 && Number.isFinite(v))
    ? factors
    : null;
}
