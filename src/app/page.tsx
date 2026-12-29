"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Driver,
  Ride,
  RideStatus,
  VehicleType,
} from "@/lib/ride-types";
import { DATA_MODE } from "@/config/data-mode";
import { DEMO_DRIVERS, DEMO_LOCATIONS, DEMO_RIDER, DEMO_VEHICLES } from "@/services/demo/data";
import { getDemoFare } from "@/services/demo/fare-service";
import { validateDemoAuth, type DemoAuthRole, type DemoAuthVariant } from "@/lib/services/auth-service";
import { getCurrentBrowserLocation } from "@/lib/services/location-service";
import {
  getDemoDriverAvailability,
  readDemoRides,
  saveDemoRides,
  setDemoDriverAvailabilityForId,
  subscribeToDemoAvailability,
  subscribeToDemoRideUpdates,
} from "@/services/demo/sync-service";
import { rideDataService } from "@/services/ride-data";

const RideMap = dynamic(() => import("@/components/RideMap"), {
  ssr: false,
  loading: () => <div className="map-loading">Loading map…</div>,
});

const RIDER_ID = DEMO_RIDER.id;
const DRIVER_ID = "demo-driver-1";

type ViewMode = "rider" | "driver" | "overview";
type RiderTab = "ride" | "activity";
type LocationChoice = { label: string; lat: number; lng: number };

const statusLabel: Record<RideStatus, string> = {
  REQUESTED: "Request sent",
  MATCHING: "Finding your driver",
  ACCEPTED: "Driver confirmed",
  ARRIVING: "Driver arriving",
  IN_PROGRESS: "On your way",
  COMPLETED: "Ride completed",
  CANCELLED: "Ride cancelled",
  REJECTED: "Request declined",
  EXPIRED: "Request expired",
};

const activeStatuses: RideStatus[] = [
  "REQUESTED",
  "MATCHING",
  "ACCEPTED",
  "ARRIVING",
  "IN_PROGRESS",
];

const lifecycle: RideStatus[] = [
  "REQUESTED",
  "MATCHING",
  "ACCEPTED",
  "ARRIVING",
  "IN_PROGRESS",
  "COMPLETED",
];

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function rideIsActive(ride: Ride) {
  return activeStatuses.includes(ride.status);
}

function Icon({
  name,
  size = 20,
}: {
  name: "pin" | "clock" | "arrow" | "car" | "person" | "history" | "close" | "check" | "menu";
  size?: number;
}) {
  const paths: Record<typeof name, React.ReactNode> = {
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    car: <><path d="m5 11 1.5-4h11l1.5 4" /><path d="M4 11h16v7H4z" /><path d="M7 18v2m10-2v2M7 14h.01M17 14h.01" /></>,
    person: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
    history: <><path d="M3 12a9 9 0 1 0 2.4-6.1L3 8" /><path d="M3 3v5h5m4-1v5l3 2" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function Stepper({ status }: { status: RideStatus }) {
  const current = lifecycle.indexOf(status);
  return (
    <div className="trip-steps" aria-label={`Ride status: ${statusLabel[status]}`}>
      {lifecycle.map((step, index) => (
        <div className={`trip-step ${index <= current ? "is-done" : ""} ${index === current ? "is-current" : ""}`} key={step}>
          <span className="step-dot">{index < current ? <Icon name="check" size={12} /> : null}</span>
          <span>{statusLabel[step]}</span>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const [mode, setMode] = useState<ViewMode>("rider");
  const [riderTab, setRiderTab] = useState<RiderTab>("ride");
  const [rides, setRides] = useState<Ride[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>(DEMO_DRIVERS);
  const [activeDriverId, setActiveDriverId] = useState(DRIVER_ID);
  const [pickup, setPickup] = useState<LocationChoice>(DEMO_LOCATIONS[0]);
  const [destination, setDestination] = useState<LocationChoice>(DEMO_LOCATIONS[1]);
  const [pickupTiming, setPickupTiming] = useState<"now" | "later">("now");
  const [scheduledPickupAt, setScheduledPickupAt] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>("Economy");
  const [quotes, setQuotes] = useState<Record<VehicleType, number> | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authRole, setAuthRole] = useState<DemoAuthRole>("rider");
  const [authVariant, setAuthVariant] = useState<DemoAuthVariant>("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [showCompletion, setShowCompletion] = useState(false);
  const [centerSignal, setCenterSignal] = useState(0);
  const ridesRef = useRef<Ride[]>([]);

  useEffect(() => {
    const hydrate = window.requestAnimationFrame(() => {
      const savedRides = readDemoRides();
      ridesRef.current = savedRides;
      setRides(savedRides);
      setDrivers(getDemoDriverAvailability());
      const savedDriverId = window.localStorage.getItem("motion-demo-active-driver-v1");
      if (savedDriverId && DEMO_DRIVERS.some((driver) => driver.id === savedDriverId)) {
        setActiveDriverId(savedDriverId);
      }
      const queryMode = new URLSearchParams(window.location.search).get("mode");
      if (queryMode === "driver" || queryMode === "overview" || queryMode === "rider") {
        setMode(queryMode);
      }
    });
    const unsubscribe = subscribeToDemoRideUpdates((nextRides) => {
      const previouslyActive = ridesRef.current.some((ride) => rideIsActive(ride) && ride.riderId === RIDER_ID);
      const activeAfterSync = nextRides.some((ride) => rideIsActive(ride) && ride.riderId === RIDER_ID);
      const completedThisTrip = ridesRef.current.some((ride) => rideIsActive(ride) && ride.riderId === RIDER_ID
        && nextRides.some((nextRide) => nextRide.id === ride.id && nextRide.status === "COMPLETED"));
      ridesRef.current = nextRides;
      setRides(nextRides);
      if (activeAfterSync) setShowCompletion(false);
      else if (previouslyActive && completedThisTrip) setShowCompletion(true);
    });
    const unsubscribeAvailability = subscribeToDemoAvailability(setDrivers);
    const syncAvailability = (event: StorageEvent) => {
      if (event.key === "motion-demo-active-driver-v1" && event.newValue
        && DEMO_DRIVERS.some((driver) => driver.id === event.newValue)) {
        setActiveDriverId(event.newValue);
      }
    };
    window.addEventListener("storage", syncAvailability);
    return () => {
      window.cancelAnimationFrame(hydrate);
      unsubscribe();
      unsubscribeAvailability();
      window.removeEventListener("storage", syncAvailability);
    };
  }, []);

  const updateRides = useCallback((update: (current: Ride[]) => Ride[]) => {
    setRides((current) => {
      const next = update(current);
      ridesRef.current = next;
      saveDemoRides(next);
      return next;
    });
  }, []);

  const activeRide = rides.find((ride) => rideIsActive(ride) && ride.riderId === RIDER_ID);
  const selectedDriverRide = rides.find((ride) => rideIsActive(ride) && ride.driverId === activeDriverId);
  const selectedIncomingRide = rides.find(
    (ride) => ["REQUESTED", "MATCHING"].includes(ride.status) && ride.matchedDriverId === activeDriverId,
  );
  const firstIncomingRide = rides.find((ride) => ["REQUESTED", "MATCHING"].includes(ride.status));
  const driverViewId = selectedDriverRide?.driverId
    ?? selectedIncomingRide?.matchedDriverId
    ?? firstIncomingRide?.matchedDriverId
    ?? activeDriverId;
  const driverRide = rides.find((ride) => rideIsActive(ride) && ride.driverId === driverViewId);
  const incomingRide = rides.find(
    (ride) => ["REQUESTED", "MATCHING"].includes(ride.status) && ride.matchedDriverId === driverViewId,
  );
  const activeDriver = drivers.find((driver) => driver.id === driverViewId) ?? DEMO_DRIVERS[0];
  const online = activeDriver.online;
  const recentRides = rides
    .filter((ride) => !rideIsActive(ride))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const driverHistory = recentRides.filter((ride) => ride.driverId === driverViewId && ride.status === "COMPLETED");
  const driverEarnings = 1840 + driverHistory.reduce((sum, ride) => sum + (ride.finalFare ?? ride.estimatedFare), 0);
  const driverTripCount = 6 + driverHistory.length;
  const latestCompletedRide = recentRides.find((ride) => ride.status === "COMPLETED" && ride.riderId === RIDER_ID);
  const riderMatchedRide = activeRide ?? latestCompletedRide;
  const riderMatchedDriver = riderMatchedRide
    ? drivers.find((driver) => driver.id === (riderMatchedRide.driverId ?? riderMatchedRide.matchedDriverId)) ?? DEMO_DRIVERS[0]
    : DEMO_DRIVERS[0];

  const farePreview = useMemo(
    () => getDemoFare(pickup, destination, selectedVehicle),
    [pickup, destination, selectedVehicle],
  );

  const estimateFares = async () => {
    setError("");
    setMessage("");
    setIsEstimating(true);
    try {
      setQuotes(await rideDataService.estimateFares(pickup, destination));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not estimate fare.");
    } finally {
      setIsEstimating(false);
    }
  };

  const startRide = async () => {
    setError("");
    setMessage("");
    if (pickupTiming === "later"
      && (!scheduledPickupAt || new Date(scheduledPickupAt).getTime() < Date.now() + 60_000)) {
      setError("Choose a pickup time at least one minute in the future.");
      return;
    }
    setIsBusy(true);
    try {
      const availableDrivers = await rideDataService.getAvailableDrivers(pickup);
      if (availableDrivers.length === 0) throw new Error("No drivers are available nearby. Try again when a driver is online.");
      const ride = await rideDataService.createRide({
        riderId: RIDER_ID,
        pickup: { address: pickup.label, lat: pickup.lat, lng: pickup.lng },
        destination: { address: destination.label, lat: destination.lat, lng: destination.lng },
        vehicleType: selectedVehicle,
        scheduledPickupAt: pickupTiming === "later" ? new Date(scheduledPickupAt).toISOString() : null,
      });
      setShowCompletion(false);
      updateRides((current) => [ride, ...current.filter((item) => item.id !== ride.id)]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Ride request failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const changeStatus = async (ride: Ride, status: RideStatus, driverId?: string) => {
    setError("");
    setMessage("");
    setIsBusy(true);
    try {
      const updatedRide = await rideDataService.updateRideStatus(ride.id, status, driverId);
      updateRides((current) => current.map((item) => item.id === ride.id ? updatedRide : item));
      if (status === "COMPLETED") {
        setShowCompletion(true);
        setMessage("Trip complete. Thanks for riding with Motion.");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Ride status could not be updated.");
    } finally {
      setIsBusy(false);
    }
  };

  const toggleOnline = async () => {
    const next = !online;
    setDrivers((current) => current.map((driver) => driver.id === driverViewId ? { ...driver, online: next } : driver));
    if (DATA_MODE === "demo") setDemoDriverAvailabilityForId(driverViewId, next);
    setError("");
    try {
      await rideDataService.setDriverOnline(driverViewId, activeDriver.location, next);
    } catch (requestError) {
      setDrivers((current) => current.map((driver) => driver.id === driverViewId ? { ...driver, online } : driver));
      setError(requestError instanceof Error ? requestError.message : "Could not update availability.");
    }
  };

  const switchDriver = (driverId: string) => {
    setActiveDriverId(driverId);
    window.localStorage.setItem("motion-demo-active-driver-v1", driverId);
  };

  const localPickupTimeMinimum = (offsetMinutes = 1) => {
    const min = new Date(Date.now() + offsetMinutes * 60_000);
    min.setMinutes(min.getMinutes() - min.getTimezoneOffset());
    return min.toISOString().slice(0, 16);
  };

  const setLocation = (field: "pickup" | "destination", value: string) => {
    const choice = DEMO_LOCATIONS.find((location) => location.label === value);
    if (!choice) return;
    if (field === "pickup") setPickup(choice);
    else setDestination(choice);
    setQuotes(null);
  };

  const useCurrentLocation = () => {
    setMessage("");
    getCurrentBrowserLocation()
      .then((location) => {
        setPickup({ label: "Current location", ...location });
        setQuotes(null);
        setMessage("Using your current location. You can still choose a pickup manually.");
      })
      .catch((locationError: unknown) => {
        setMessage(`${locationError instanceof Error ? locationError.message : "Could not detect your location."} Choose a pickup from the list instead.`);
      });
  };

  const continueDemoSignIn = () => {
    setAuthError("");
    const validationError = validateDemoAuth({
      email: authEmail,
      password: authPassword,
      name: authName,
      role: authRole,
      variant: authVariant,
    });
    if (validationError) {
      setAuthError(validationError);
      return;
    }
    setAuthOpen(false);
    switchMode(authRole);
    setMessage(`Demo ${authRole} session started. Authentication is local to this prototype.`);
  };

  const switchMode = (nextMode: ViewMode) => {
    setMode(nextMode);
    setRiderTab("ride");
    setError("");
    setMessage("");
    window.history.replaceState(null, "", nextMode === "rider" ? "/" : `/?mode=${nextMode}`);
  };

  const openOtherTab = (nextMode: "rider" | "driver") => {
    window.open(`/?mode=${nextMode}`, "_blank", "noopener,noreferrer");
  };

  const currentRide = mode === "driver" ? (driverRide ?? incomingRide) : activeRide ?? (showCompletion ? latestCompletedRide : undefined);
  const tripPoints = currentRide
    ? [{ lat: currentRide.pickup.lat, lng: currentRide.pickup.lng }, { lat: currentRide.destination.lat, lng: currentRide.destination.lng }]
    : [{ lat: pickup.lat, lng: pickup.lng }, { lat: destination.lat, lng: destination.lng }];

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => switchMode("rider")} aria-label="Motion home">
          <span className="brand-mark">m</span>
          <span>motion</span>
        </button>
        <div className="topbar-center">
          <nav className="header-nav" aria-label="Main navigation">
            <button className={mode === "rider" ? "active" : ""} onClick={() => switchMode("rider")}>Ride</button>
            <button className={mode === "driver" ? "active" : ""} onClick={() => switchMode("driver")}>Drive</button>
            <button className={riderTab === "activity" ? "active" : ""} onClick={() => { switchMode("rider"); setRiderTab("activity"); }}>Activity</button>
          </nav>
          <span className="demo-indicator"><span /> {DATA_MODE === "demo" ? "DEMO DATA" : "API DATA"}</span>
        </div>
        <div className="topbar-actions">
          <button className="open-tab-button" onClick={() => openOtherTab(mode === "driver" ? "rider" : "driver")}>
            Open {mode === "driver" ? "rider" : "driver"} tab <Icon name="arrow" size={16} />
          </button>
          <button className="profile-button" onClick={() => { setAuthRole(mode === "driver" ? "driver" : "rider"); setAuthVariant("login"); setAuthError(""); setAuthOpen(true); }}>
            <span className="avatar">{mode === "driver" ? activeDriver.name.split(" ").map((part) => part[0]).join("") : "JR"}</span>
            <span className="profile-name">{mode === "driver" ? activeDriver.name : DEMO_RIDER.name}</span>
            <span className="profile-chevron">⌄</span>
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="side-panel">
          <nav className="mode-switcher" aria-label="Choose demo experience">
            <button className={mode === "rider" ? "selected" : ""} onClick={() => switchMode("rider")}><Icon name="person" size={17} /> Rider</button>
            <button className={mode === "driver" ? "selected" : ""} onClick={() => switchMode("driver")}><Icon name="car" size={17} /> Driver</button>
            <button className={mode === "overview" ? "selected" : ""} onClick={() => switchMode("overview")}><Icon name="history" size={17} /> Overview</button>
          </nav>

          {mode === "rider" && (
            <section className="panel-content">
              <div className="panel-eyebrow">RIDER · CHENNAI</div>
              <h1>{riderTab === "activity" ? "Your rides" : activeRide ? "Your ride" : showCompletion ? "Trip complete" : "Request a ride"}</h1>
              <p className="panel-subtitle">{riderTab === "activity" ? "Your recent trips, all in one place." : activeRide ? "Your driver and trip details, in real time." : showCompletion ? "Thanks for riding with Motion. Your receipt is ready." : "Everyday rides, on your schedule."}</p>
              <div className="rider-tabs">
                <button className={riderTab === "ride" ? "active" : ""} disabled={Boolean(activeRide)} onClick={() => setRiderTab("ride")}>{activeRide ? "Current ride" : "Book a ride"}</button>
                <button className={riderTab === "activity" ? "active" : ""} onClick={() => setRiderTab("activity")}>Activity <span>{recentRides.length || ""}</span></button>
              </div>

              {riderTab === "activity" ? (
                <div className="history-list">
                  {recentRides.length === 0 ? <div className="empty-state"><Icon name="history" size={25} /><strong>No rides yet</strong><span>Your completed trips will show up here.</span></div> : recentRides.map((ride) => (
                    <div className="history-item" key={ride.id}>
                      <span className="history-icon"><Icon name="car" size={19} /></span>
                      <div className="history-copy"><strong>{ride.destination.address}</strong><span>{ride.pickup.address} · {new Date(ride.updatedAt).toLocaleDateString()}</span></div>
                      <strong className="history-fare">{formatMoney(ride.finalFare ?? ride.estimatedFare)}</strong>
                    </div>
                  ))}
                  <button className="text-button" onClick={() => setRiderTab("ride")}>Book another ride <Icon name="arrow" size={15} /></button>
                </div>
              ) : activeRide ? (
                <div className="ride-state-card">
                  <div className="state-heading">
                    <span className={`status-pill ${activeRide.status.toLowerCase()}`}><span />{statusLabel[activeRide.status]}</span>
                    <span className="estimated-time"><Icon name="clock" size={15} /> {activeRide.etaMinutes} min</span>
                  </div>
                  <Stepper status={activeRide.status} />
                  {activeRide.driverId && (
                    <div className="matched-driver">
                      <div className="driver-avatar">{riderMatchedDriver.name.split(" ").map((part) => part[0]).join("")}</div>
                      <div className="matched-driver-copy"><strong>{riderMatchedDriver.name} <span className="rating">★ {riderMatchedDriver.rating}</span></strong><span>{riderMatchedDriver.vehicleColor} {riderMatchedDriver.vehicle} · {riderMatchedDriver.plate}</span></div>
                      <button className="icon-button" aria-label="Message driver" onClick={() => setMessage("Driver messaging is simulated in this demo.")}>···</button>
                    </div>
                  )}
                  {message && <p className="inline-note">{message}</p>}
                  <div className="route-summary">
                    <div className="route-line"><span className="route-dot pickup-dot" /><div><small>Pickup</small><strong>{activeRide.pickup.address}</strong></div></div>
                    <div className="route-line"><span className="route-dot destination-dot" /><div><small>Destination</small><strong>{activeRide.destination.address}</strong></div></div>
                  </div>
                  <div className="fare-summary"><span>{activeRide.scheduledPickupAt ? `Scheduled · ${new Date(activeRide.scheduledPickupAt).toLocaleString()}` : `${activeRide.vehicleType} · ${activeRide.distanceKm.toFixed(1)} km`}</span><strong>{formatMoney(activeRide.estimatedFare)}</strong></div>
                  {["REQUESTED", "MATCHING", "ACCEPTED"].includes(activeRide.status) && <button className="cancel-button" disabled={isBusy} onClick={() => changeStatus(activeRide, "CANCELLED")}>Cancel ride</button>}
                </div>
              ) : showCompletion && latestCompletedRide ? (
                <div className="completion-card">
                  <div className="completion-check"><Icon name="check" size={23} /></div>
                  <div className="completion-title">You’ve arrived</div>
                  <p>Your ride with {riderMatchedDriver.name} is complete.</p>
                  <div className="completion-route">
                    <span>{latestCompletedRide.pickup.address}</span>
                    <span>{latestCompletedRide.destination.address}</span>
                  </div>
                  <div className="completion-total"><span>Total fare</span><strong>{formatMoney(latestCompletedRide.finalFare ?? latestCompletedRide.estimatedFare)}</strong></div>
                  <button className="primary-button" onClick={() => setShowCompletion(false)}>Book another ride <Icon name="arrow" size={18} /></button>
                  <button className="secondary-button" onClick={() => { setShowCompletion(false); setRiderTab("activity"); }}>View ride history</button>
                </div>
              ) : (
                <>
                  <div className="booking-form">
                    <div className="location-inputs">
                      <div className="input-row">
                        <span className="route-dot pickup-dot" />
                        <label htmlFor="pickup">Pickup</label>
                        <select id="pickup" value={pickup.label} onChange={(event) => setLocation("pickup", event.target.value)}>
                          {pickup.label === "Current location" && <option value="Current location">Current location</option>}
                          {DEMO_LOCATIONS.map((location) => <option key={location.label}>{location.label}</option>)}
                        </select>
                        <button className="locate-button" title="Use current location" onClick={useCurrentLocation}><Icon name="pin" size={17} /></button>
                      </div>
                      <div className="input-connector" />
                      <div className="input-row">
                        <span className="route-dot destination-dot" />
                        <label htmlFor="destination">Drop-off</label>
                        <select id="destination" value={destination.label} onChange={(event) => setLocation("destination", event.target.value)}>
                          {DEMO_LOCATIONS.filter((location) => location.label !== pickup.label).map((location) => <option key={location.label}>{location.label}</option>)}
                        </select>
                        <span className="input-spacer" />
                      </div>
                    </div>
                    <button className="location-hint" onClick={() => {
                      const nextDestination = DEMO_LOCATIONS.find((location) => location.label !== pickup.label && location.label !== destination.label)
                        ?? DEMO_LOCATIONS.find((location) => location.label !== pickup.label);
                      if (nextDestination) setDestination(nextDestination);
                      setQuotes(null);
                      setMessage("");
                    }}>
                      <span className="suggestion-spark">✦</span> Popular places <span>Chennai, India</span>
                    </button>
                    <div className="pickup-timing">
                      <span className="pickup-timing-label">Pickup time</span>
                      <div className="pickup-timing-options">
                        <button className={pickupTiming === "now" ? "selected" : ""} onClick={() => setPickupTiming("now")}><Icon name="clock" size={14} /> Now</button>
                        <button className={pickupTiming === "later" ? "selected" : ""} onClick={() => { setPickupTiming("later"); if (!scheduledPickupAt) setScheduledPickupAt(localPickupTimeMinimum(60)); }}><Icon name="history" size={14} /> Schedule</button>
                      </div>
                      {pickupTiming === "later" && <input aria-label="Scheduled pickup time" type="datetime-local" min={localPickupTimeMinimum()} value={scheduledPickupAt} onChange={(event) => setScheduledPickupAt(event.target.value)} />}
                    </div>
                    {message && mode === "rider" && <p className="inline-note">{message}</p>}
                    {!quotes ? (
                      <button className="primary-button" onClick={estimateFares} disabled={isEstimating || pickup.label === destination.label}>
                        {isEstimating ? "Calculating…" : "See prices"} <Icon name="arrow" size={18} />
                      </button>
                    ) : (
                      <>
                        <div className="ride-options">
                          {(["Economy", "Comfort", "Premium"] as VehicleType[]).map((vehicle, index) => (
                            <button key={vehicle} className={`vehicle-option ${selectedVehicle === vehicle ? "chosen" : ""}`} onClick={() => setSelectedVehicle(vehicle)}>
                              <span className={`vehicle-illustration vehicle-${index}`}><Icon name="car" size={27} /></span>
                              <span className="vehicle-copy"><strong>{DEMO_VEHICLES[vehicle].label}</strong><small>{DEMO_VEHICLES[vehicle].description}</small></span>
                              <span className="vehicle-estimate"><strong>{formatMoney(quotes[vehicle])}</strong><small><Icon name="clock" size={13} /> {farePreview.minutes} min</small></span>
                            </button>
                          ))}
                        </div>
                        <button className="primary-button" onClick={startRide} disabled={isBusy}>{isBusy ? "Requesting…" : `Request ${selectedVehicle}`} <Icon name="arrow" size={18} /></button>
                        <button className="secondary-button" onClick={() => setQuotes(null)}>Edit trip</button>
                      </>
                    )}
                  </div>
                  <div className="panel-footnote"><span>✦</span> Prices are estimates and may change with traffic.</div>
                </>
              )}
            </section>
          )}

          {mode === "driver" && (
            <section className="panel-content driver-panel">
              <div className="panel-eyebrow">DRIVER · DEMO ACCOUNT</div>
              <div className="driver-profile-card">
                <label className="driver-picker-label">Demo driver profile
                  <select className="driver-picker" value={driverViewId} onChange={(event) => switchDriver(event.target.value)}>
                    {drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.name} · {driver.online ? "Online" : "Offline"}</option>)}
                  </select>
                </label>
                <div className="driver-profile-top"><div className="driver-avatar large">{activeDriver.name.split(" ").map((part) => part[0]).join("")}</div><div><h1>{activeDriver.name}</h1><p>★ {activeDriver.rating} <span>·</span> Demo driver</p></div></div>
                <div className="vehicle-profile"><Icon name="car" size={20} /><div><strong>{activeDriver.vehicle}</strong><span>{activeDriver.vehicleColor} · {activeDriver.plate}</span></div><span className="vehicle-class">{activeDriver.vehicleType.toUpperCase()}</span></div>
              </div>
              <button className={`availability-toggle ${online ? "is-online" : ""}`} onClick={toggleOnline}>
                <span className="toggle-knob" />
                <span><strong>{online ? "You’re online" : "You’re offline"}</strong><small>{online ? "Ready to receive trip requests" : "Go online to see new requests"}</small></span>
                <span className="availability-dot" />
              </button>
              <div className="driver-stats"><div><span>Today’s earnings</span><strong>{formatMoney(driverEarnings)}</strong></div><div><span>Completed trips</span><strong>{driverTripCount}</strong></div><div><span>Online time</span><strong>4h 12m</strong></div></div>
              <div className="section-heading"><h2>{driverRide ? "Current trip" : "Trip requests"}</h2><span>{driverRide ? "1 ACTIVE" : incomingRide && online ? "1 NEW" : "TODAY"}</span></div>
              {!online ? <div className="empty-state compact"><Icon name="car" size={25} /><strong>You’re offline</strong><span>Go online to receive demo requests.</span></div> : driverRide ? (
                <div className="request-card">
                  <div className="request-label"><span className="status-pill"><span />{statusLabel[driverRide.status]}</span><span>{driverRide.vehicleType}</span></div>
                  <div className="request-price"><strong>{formatMoney(driverRide.estimatedFare)}</strong><span>{driverRide.distanceKm.toFixed(1)} km · {driverRide.etaMinutes} min</span></div>
                  <div className="route-summary">
                    <div className="route-line"><span className="route-dot pickup-dot" /><div><small>Pick up</small><strong>{driverRide.pickup.address}</strong></div></div>
                    <div className="route-line"><span className="route-dot destination-dot" /><div><small>Drop off</small><strong>{driverRide.destination.address}</strong></div></div>
                  </div>
                  {driverRide.status === "ACCEPTED" && <button className="primary-button" disabled={isBusy} onClick={() => changeStatus(driverRide, "ARRIVING", driverViewId)}>I’m on my way <Icon name="arrow" size={18} /></button>}
                  {driverRide.status === "ARRIVING" && <button className="primary-button" disabled={isBusy} onClick={() => changeStatus(driverRide, "IN_PROGRESS", driverViewId)}>Start trip <Icon name="arrow" size={18} /></button>}
                  {driverRide.status === "IN_PROGRESS" && <button className="primary-button" disabled={isBusy} onClick={() => changeStatus(driverRide, "COMPLETED", driverViewId)}>Complete trip <Icon name="check" size={18} /></button>}
                </div>
              ) : incomingRide && online ? (
                <div className="request-card incoming">
                  <div className="request-label"><span className="new-request-dot" /> NEW REQUEST <span>Just now</span></div>
                  <div className="request-price"><strong>{formatMoney(incomingRide.estimatedFare)}</strong><span>{incomingRide.distanceKm.toFixed(1)} km · {incomingRide.etaMinutes} min</span></div>
                  <div className="route-summary">
                    <div className="route-line"><span className="route-dot pickup-dot" /><div><small>Pick up</small><strong>{incomingRide.pickup.address}</strong></div></div>
                    <div className="route-line"><span className="route-dot destination-dot" /><div><small>Drop off</small><strong>{incomingRide.destination.address}</strong></div></div>
                  </div>
                  <div className="request-actions">
                    <button className="reject-button" disabled={isBusy} onClick={() => changeStatus(incomingRide, "REJECTED", driverViewId)}>Decline</button>
                    <button className="primary-button" disabled={isBusy} onClick={() => changeStatus(incomingRide, "ACCEPTED", driverViewId)}>Accept trip <Icon name="arrow" size={18} /></button>
                  </div>
                </div>
              ) : <div className="empty-state compact"><Icon name="clock" size={25} /><strong>Waiting for a request</strong><span>Keep this tab open while the rider books.</span><button className="text-button" onClick={() => openOtherTab("rider")}>Open rider experience <Icon name="arrow" size={15} /></button></div>}
              <div className="panel-footnote"><span>●</span> Driver status syncs across tabs in this browser.</div>
              <div className="section-heading driver-history-heading"><h2>Recent trips</h2><span>{driverHistory.length} COMPLETED</span></div>
              {driverHistory.length === 0 ? <p className="driver-history-empty">Completed trips will appear here.</p> : driverHistory.slice(0, 3).map((ride) => (
                <div className="driver-history-item" key={ride.id}>
                  <div><strong>{ride.destination.address}</strong><span>{new Date(ride.updatedAt).toLocaleDateString()} · {ride.distanceKm.toFixed(1)} km</span></div>
                  <strong>{formatMoney(ride.finalFare ?? ride.estimatedFare)}</strong>
                </div>
              ))}
            </section>
          )}

          {mode === "overview" && (
            <section className="panel-content overview-panel">
              <div className="panel-eyebrow">MOTION · HACKATHON DEMO</div>
              <h1>One trip. Two sides.</h1>
              <p className="panel-subtitle">A working ride lifecycle, shared between rider and driver.</p>
              <div className="overview-live"><span className="demo-indicator"><span /> LOCAL DEMO SYNC</span><p>Rider and driver tabs communicate through browser storage and polling. This is a demo transport—not production realtime.</p></div>
              <div className="section-heading"><h2>Ride lifecycle</h2><span>{activeRide ? "IN PROGRESS" : "READY"}</span></div>
              <div className="overview-lifecycle">{lifecycle.map((status, index) => <div className={`overview-step ${activeRide && lifecycle.indexOf(activeRide.status) >= index ? "done" : ""}`} key={status}><span>{String(index + 1).padStart(2, "0")}</span><strong>{statusLabel[status]}</strong></div>)}</div>
              <div className="overview-metrics"><div><span>Active rides</span><strong>{rides.filter(rideIsActive).length}</strong></div><div><span>Trip history</span><strong>{recentRides.length}</strong></div><div><span>Demo driver</span><strong>{online ? "Online" : "Offline"}</strong></div></div>
              <div className="overview-actions"><button className="primary-button" onClick={() => switchMode("rider")}>Open rider app <Icon name="arrow" size={18} /></button><button className="secondary-button" onClick={() => switchMode("driver")}>Open driver app</button></div>
              <div className="panel-footnote">Sample account · Maya Chen · Subaru Crosstrek</div>
            </section>
          )}

          {error && <div className="error-banner" role="alert"><Icon name="close" size={17} />{error}<button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
          {message && mode !== "rider" && <div className="success-banner" role="status">{message}</div>}
        </aside>
        <section className="map-section" aria-label="Map and trip route">
          <RideMap pickup={tripPoints[0]} destination={tripPoints[1]} centerSignal={centerSignal} showRoute={Boolean(currentRide || quotes || driverRide || incomingRide)} />
          <div className="map-location-label"><span className="map-location-dot" /><div><strong>Chennai, India</strong><span>OpenStreetMap · Demo locations</span></div></div>
          <div className="map-top-right"><button onClick={() => setCenterSignal((signal) => signal + 1)}><Icon name="pin" size={16} /> Center map</button></div>
          <div className="map-bottom-note"><span className="map-legend-line" /> Route preview <span className="map-note-divider" /> <Icon name="clock" size={14} /> {farePreview.minutes} min <span className="map-note-divider" /> {farePreview.distanceKm.toFixed(1)} km</div>
          {showCompletion && <div className="map-complete-badge"><span>✓</span> Trip complete</div>}
        </section>
      </div>

      {authOpen && (
        <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setAuthOpen(false); }}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close"><Icon name="close" size={19} /></button>
            <div className="panel-eyebrow">WELCOME TO MOTION</div>
            <h2 id="auth-title">{authVariant === "signup" ? "Create your account." : authName ? `Welcome, ${authName.split(" ")[0]}` : "Your city, in motion."}</h2>
            <p>{authVariant === "signup" ? "Create an account to get moving." : "Sign in to book a ride or pick up where you left off."}</p>
            <div className="auth-role-switch"><button className={authRole === "rider" ? "selected" : ""} onClick={() => setAuthRole("rider")}>Rider</button><button className={authRole === "driver" ? "selected" : ""} onClick={() => setAuthRole("driver")}>Driver</button></div>
            {authVariant === "signup" && <label className="auth-field">Name<input value={authName} onChange={(event) => setAuthName(event.target.value)} placeholder={authRole === "rider" ? "Jordan Rivera" : "Maya Chen"} /></label>}
            <label className="auth-field">Email address<input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="you@example.com" /></label>
            <label className="auth-field">Password<input type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="At least 8 characters" /></label>
            {authError && <p className="auth-error" role="alert">{authError}</p>}
            <button className="primary-button" onClick={continueDemoSignIn}>{authVariant === "signup" ? "Create account" : "Sign in"} <Icon name="arrow" size={18} /></button>
            <button className="auth-mode-link" onClick={() => { setAuthVariant(authVariant === "login" ? "signup" : "login"); setAuthError(""); }}>{authVariant === "signup" ? "Already have an account? Sign in" : "New to Motion? Create an account"}</button>
            <div className="auth-demo"><span>QUICK ACCESS</span><button onClick={() => { setAuthRole("rider"); setAuthOpen(false); switchMode("rider"); }}>Demo Rider <Icon name="arrow" size={14} /></button><button onClick={() => { setAuthRole("driver"); setAuthOpen(false); switchMode("driver"); }}>Demo Driver <Icon name="arrow" size={14} /></button></div>
            <small className="auth-footnote">Demo sign-in is local to this prototype. Add Supabase credentials to enable managed authentication.</small>
          </section>
        </div>
      )}
    </main>
  );
}
