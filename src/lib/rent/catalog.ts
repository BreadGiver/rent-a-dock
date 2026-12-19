export const CATEGORIES = [
  { id: "dock", label: "Docks", blurb: "Slips, piers, and covered berths", photo: "/listings/dock-slip.jpg" },
  { id: "buoy", label: "Buoys", blurb: "Mooring balls and quiet coves", photo: "/listings/buoy.jpg" },
  { id: "jetski", label: "Jet Skis", blurb: "Personal watercraft by the day", photo: "/listings/jetski.jpg" },
  { id: "boat", label: "Small Boats", blurb: "Skiffs, consoles, and runabouts", photo: "/listings/skiff.jpg" },
  { id: "pontoon", label: "Pontoons", blurb: "Lake boats with room for the family", photo: "/listings/pontoon.jpg" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const AMENITIES = [
  "Shore power",
  "Water hookup",
  "Covered",
  "Parking",
  "Restroom",
  "Wi-Fi",
  "Boat lift",
  "Life jackets",
  "Fuel nearby",
  "Fish cleaning",
  "Trailer parking",
  "Overnight OK",
] as const;

export const PHOTOS = [
  "/listings/dock-slip.jpg",
  "/listings/sunset-slip.jpg",
  "/listings/marina.jpg",
  "/listings/pontoon.jpg",
  "/listings/jetski.jpg",
  "/listings/skiff.jpg",
  "/listings/buoy.jpg",
  "/listings/buoy-cove.jpg",
] as const;

export const PLACES = [
  { place: "Cane River", region: "Natchitoches, LA", lat: 31.755, lng: -93.086 },
  { place: "Toledo Bend", region: "Many, LA", lat: 31.45, lng: -93.7 },
  { place: "Grand Isle", region: "Grand Isle, LA", lat: 29.236, lng: -89.987 },
  { place: "Lake Pontchartrain", region: "Mandeville, LA", lat: 30.358, lng: -90.065 },
  { place: "Orange Beach", region: "Orange Beach, AL", lat: 30.27, lng: -87.58 },
  { place: "Lake Charles", region: "Lake Charles, LA", lat: 30.226, lng: -93.217 },
  { place: "Cross Lake", region: "Shreveport, LA", lat: 32.525, lng: -93.82 },
  { place: "Destin Harbor", region: "Destin, FL", lat: 30.393, lng: -86.496 },
] as const;

export type Listing = {
  id: number;
  hostId: string;
  title: string;
  category: string;
  description: string;
  place: string;
  region: string;
  address: string;
  lat: number;
  lng: number;
  depthFt: number;
  lengthFt: number;
  widthFt: number;
  amenities: string;
  rules: string;
  dailyCents: number;
  weeklyCents: number;
  monthlyCents: number;
  photo: string;
  active: boolean;
  sample: boolean;
  rating: number;
  reviewCount: number;
};

export type HarborSearch = {
  q: string;
  category: string;
  start: string;
  end: string;
  minDepth: number;
  minLength: number;
  minWidth: number;
};

export const emptySearch: HarborSearch = {
  q: "",
  category: "",
  start: "",
  end: "",
  minDepth: 0,
  minLength: 0,
  minWidth: 0,
};

export function categoryLabel(id: string) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export function parseSearch(raw: Record<string, unknown>): HarborSearch {
  const category = typeof raw.category === "string" ? raw.category : "";
  const num = (value: unknown) => {
    const n = typeof value === "number" ? value : Number(value ?? 0);
    return Number.isFinite(n) ? Math.max(0, Math.min(200, n)) : 0;
  };
  const day = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "");
  return {
    q: typeof raw.q === "string" ? raw.q.slice(0, 80) : "",
    category: CATEGORIES.some((c) => c.id === category) ? category : "",
    start: day(raw.start),
    end: day(raw.end),
    minDepth: num(raw.minDepth),
    minLength: num(raw.minLength),
    minWidth: num(raw.minWidth),
  };
}
