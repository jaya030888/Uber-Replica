import type { Ride } from "@/lib/ride-types";
import { DEMO_INITIAL_RIDES } from "@/services/demo/data";

export const DEMO_RIDE_STORAGE_KEY = "uber-demo-rides-v1";
export const DEMO_DRIVER_ONLINE_KEY = "uber-demo-driver-online-v1";

export function readDemoRides(): Ride[] {
  try {
    const stored = window.localStorage.getItem(DEMO_RIDE_STORAGE_KEY);
    if (!stored) {
      window.localStorage.setItem(DEMO_RIDE_STORAGE_KEY, JSON.stringify(DEMO_INITIAL_RIDES));
      return DEMO_INITIAL_RIDES;
    }
    const rides: unknown = JSON.parse(stored);
    if (!Array.isArray(rides)) throw new Error("Saved demo ride data is not a list.");
    return rides as Ride[];
  } catch (error) {
    console.error("Could not read saved demo rides.", error);
    return DEMO_INITIAL_RIDES;
  }
}

export function saveDemoRides(rides: Ride[]) {
  try {
    window.localStorage.setItem(DEMO_RIDE_STORAGE_KEY, JSON.stringify(rides));
  } catch (error) {
    console.error("Could not save demo rides.", error);
  }
}

export function setDemoDriverAvailability(online: boolean) {
  try {
    window.localStorage.setItem(DEMO_DRIVER_ONLINE_KEY, String(online));
  } catch (error) {
    console.error("Could not save demo driver availability.", error);
  }
}

export function subscribeToDemoRideUpdates(onRides: (rides: Ride[]) => void) {
  const sync = () => onRides(readDemoRides());
  const onStorage = (event: StorageEvent) => {
    if (event.key === DEMO_RIDE_STORAGE_KEY) sync();
  };
  window.addEventListener("storage", onStorage);
  const interval = window.setInterval(sync, 900);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.clearInterval(interval);
  };
}
