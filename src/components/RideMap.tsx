"use client";

import { MapContainer, Marker, Polyline, ZoomControl, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect, useMemo } from "react";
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

const CHENNAI_LABELS: { name: string; lat: number; lng: number; kind?: "water" | "area" }[] = [
  { name: "Anna Nagar", lat: 13.085, lng: 80.2101, kind: "area" },
  { name: "Chennai Central", lat: 13.0865, lng: 80.2755, kind: "area" },
  { name: "Egmore", lat: 13.0732, lng: 80.2609, kind: "area" },
  { name: "Nungambakkam", lat: 13.0569, lng: 80.2425, kind: "area" },
  { name: "T. Nagar", lat: 13.0418, lng: 80.2341, kind: "area" },
  { name: "Mylapore", lat: 13.0339, lng: 80.2676, kind: "area" },
  { name: "Marina Beach", lat: 13.05, lng: 80.2824, kind: "area" },
  { name: "Guindy", lat: 13.0067, lng: 80.2206, kind: "area" },
  { name: "Adyar", lat: 13.0067, lng: 80.257, kind: "area" },
  { name: "Velachery", lat: 12.9815, lng: 80.218, kind: "area" },
  { name: "Airport", lat: 12.9941, lng: 80.1709, kind: "area" },
  { name: "Bay of Bengal", lat: 13.045, lng: 80.305, kind: "water" },
];

function tileLng(x: number, z: number) {
  return (x / Math.pow(2, z)) * 360 - 180;
}

function DemoStreetLayer() {
  const map = useMap();

  useEffect(() => {
    const StreetGrid = L.GridLayer.extend({
      createTile(coords: L.Coords) {
        const tile = document.createElement("canvas");
        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;
        const ctx = tile.getContext("2d");
        if (!ctx) return tile;

        // Clean Uber light map base
        ctx.fillStyle = "#f2f1ed";
        ctx.fillRect(0, 0, size.x, size.y);

        const seed = Math.abs((coords.x * 73856093) ^ (coords.y * 19349663) ^ (coords.z * 83492791));

        // Subtle city blocks
        ctx.fillStyle = "#e8e6e0";
        for (let bx = 14; bx < size.x - 16; bx += 48) {
          for (let by = 14; by < size.y - 16; by += 48) {
            if (((bx + by + seed) % 3) !== 0) {
              ctx.fillRect(bx, by, 26, 26);
            }
          }
        }

        // Parks / green spaces
        if (seed % 4 === 0) {
          ctx.fillStyle = "#dce9d5";
          ctx.fillRect(58, 58, 76, 62);
        }

        // Bay of Bengal coastline on the east (~80.285 lng)
        const westLng = tileLng(coords.x, coords.z);
        const eastLng = tileLng(coords.x + 1, coords.z);
        const coastLng = 80.285;
        if (eastLng > coastLng) {
          const coastX = Math.max(0, ((coastLng - westLng) / (eastLng - westLng)) * size.x);
          ctx.fillStyle = "#cfe0f5";
          ctx.fillRect(coastX, 0, size.x - coastX, size.y);
          ctx.fillStyle = "#ebe3cc";
          ctx.fillRect(Math.max(0, coastX - 7), 0, 7, size.y);
        }

        // Local neighborhood streets
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        for (let offset = 8; offset < size.x; offset += 48) {
          ctx.beginPath();
          ctx.moveTo(offset, 0);
          ctx.lineTo(offset, size.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, offset);
          ctx.lineTo(size.x, offset);
          ctx.stroke();
        }

        // Major arterial roads
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 104);
        ctx.lineTo(size.x, 104);
        ctx.moveTo(152, 0);
        ctx.lineTo(152, size.y);
        ctx.stroke();

        // Highway / main corridor highlight
        if (seed % 2 === 0) {
          ctx.strokeStyle = "#f9e4a4";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, size.y);
          ctx.lineTo(size.x, 0);
          ctx.stroke();
        }

        return tile;
      },
    });

    const layer = new (StreetGrid as unknown as { new (opts?: L.GridLayerOptions): L.GridLayer })({ zIndex: 1 });
    layer.addTo(map);
    return () => {
      map.removeLayer(layer);
    };
  }, [map]);

  return null;
}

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
  const center: [number, number] = [(pickup.lat + destination.lat) / 2, (pickup.lng + destination.lng) / 2];

  const routePositions = useMemo<[number, number][]>(
    () => [
      [pickup.lat, pickup.lng],
      [destination.lat, destination.lng],
    ],
    [pickup.lat, pickup.lng, destination.lat, destination.lng],
  );

  const labelIcons = useMemo(
    () =>
      CHENNAI_LABELS.map((item) => ({
        ...item,
        icon: L.divIcon({
          className: "leaflet-marker-custom",
          html: `<span class="map-area-label ${item.kind === "water" ? "is-water" : ""}">${item.name}</span>`,
          iconSize: [120, 20],
          iconAnchor: [60, 10],
        }),
      })),
    [],
  );

  return (
    <div className="map-wrapper">
      <MapContainer center={center} zoom={13} zoomControl={false} scrollWheelZoom attributionControl={false} className="ride-map">
        <DemoStreetLayer />
        <ZoomControl position="bottomright" />
        {labelIcons.map((item) => (
          <Marker
            key={item.name}
            position={[item.lat, item.lng]}
            icon={item.icon}
            interactive={false}
          />
        ))}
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
