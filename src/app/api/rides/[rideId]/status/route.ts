import { NextResponse } from "next/server";
import { RideServiceError, updateRideStatus } from "@/lib/services/ride-service";
import type { RideStatus } from "@/lib/ride-types";

const statuses: RideStatus[] = [
  "REQUESTED",
  "MATCHING",
  "ACCEPTED",
  "ARRIVING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ rideId: string }> },
) {
  try {
    const { rideId } = await context.params;
    const body = await request.json();
    if (!statuses.includes(body.status)) {
      return NextResponse.json({ error: "A valid ride status is required." }, { status: 400 });
    }
    if (body.driverId !== undefined && typeof body.driverId !== "string") {
      return NextResponse.json({ error: "Driver ID must be a string." }, { status: 400 });
    }
    const ride = updateRideStatus(rideId, body.status, body.driverId);
    return NextResponse.json({ ride });
  } catch (error) {
    if (error instanceof RideServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "The ride status request was invalid." }, { status: 400 });
  }
}
