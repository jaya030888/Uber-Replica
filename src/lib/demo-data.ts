import type { Driver } from "@/lib/ride-types";

export const DEMO_LOCATIONS = [
  { label: "Chennai Central", lat: 13.0827, lng: 80.2755 },
  { label: "T. Nagar, Panagal Park", lat: 13.0418, lng: 80.2341 },
  { label: "Marina Beach", lat: 13.0500, lng: 80.2824 },
  { label: "Chennai International Airport", lat: 12.9941, lng: 80.1709 },
  { label: "Adyar, Gandhi Nagar", lat: 13.0067, lng: 80.2570 },
  { label: "Phoenix Marketcity", lat: 12.9915, lng: 80.2170 },
] as const;

export const DEMO_DRIVERS: Driver[] = [
  {
    id: "demo-driver-1",
    name: "Maya Chen",
    rating: 4.98,
    vehicle: "Subaru Crosstrek",
    vehicleColor: "Black",
    plate: "8ABC123",
    online: true,
    location: { lat: 13.0712, lng: 80.2591 },
  },
  {
    id: "demo-driver-2",
    name: "Arjun Kumar",
    rating: 4.91,
    vehicle: "Hyundai Creta",
    vehicleColor: "Silver",
    plate: "TN09AB2468",
    online: false,
    location: { lat: 13.0274, lng: 80.2461 },
  },
];

