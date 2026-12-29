import { NextResponse } from "next/server";
import { distanceBetween, durationForDistance, estimateFare } from "@/lib/services/fare-estimation-service";
import { isValidCoordinates } from "@/lib/services/location-service";
import type { Coordinates, VehicleType } from "@/lib/ride-types";

const vehicleTypes: VehicleType[] = ["Economy", "Comfort", "Premium"];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const pickup = body.pickup as Coordinates;
    const destination = body.destination as Coordinates;
    const vehicleType = body.vehicleType as VehicleType;
    if (!isValidCoordinates(pickup) || !isValidCoordinates(destination) || !vehicleTypes.includes(vehicleType)) {
      return NextResponse.json({ error: "Valid pickup, destination, and vehicle type are required." }, { status: 400 });
    }
    const distanceKm = distanceBetween(pickup, destination);
    const durationMinutes = durationForDistance(distanceKm);
    return NextResponse.json({
      fare: estimateFare(distanceKm, durationMinutes, vehicleType),
      distanceKm,
      durationMinutes,
      vehicleType,
      currency: "INR",
    });
  } catch {
    return NextResponse.json({ error: "The fare estimate request was invalid." }, { status: 400 });
  }
}
