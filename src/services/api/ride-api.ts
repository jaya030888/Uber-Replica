import type { Coordinates, Ride, RideRequest, RideStatus, VehicleType } from "@/lib/ride-types";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Ride service request failed.");
  return body as T;
}

export const apiRideService = {
  async estimateFares(pickup: Coordinates, destination: Coordinates) {
    const vehicles: VehicleType[] = ["Economy", "Comfort", "Premium"];
    const entries = await Promise.all(vehicles.map(async (vehicleType) => {
      const result = await requestJson<{ fare: number }>("/api/fare/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickup, destination, vehicleType }),
      });
      return [vehicleType, result.fare] as const;
    }));
    return Object.fromEntries(entries) as Record<VehicleType, number>;
  },
  async getAvailableDrivers(pickup: Coordinates) {
    const result = await requestJson<{ drivers: Array<{ id: string }> }>(
      `/api/drivers/available?lat=${pickup.lat}&lng=${pickup.lng}`,
    );
    return result.drivers;
  },
  async createRide(input: RideRequest) {
    const result = await requestJson<{ ride: Ride }>("/api/rides", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return result.ride;
  },
  async updateRideStatus(rideId: string, status: RideStatus, driverId?: string) {
    const result = await requestJson<{ ride: Ride }>(`/api/rides/${rideId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, ...(driverId ? { driverId } : {}) }),
    });
    return result.ride;
  },
  async setDriverOnline(driverId: string, location: Coordinates, online: boolean) {
    await requestJson("/api/drivers/location", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ driverId, ...location, available: online }),
    });
  },
};
