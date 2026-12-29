import { distanceBetween } from "@/lib/services/fare-estimation-service";
import type { Coordinates, Driver } from "@/lib/ride-types";

export function matchAvailableDrivers(drivers: Driver[], pickup: Coordinates) {
  return drivers
    .filter((driver) => driver.online)
    .map((driver) => ({ ...driver, distanceKm: distanceBetween(pickup, driver.location) }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
