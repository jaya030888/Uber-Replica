import { NextResponse } from "next/server";
import { getRide } from "@/lib/services/ride-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ rideId: string }> },
) {
  const { rideId } = await context.params;
  const ride = getRide(rideId);
  if (!ride) return NextResponse.json({ error: "Ride not found." }, { status: 404 });
  return NextResponse.json({ ride });
}
