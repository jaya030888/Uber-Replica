"use client";

import { MapContainer, Marker, Polyline, TileLayer, ZoomControl, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import type { Coordinates, Driver } from "@/lib/ride-types";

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

const driverCarIcon = L.divIcon({
  className: "leaflet-marker-custom",
  html: '<span class="custom-car-pin" title="Available driver"></span>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

const TILE_PROVIDERS = [
  {
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
] as const;

function MapUpdater({ pickup, destination, centerSignal }: { pickup: Coordinates; destination: Coordinates; centerSignal: number }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds([[pickup.lat, pickup.lng], [destination.lat, destination.lng]], { padding: [90, 90], maxZoom: 14 });
  }, [map, pickup.lat, pickup.lng, destination.lat, destination.lng, centerSignal]);
  return null;
}

export default function RideMap({
  pickup,
  destination,
  centerSignal,
  showRoute,
  drivers = [],
}: {
  pickup: Coordinates;
  destination: Coordinates;
  centerSignal: number;
  showRoute: boolean;
  drivers?: Driver[];
}) {
  const [providerIndex, setProviderIndex] = useState(0);
  const [tilesFailed, setTilesFailed] = useState(false);

  const center: [number, number] = [(pickup.lat + destination.lat) / 2, (pickup.lng + destination.lng) / 2];
  const provider = TILE_PROVIDERS[providerIndex];

  const routePositions = useMemo<[number, number][]>(
    () => [
      [pickup.lat, pickup.lng],
      [destination.lat, destination.lng],
    ],
    [pickup.lat, pickup.lng, destination.lat, destination.lng],
  );

  return (
    <div className={`map-wrapper ${tilesFailed ? "is-fallback" : ""}`}>
      <MapContainer center={center} zoom={13} zoomControl={false} scrollWheelZoom className="ride-map">
        <TileLayer
          key={provider.url}
          attribution={provider.attribution}
          url={provider.url}
          eventHandlers={{
            tileerror: () => {
              if (providerIndex < TILE_PROVIDERS.length - 1) {
                setProviderIndex((current) => current + 1);
              } else {
                setTilesFailed(true);
              }
            },
          }}
        />
        <ZoomControl position="bottomright" />
        {showRoute && (
          <Polyline
            positions={routePositions}
            pathOptions={{ color: "#000000", weight: 4, opacity: 0.9 }}
          />
        )}
        {drivers
          .filter((driver) => driver.online)
          .map((driver) => (
            <Marker
              key={driver.id}
              position={[driver.location.lat, driver.location.lng]}
              icon={driverCarIcon}
            />
          ))}
        <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon} />
        <Marker position={[destination.lat, destination.lng]} icon={destinationIcon} />
        <MapUpdater pickup={pickup} destination={destination} centerSignal={centerSignal} />
      </MapContainer>
    </div>
  );
}
