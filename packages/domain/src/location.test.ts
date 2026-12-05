import { expect, test } from "bun:test";
import { approxLocation, distanceKm, nearestGym } from "./location";

test("approximate location rounds to ~100 m and rejects invalid input", () => {
  expect(approxLocation({ lat: -23.561684, lng: -46.655981 })).toEqual({
    lat: -23.562,
    lng: -46.656,
  });
  expect(approxLocation({ lat: -0.0001, lng: 0.0002 })).toEqual({
    lat: 0,
    lng: 0,
  });
  expect(approxLocation({ lat: 91, lng: 0 })).toBeNull();
  expect(approxLocation({ lat: 0, lng: -181 })).toBeNull();
  expect(approxLocation({ lat: Number.NaN, lng: 0 })).toBeNull();
  expect(approxLocation({ lat: 0, lng: Number.POSITIVE_INFINITY })).toBeNull();
});

test("distance uses the great circle", () => {
  const paulista = { lat: -23.562, lng: -46.656 };
  expect(distanceKm(paulista, paulista)).toBe(0);
  // 0.001° of latitude ≈ 111 m
  expect(distanceKm(paulista, { lat: -23.561, lng: -46.656 })).toBeCloseTo(
    0.111,
    2,
  );
});

test("nearest gym within the radius wins; gyms without location never match", () => {
  const here = { lat: -23.562, lng: -46.656 };
  const gyms = [
    { id: "home", location: null },
    { id: "far", location: { lat: -23.58, lng: -46.656 } },
    { id: "close", location: { lat: -23.563, lng: -46.656 } },
    { id: "closest", location: { lat: -23.562, lng: -46.657 } },
  ];
  expect(nearestGym(gyms, here)?.id).toBe("closest");
  expect(nearestGym(gyms.slice(0, 2), here)).toBeNull();
  expect(nearestGym(gyms, here, 0.05)).toBeNull();
  expect(nearestGym([], here)).toBeNull();
});
