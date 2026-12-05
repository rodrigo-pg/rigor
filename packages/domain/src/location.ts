/** Approximate coordinates: three decimals (~100 m) is all the product ever stores. */
export type ApproxLocation = { lat: number; lng: number };

/** Radius in which a saved gym counts as "here" for a switch suggestion. */
export const nearbyGymKm = 0.3;

const round = (value: number) => Math.round(value * 1000) / 1000 + 0;

/** Rounds to ~100 m, or returns null for out-of-range or non-finite input. */
export function approxLocation(input: {
  lat: number;
  lng: number;
}): ApproxLocation | null {
  const { lat, lng } = input;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: round(lat), lng: round(lng) };
}

/** Great-circle distance in km (haversine). */
export function distanceKm(a: ApproxLocation, b: ApproxLocation) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The closest saved gym within `maxKm` of `here`, or null. Gyms without a
 * saved location never match. Ties keep the first gym in input order.
 */
export function nearestGym<T extends { location: ApproxLocation | null }>(
  gyms: readonly T[],
  here: ApproxLocation,
  maxKm = nearbyGymKm,
): T | null {
  let best: { gym: T; km: number } | null = null;
  for (const gym of gyms) {
    if (!gym.location) continue;
    const km = distanceKm(gym.location, here);
    if (km <= maxKm && (!best || km < best.km)) best = { gym, km };
  }
  return best?.gym ?? null;
}
