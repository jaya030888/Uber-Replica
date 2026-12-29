export type VehicleType = "Economy" | "Comfort" | "Premium";

export type RideStatus =
  | "REQUESTED"
  | "MATCHING"
  | "ACCEPTED"
  | "ARRIVING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED"
  | "EXPIRED";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface RideLocation extends Coordinates {
  address: string;
}

export interface RideRequest {
  riderId: string;
  pickup: RideLocation;
  destination: RideLocation;
  vehicleType: VehicleType;
  scheduledPickupAt?: string | null;
}

export interface Ride {
  id: string;
  riderId: string;
  matchedDriverId: string | null;
  driverId: string | null;
  pickup: RideLocation;
  destination: RideLocation;
  vehicleType: VehicleType;
  estimatedFare: number;
  finalFare: number | null;
  distanceKm: number;
  durationMinutes: number;
  etaMinutes: number;
  scheduledPickupAt: string | null;
  status: RideStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Driver {
  id: string;
  name: string;
  rating: number;
  vehicle: string;
  vehicleColor: string;
  plate: string;
  vehicleType: VehicleType;
  online: boolean;
  location: Coordinates;
}
