import { DATA_MODE } from "@/config/data-mode";
import { DEMO_DRIVERS } from "@/services/demo/data";
import { getDemoFare } from "@/services/demo/fare-service";
import {
  createDemoRide,
  getAvailableDemoDrivers,
  setDemoDriverOnline,
  updateDemoRideStatus,
  type DemoRideRequest,
} from "@/services/demo/ride-service";
import type { Coordinates, Driver, RideStatus, VehicleType } from "@/lib/ride-types";

export const rideDataService = {
  mode: DATA_MODE,
  async estimateFares(pickup: Coordinates, destination: Coordinates) {
    if (DATA_MODE === "api") return (await import("@/services/api/ride-api")).apiRideService.estimateFares(pickup, destination);
    const vehicles: VehicleType[] = ["Economy", "Comfort", "Premium"];
    return Object.fromEntries(vehicles.map((vehicle) => [
      vehicle,
      getDemoFare(pickup, destination, vehicle).fare,
    ])) as Record<VehicleType, number>;
  },
  async getAvailableDrivers(pickup: Coordinates) {
    if (DATA_MODE === "api") return (await import("@/services/api/ride-api")).apiRideService.getAvailableDrivers(pickup);
    return getAvailableDemoDrivers(pickup);
  },
  async createRide(input: DemoRideRequest) {
    if (DATA_MODE === "api") return (await import("@/services/api/ride-api")).apiRideService.createRide(input);
    return createDemoRide(input);
  },
  async updateRideStatus(rideId: string, status: RideStatus, driverId?: string) {
    if (DATA_MODE === "api") return (await import("@/services/api/ride-api")).apiRideService.updateRideStatus(rideId, status, driverId);
    return updateDemoRideStatus(rideId, status, driverId);
  },
  async setDriverOnline(driverId: string, location: Coordinates, online: boolean) {
    if (DATA_MODE === "api") return (await import("@/services/api/ride-api")).apiRideService.setDriverOnline(driverId, location, online);
    setDemoDriverOnline(driverId, location, online);
  },
};

export function getDemoDriver(driverId: string): Driver | undefined {
  return DEMO_DRIVERS.find((driver) => driver.id === driverId);
}

export type { DemoRideRequest };
