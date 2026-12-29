import type { Coordinates, VehicleType } from "@/lib/ride-types";

const vehicleRates: Record<VehicleType, { base: number; perKm: number; perMinute: number; multiplier: number }> = {
  Economy: { base: 49, perKm: 13, perMinute: 1.2, multiplier: 1 },
  Comfort: { base: 72, perKm: 17, perMinute: 1.6, multiplier: 1.22 },
  Premium: { base: 110, perKm: 24, perMinute: 2.1, multiplier: 1.55 },
};

export function estimateDemoDistance(pickup: Coordinates, destination: Coordinates) {
  const radians = (value: number) => value * Math.PI / 180;
  const latDelta = radians(destination.lat - pickup.lat);
  const lngDelta = radians(destination.lng - pickup.lng);
  const haversine = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(pickup.lat)) * Math.cos(radians(destination.lat)) * Math.sin(lngDelta / 2) ** 2;
  return Number((6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine)) * 1.22).toFixed(1));
}

export function estimateDemoDuration(distanceKm: number) {
  return Math.max(8, Math.round(distanceKm * 3.3 + 4));
}

export function estimateDemoFare(distanceKm: number, durationMinutes: number, vehicleType: VehicleType) {
  const rate = vehicleRates[vehicleType];
  return Math.round((rate.base + distanceKm * rate.perKm + durationMinutes * rate.perMinute) * rate.multiplier);
}

export function getDemoFare(pickup: Coordinates, destination: Coordinates, vehicleType: VehicleType) {
  const distanceKm = estimateDemoDistance(pickup, destination);
  const minutes = estimateDemoDuration(distanceKm);
  return { distanceKm, minutes, fare: estimateDemoFare(distanceKm, minutes, vehicleType) };
}
