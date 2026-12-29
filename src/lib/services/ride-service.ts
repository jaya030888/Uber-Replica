import { DEMO_DRIVERS } from "@/lib/demo-data";
import { distanceBetween, durationForDistance, estimateFare } from "@/lib/services/fare-estimation-service";
import { matchAvailableDrivers } from "@/lib/services/driver-matching-service";
import type { Coordinates, Driver, Ride, RideStatus, VehicleType } from "@/lib/ride-types";

type RideStore = {
  rides: Map<string, Ride>;
  drivers: Map<string, Driver>;
};

const globalForRideStore = globalThis as typeof globalThis & { motionRideStore?: RideStore };

const store: RideStore = globalForRideStore.motionRideStore ?? {
  rides: new Map<string, Ride>(),
  drivers: new Map(DEMO_DRIVERS.map((driver) => [driver.id, { ...driver }])),
};

globalForRideStore.motionRideStore = store;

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

export class RideServiceError extends Error {
  constructor(message: string, readonly statusCode = 400) {
    super(message);
    this.name = "RideServiceError";
  }
}

export function listDrivers() {
  return [...store.drivers.values()];
}

export function updateDriverLocation(
  driverId: string,
  location: Coordinates,
  online: boolean,
) {
  const driver = store.drivers.get(driverId);
  if (!driver) throw new RideServiceError("Driver not found.", 404);
  const updated = { ...driver, location, online };
  store.drivers.set(driverId, updated);
  return updated;
}

export function createRide(input: {
  riderId: string;
  pickup: Ride["pickup"];
  destination: Ride["destination"];
  vehicleType: VehicleType;
  scheduledPickupAt?: string | null;
}) {
  if (input.pickup.address === input.destination.address) {
    throw new RideServiceError("Pickup and destination must be different.");
  }
  const nearestDriver = nearestAvailableDrivers(input.pickup)[0];
  if (!nearestDriver) {
    throw new RideServiceError("No drivers are available nearby.", 409);
  }
  const distanceKm = distanceBetween(input.pickup, input.destination);
  const durationMinutes = durationForDistance(distanceKm);
  const now = new Date().toISOString();
  const ride: Ride = {
    id: crypto.randomUUID(),
    riderId: input.riderId,
    matchedDriverId: nearestDriver.id,
    driverId: null,
    pickup: input.pickup,
    destination: input.destination,
    vehicleType: input.vehicleType,
    estimatedFare: estimateFare(distanceKm, durationMinutes, input.vehicleType),
    finalFare: null,
    distanceKm,
    durationMinutes,
    etaMinutes: Math.max(2, Math.round(nearestDriver.distanceKm * 3)),
    scheduledPickupAt: input.scheduledPickupAt ?? null,
    status: "REQUESTED",
    createdAt: now,
    updatedAt: now,
  };
  store.rides.set(ride.id, ride);
  return ride;
}

export function getRide(rideId: string) {
  return store.rides.get(rideId);
}

export function updateRideStatus(
  rideId: string,
  status: RideStatus,
  driverId?: string,
) {
  const ride = store.rides.get(rideId);
  if (!ride) throw new RideServiceError("Ride not found.", 404);
  if (!transitions[ride.status]?.includes(status)) {
    throw new RideServiceError(`Cannot move a ride from ${ride.status} to ${status}.`);
  }

  let assignedDriver = ride.driverId;
  if (status === "ACCEPTED") {
    if (!driverId) throw new RideServiceError("A driver ID is required to accept a ride.");
    if (driverId !== ride.matchedDriverId) {
      throw new RideServiceError("This ride is matched with another driver.", 403);
    }
    const driver = store.drivers.get(driverId);
    if (!driver?.online) throw new RideServiceError("This driver is not available.");
    const hasActiveRide = [...store.rides.values()].some(
      (other) => other.id !== rideId
        && other.driverId === driverId
        && !terminalStatuses.includes(other.status),
    );
    if (hasActiveRide) throw new RideServiceError("This driver already has an active ride.", 409);
    assignedDriver = driverId;
  }

  if (["ARRIVING", "IN_PROGRESS", "COMPLETED"].includes(status)
    && (!driverId || driverId !== ride.driverId)) {
    throw new RideServiceError("Only the assigned driver can update this ride.", 403);
  }
  if (status === "REJECTED" && driverId !== ride.matchedDriverId) {
    throw new RideServiceError("Only the matched driver can reject this request.", 403);
  }

  if (ride.driverId && driverId && ride.driverId !== driverId) {
    throw new RideServiceError("This ride is assigned to another driver.", 403);
  }

  const updated: Ride = {
    ...ride,
    status,
    driverId: assignedDriver,
    finalFare: status === "COMPLETED" ? ride.estimatedFare : ride.finalFare,
    updatedAt: new Date().toISOString(),
  };
  store.rides.set(rideId, updated);
  return updated;
}

export function nearestAvailableDrivers(location: Coordinates) {
  return matchAvailableDrivers(listDrivers(), location);
}
