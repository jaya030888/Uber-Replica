import { DEMO_DRIVERS } from "@/services/demo/data";
import { estimateDemoDistance, estimateDemoDuration, estimateDemoFare } from "@/services/demo/fare-service";
import {
  getDemoDriverAvailability,
  readDemoRides,
  saveDemoRides,
  setDemoDriverAvailabilityForId,
} from "@/services/demo/sync-service";
import type { Coordinates, Driver, Ride, RideRequest, RideStatus } from "@/lib/ride-types";

const terminalStatuses: RideStatus[] = ["COMPLETED", "CANCELLED", "REJECTED", "EXPIRED"];
const transitions: Record<RideStatus, RideStatus[]> = {
  REQUESTED: ["MATCHING", "CANCELLED", "REJECTED", "EXPIRED"],
  MATCHING: ["ACCEPTED", "CANCELLED", "REJECTED", "EXPIRED"],
  ACCEPTED: ["ARRIVING", "CANCELLED"],
  ARRIVING: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
  EXPIRED: [],
};

export type DemoRideRequest = RideRequest;

export function getDemoDrivers() {
  return getDemoDriverAvailability(DEMO_DRIVERS);
}

export function getAvailableDemoDrivers(pickup: Coordinates) {
  return getDemoDrivers()
    .filter((driver) => driver.online)
    .filter((driver) => !readDemoRides().some(
      (ride) => ride.driverId === driver.id && !terminalStatuses.includes(ride.status),
    ))
    .map((driver) => ({ ...driver, distanceKm: estimateDemoDistance(pickup, driver.location) }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function createDemoRide(input: DemoRideRequest): Ride {
  if (input.pickup.address === input.destination.address) {
    throw new Error("Pickup and destination must be different.");
  }
  const nearestDriver = getAvailableDemoDrivers(input.pickup)[0];
  if (!nearestDriver) throw new Error("No drivers are available nearby. Try again when a driver is online.");

  const distanceKm = estimateDemoDistance(input.pickup, input.destination);
  const durationMinutes = estimateDemoDuration(distanceKm);
  const now = new Date().toISOString();
  const requested: Ride = {
    id: crypto.randomUUID(),
    riderId: input.riderId,
    matchedDriverId: nearestDriver.id,
    driverId: null,
    pickup: input.pickup,
    destination: input.destination,
    vehicleType: input.vehicleType,
    estimatedFare: estimateDemoFare(distanceKm, durationMinutes, input.vehicleType),
    finalFare: null,
    distanceKm,
    durationMinutes,
    etaMinutes: Math.max(2, Math.round(nearestDriver.distanceKm * 3)),
    scheduledPickupAt: input.scheduledPickupAt ?? null,
    status: "REQUESTED",
    createdAt: now,
    updatedAt: now,
  };
  const matching = { ...requested, status: "MATCHING" as const };
  saveDemoRides([matching, ...readDemoRides().filter((ride) => ride.id !== matching.id)]);
  return matching;
}

export function updateDemoRideStatus(rideId: string, status: RideStatus, driverId?: string) {
  const rides = readDemoRides();
  const ride = rides.find((item) => item.id === rideId);
  if (!ride) throw new Error("Ride not found in local demo history.");
  if (!transitions[ride.status]?.includes(status)) {
    throw new Error(`Cannot move a ride from ${ride.status} to ${status}.`);
  }

  let assignedDriverId = ride.driverId;
  if (status === "ACCEPTED") {
    if (!driverId) throw new Error("A driver ID is required to accept a ride.");
    if (driverId !== ride.matchedDriverId) throw new Error("This ride is matched with another driver.");
    const driver = getDemoDrivers().find((item) => item.id === driverId);
    if (!driver?.online) throw new Error("This driver is not available.");
    const hasActiveRide = rides.some(
      (other) => other.id !== rideId
        && other.driverId === driverId
        && !terminalStatuses.includes(other.status),
    );
    if (hasActiveRide) throw new Error("This driver already has an active ride.");
    assignedDriverId = driverId;
  }
  if (["ARRIVING", "IN_PROGRESS", "COMPLETED"].includes(status)
    && (!driverId || driverId !== ride.driverId)) {
    throw new Error("Only the assigned driver can update this ride.");
  }
  if (status === "REJECTED" && driverId !== ride.matchedDriverId) {
    throw new Error("Only the matched driver can reject this request.");
  }
  if (ride.driverId && driverId && ride.driverId !== driverId) {
    throw new Error("This ride is assigned to another driver.");
  }

  const updated: Ride = {
    ...ride,
    status,
    driverId: assignedDriverId,
    finalFare: status === "COMPLETED" ? ride.estimatedFare : ride.finalFare,
    updatedAt: new Date().toISOString(),
  };
  saveDemoRides(rides.map((item) => item.id === rideId ? updated : item));
  return updated;
}

export function setDemoDriverOnline(driverId: string, location: Coordinates, online: boolean) {
  if (!DEMO_DRIVERS.some((driver: Driver) => driver.id === driverId)) throw new Error("Demo driver not found.");
  setDemoDriverAvailabilityForId(driverId, online);
  return { driverId, location, online };
}
