import { NextResponse } from "next/server";
import { RideServiceError, updateDriverLocation } from "@/lib/services/ride-service";
import { isValidCoordinates } from "@/lib/services/location-service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (
      typeof body.driverId !== "string" || !body.driverId
      || !isValidCoordinates({ lat: body.lat, lng: body.lng })
      || typeof body.available !== "boolean"
    ) {
      return NextResponse.json({ error: "Driver ID, valid coordinates, and availability are required." }, { status: 400 });
    }
    const driver = updateDriverLocation(body.driverId, { lat: body.lat, lng: body.lng }, body.available);
    return NextResponse.json({ driver });
  } catch (error) {
    if (error instanceof RideServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "The driver location request was invalid." }, { status: 400 });
  }
}
