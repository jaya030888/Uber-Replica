import type { Coordinates } from "@/lib/ride-types";

export function isValidCoordinates(value: unknown): value is Coordinates {
  if (!value || typeof value !== "object") return false;
  const coordinates = value as Record<string, unknown>;
  return typeof coordinates.lat === "number"
    && Number.isFinite(coordinates.lat)
    && Math.abs(coordinates.lat) <= 90
    && typeof coordinates.lng === "number"
    && Number.isFinite(coordinates.lng)
    && Math.abs(coordinates.lng) <= 180;
}

export function getCurrentBrowserLocation() {
  return new Promise<Coordinates>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location detection isn’t available."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => reject(new Error("Location permission wasn’t available.")),
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 },
    );
  });
}
