import type { Coordinates, Driver, VehicleType } from "@/lib/ride-types";

export const DEMO_LOCATIONS = [
  { label: "Chennai Central", lat: 13.0827, lng: 80.2755 },
  { label: "T. Nagar, Panagal Park", lat: 13.0418, lng: 80.2341 },
  { label: "Marina Beach", lat: 13.0500, lng: 80.2824 },
  { label: "Chennai International Airport", lat: 12.9941, lng: 80.1709 },
  { label: "Adyar, Gandhi Nagar", lat: 13.0067, lng: 80.2570 },
  { label: "Phoenix Marketcity", lat: 12.9915, lng: 80.2170 },
] as const;

export const DEMO_DRIVERS: Driver[] = [
  {
    id: "demo-driver-1",
    name: "Maya Chen",
    rating: 4.98,
    vehicle: "Subaru Crosstrek",
    vehicleColor: "Black",
    plate: "8ABC123",
    online: true,
    location: { lat: 13.0712, lng: 80.2591 },
  },
  {
    id: "demo-driver-2",
    name: "Arjun Kumar",
    rating: 4.91,
    vehicle: "Hyundai Creta",
    vehicleColor: "Silver",
    plate: "TN09AB2468",
    online: false,
    location: { lat: 13.0274, lng: 80.2461 },
  },
];

const vehicleRates: Record<VehicleType, { base: number; perKm: number; perMinute: number; multiplier: number }> = {
  Economy: { base: 49, perKm: 13, perMinute: 1.2, multiplier: 1 },
  Comfort: { base: 72, perKm: 17, perMinute: 1.6, multiplier: 1.22 },
  Premium: { base: 110, perKm: 24, perMinute: 2.1, multiplier: 1.55 },
};

export function distanceBetween(a: Coordinates, b: Coordinates) {
  const radians = (value: number) => value * Math.PI / 180;
  const latDelta = radians(b.lat - a.lat);
  const lngDelta = radians(b.lng - a.lng);
  const haversine = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(lngDelta / 2) ** 2;
  return Number((6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine)) * 1.22).toFixed(1));
}

export function durationForDistance(distanceKm: number) {
  return Math.max(8, Math.round(distanceKm * 3.3 + 4));
}

export function estimateFare(distanceKm: number, durationMinutes: number, vehicleType: VehicleType) {
  const rates = vehicleRates[vehicleType];
  return Math.round((rates.base + distanceKm * rates.perKm + durationMinutes * rates.perMinute) * rates.multiplier);
}

export function getDemoFare(
  pickup: Coordinates,
  destination: Coordinates,
  vehicleType: VehicleType,
) {
  const distanceKm = distanceBetween(pickup, destination);
  const minutes = durationForDistance(distanceKm);
  return { distanceKm, minutes, fare: estimateFare(distanceKm, minutes, vehicleType) };
}
