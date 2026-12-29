import { NextResponse } from "next/server";
import { nearestAvailableDrivers } from "@/lib/services/ride-service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const latitude = searchParams.get("lat");
  const longitude = searchParams.get("lng");
  if (latitude === null || longitude === null) {
    return NextResponse.json({ error: "Valid latitude and longitude query parameters are required." }, { status: 400 });
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Valid latitude and longitude query parameters are required." }, { status: 400 });
  }
  return NextResponse.json({ drivers: nearestAvailableDrivers({ lat, lng }) });
}
