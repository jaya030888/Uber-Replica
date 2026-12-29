import type { Driver, VehicleType } from "@/lib/ride-types";

export const DEMO_RIDER = {
  id: "demo-rider-1",
  name: "Jordan Rivera",
  email: "rider@uber.demo",
  rating: 4.9,
};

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
    plate: "TN 09 AB 1234",
    vehicleType: "Comfort",
    online: true,
    location: { lat: 13.0712, lng: 80.2591 },
  },
  {
    id: "demo-driver-2",
    name: "Arjun Kumar",
    rating: 4.91,
    vehicle: "Hyundai Creta",
    vehicleColor: "Silver",
    plate: "TN 10 CD 5678",
    vehicleType: "Comfort",
    online: true,
    location: { lat: 13.0274, lng: 80.2461 },
  },
  {
    id: "demo-driver-3",
    name: "Nila Raman",
    rating: 4.96,
    vehicle: "Honda City",
    vehicleColor: "White",
    plate: "TN 07 EF 9012",
    vehicleType: "Premium",
    online: true,
    location: { lat: 13.0524, lng: 80.2848 },
  },
  {
    id: "demo-driver-4",
    name: "Dev Patel",
    rating: 4.87,
    vehicle: "Maruti Swift",
    vehicleColor: "Blue",
    plate: "TN 22 GH 3456",
    vehicleType: "Economy",
    online: false,
    location: { lat: 12.9981, lng: 80.1715 },
  },
  {
    id: "demo-driver-5",
    name: "Kavya Iyer",
    rating: 4.94,
    vehicle: "Tata Nexon EV",
    vehicleColor: "Grey",
    plate: "TN 11 JK 7890",
    vehicleType: "Premium",
    online: true,
    location: { lat: 13.0081, lng: 80.2555 },
  },
];

export const DEMO_VEHICLES: Record<VehicleType, { label: string; description: string }> = {
  Economy: { label: "UberX", description: "Affordable, everyday rides" },
  Comfort: { label: "Comfort", description: "Newer cars with extra legroom" },
  Premium: { label: "Uber Black", description: "Premium rides in luxury cars" },
};
