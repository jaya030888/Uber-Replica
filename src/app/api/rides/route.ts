import { NextResponse } from "next/server";
import { createRide, RideServiceError, updateRideStatus } from "@/lib/services/ride-service";
import type { VehicleType } from "@/lib/ride-types";

const vehicleTypes: VehicleType[] = ["Economy", "Comfort", "Premium"];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validLocation = (location: unknown) => {
      if (!location || typeof location !== "object") return false;
      const value = location as Record<string, unknown>;
      return typeof value.address === "string" && value.address.trim().length > 0
        && typeof value.lat === "number" && Number.isFinite(value.lat)
        && typeof value.lng === "number" && Number.isFinite(value.lng)
        && Math.abs(value.lat) <= 90 && Math.abs(value.lng) <= 180;
    };
    if (
      typeof body.riderId !== "string" || !body.riderId
      || !validLocation(body.pickup) || !validLocation(body.destination)
      || !vehicleTypes.includes(body.vehicleType)
      || (body.scheduledPickupAt !== undefined && body.scheduledPickupAt !== null
        && (typeof body.scheduledPickupAt !== "string" || !Number.isFinite(Date.parse(body.scheduledPickupAt))))
    ) {
      return NextResponse.json({ error: "Rider, valid pickup and destination, and vehicle type are required." }, { status: 400 });
    }
    const requestedRide = createRide(body as Parameters<typeof createRide>[0]);
    const ride = updateRideStatus(requestedRide.id, "MATCHING");
    return NextResponse.json({ ride }, { status: 201 });
  } catch (error) {
    if (error instanceof RideServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "The ride request could not be created." }, { status: 400 });
  }
}
