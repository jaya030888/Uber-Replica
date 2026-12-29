import { DEMO_DRIVERS } from "@/services/demo/data";
import {
  DEMO_DRIVER_ONLINE_KEY,
  readDemoRides,
  saveDemoRides,
  setDemoDriverAvailability,
  subscribeToDemoRideUpdates,
} from "@/lib/services/demo-realtime-service";
import type { Driver } from "@/lib/ride-types";

const AVAILABILITY_KEY = "motion-demo-driver-availability-v1";

export { DEMO_DRIVER_ONLINE_KEY, readDemoRides, saveDemoRides, subscribeToDemoRideUpdates };

export function getDemoDriverAvailability(drivers: Driver[] = DEMO_DRIVERS) {
  let saved: Record<string, boolean> = {};
  try {
    const serialized = window.localStorage.getItem(AVAILABILITY_KEY);
    if (serialized) saved = JSON.parse(serialized) as Record<string, boolean>;
    const legacy = window.localStorage.getItem(DEMO_DRIVER_ONLINE_KEY);
    if (legacy !== null && saved["demo-driver-1"] === undefined) saved["demo-driver-1"] = legacy !== "false";
  } catch (error) {
    console.error("Could not read demo driver availability.", error);
  }
  return drivers.map((driver) => ({ ...driver, online: saved[driver.id] ?? driver.online }));
}

export function setDemoDriverAvailabilityForId(driverId: string, online: boolean) {
  try {
    const current = getDemoDriverAvailability();
    const next = Object.fromEntries(current.map((driver) => [driver.id, driver.id === driverId ? online : driver.online]));
    window.localStorage.setItem(AVAILABILITY_KEY, JSON.stringify(next));
    if (driverId === "demo-driver-1") setDemoDriverAvailability(online);
  } catch (error) {
    console.error("Could not save demo driver availability.", error);
  }
}

export function subscribeToDemoAvailability(onDrivers: (drivers: Driver[]) => void) {
  const sync = () => onDrivers(getDemoDriverAvailability());
  const onStorage = (event: StorageEvent) => {
    if (event.key === AVAILABILITY_KEY || event.key === DEMO_DRIVER_ONLINE_KEY) sync();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
