"use client";

import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";
import type { Coordinates } from "@/lib/ride-types";

const pickupIcon = L.divIcon({
  className: "leaflet-marker-custom",
  html: '<span class="custom-pin pickup-pin"></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const destinationIcon = L.divIcon({
  className: "leaflet-marker-custom",
  html: '<span class="custom-pin destination-pin"></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function MapUpdater({ pickup, destination, centerSignal }: { pickup: Coordinates; destination: Coordinates; centerSignal: number }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds([[pickup.lat, pickup.lng], [destination.lat, destination.lng]], { padding: [110, 110], maxZoom: 14 });
  }, [map, pickup.lat, pickup.lng, destination.lat, destination.lng, centerSignal]);
  return null;
}

export default function RideMap({
  pickup,
  destination,
  centerSignal,
  showRoute,
}: {
  pickup: Coordinates;
  destination: Coordinates;
  centerSignal: number;
  showRoute: boolean;
}) {
  const center: [number, number] = [(pickup.lat + destination.lat) / 2, (pickup.lng + destination.lng) / 2];
  return (
    <MapContainer center={center} zoom={13} scrollWheelZoom className="ride-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {showRoute && <Polyline positions={[[pickup.lat, pickup.lng], [destination.lat, destination.lng]]} pathOptions={{ color: "#111", weight: 4, opacity: 0.78, dashArray: "8 7" }} />}
      <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon} />
      <Marker position={[destination.lat, destination.lng]} icon={destinationIcon} />
      <MapUpdater pickup={pickup} destination={destination} centerSignal={centerSignal} />
    </MapContainer>
  );
}
