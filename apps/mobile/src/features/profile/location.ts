import { type ApproxLocation, approxLocation } from "@rigor/domain/location";
import * as Location from "expo-location";

export class LocationDenied extends Error {}

/**
 * Current position rounded to ~100 m before it leaves this function. With
 * `ask: false` it never prompts and returns null unless permission was
 * already granted (used for the passive nearby-gym suggestion).
 */
export async function currentApproxLocation({
  ask,
}: {
  ask: boolean;
}): Promise<ApproxLocation | null> {
  const permission = ask
    ? await Location.requestForegroundPermissionsAsync()
    : await Location.getForegroundPermissionsAsync();
  if (!permission.granted) {
    if (ask) throw new LocationDenied();
    return null;
  }
  const position =
    (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ??
    (await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    }));
  return approxLocation({
    lat: position.coords.latitude,
    lng: position.coords.longitude,
  });
}
