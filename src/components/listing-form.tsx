import { useState } from "react";
import { AMENITIES, CATEGORIES, PHOTOS, PLACES } from "@/lib/rent/catalog";
import { Disclaimer } from "@/components/disclaimer";

export type ListingDraft = {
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
  dailyDollars: number;
  weeklyDollars: number;
  monthlyDollars: number;
  photo: string;
  active: boolean;
};

export const blankDraft: ListingDraft = {
  title: "",
  category: "dock",
  description: "",
  place: PLACES[0].place,
  region: PLACES[0].region,
  address: "",
  lat: PLACES[0].lat,
  lng: PLACES[0].lng,
  depthFt: 6,
  lengthFt: 24,
  widthFt: 10,
  amenities: "",
  rules: "",
  dailyDollars: 75,
  weeklyDollars: 400,
  monthlyDollars: 1400,
  photo: PHOTOS[0],
  active: true,
};

export function ListingForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial: ListingDraft;
  submitLabel: string;
  onSubmit: (draft: ListingDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const picked = new Set(draft.amenities.split(" · ").filter(Boolean));
  const dock = draft.category === "dock";

  function patch(partial: Partial<ListingDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await onSubmit(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the listing.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6">
      <section className="card p-4 sm:p-6">
        <p className="eyebrow">Listing</p>
        <label className="mt-4 block text-sm font-semibold">
          Title
          <input className="field mt-1" value={draft.title} onChange={(e) => patch({ title: e.target.value })} required minLength={4} />
        </label>
        <p className="mt-4 text-sm font-semibold">Category</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => patch({ category: cat.id })}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${draft.category === cat.id ? "bg-navy text-foam" : "border border-line"}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-sm font-semibold">
          Description
          <textarea className="field mt-1 min-h-32" value={draft.description} onChange={(e) => patch({ description: e.target.value })} required minLength={20} />
        </label>
      </section>

      <section className="card p-4 sm:p-6">
        <p className="eyebrow">On the water</p>
        <label className="mt-4 block text-sm font-semibold">
          Known water
          <select
            className="field mt-1"
            value={`${draft.place}|${draft.region}`}
            onChange={(e) => {
              const found = PLACES.find((place) => `${place.place}|${place.region}` === e.target.value);
              if (found) patch({ place: found.place, region: found.region, lat: found.lat, lng: found.lng });
            }}
          >
            {PLACES.map((place) => (
              <option key={place.region} value={`${place.place}|${place.region}`}>
                {place.place} · {place.region}
              </option>
            ))}
          </select>
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Place
            <input className="field mt-1" value={draft.place} onChange={(e) => patch({ place: e.target.value })} required />
          </label>
          <label className="text-sm font-semibold">
            Town
            <input className="field mt-1" value={draft.region} onChange={(e) => patch({ region: e.target.value })} required />
          </label>
        </div>
        <label className="mt-3 block text-sm font-semibold">
          {dock ? "Street address of the dock or slip" : "Street address"}
          <input
            className="field mt-1"
            value={draft.address}
            autoComplete="street-address"
            placeholder="123 River Road, Natchitoches, LA"
            required={dock}
            minLength={dock ? 8 : undefined}
            onChange={(e) => patch({ address: e.target.value })}
          />
          <span className="mt-1 block text-xs font-normal text-muted">
            {dock
              ? "Required for docks and slips so renters can find the berth."
              : "Where they meet you. Optional for boats and buoys."}
          </span>
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Latitude
            <input className="field mt-1" type="number" step="0.0001" value={draft.lat} onChange={(e) => patch({ lat: Number(e.target.value) })} required />
          </label>
          <label className="text-sm font-semibold">
            Longitude
            <input className="field mt-1" type="number" step="0.0001" value={draft.lng} onChange={(e) => patch({ lng: Number(e.target.value) })} required />
          </label>
          <label className="text-sm font-semibold">
            Water depth (ft)
            <input className="field mt-1" type="number" min={0} value={draft.depthFt} onChange={(e) => patch({ depthFt: Number(e.target.value) })} required />
          </label>
          <label className="text-sm font-semibold">
            Length (ft)
            <input className="field mt-1" type="number" min={0} value={draft.lengthFt} onChange={(e) => patch({ lengthFt: Number(e.target.value) })} required />
          </label>
          <label className="text-sm font-semibold">
            Width (ft)
            <input className="field mt-1" type="number" min={0} value={draft.widthFt} onChange={(e) => patch({ widthFt: Number(e.target.value) })} required />
          </label>
        </div>
      </section>

      <section className="card p-4 sm:p-6">
        <p className="eyebrow">Photo</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PHOTOS.map((photo) => (
            <button
              key={photo}
              type="button"
              onClick={() => patch({ photo })}
              className={`overflow-hidden rounded-2xl border-2 ${draft.photo === photo ? "border-orange" : "border-transparent"}`}
            >
              <img src={photo} alt="" className="aspect-[16/10] w-full object-cover" />
            </button>
          ))}
        </div>
      </section>

      <section className="card p-4 sm:p-6">
        <p className="eyebrow">Amenities & rules</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {AMENITIES.map((item) => {
            const on = picked.has(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  const next = new Set(picked);
                  if (on) next.delete(item);
                  else next.add(item);
                  patch({ amenities: [...next].join(" · ") });
                }}
                className={`rounded-full px-3 py-2 text-sm ${on ? "bg-orange font-semibold text-navy" : "border border-line"}`}
              >
                {item}
              </button>
            );
          })}
        </div>
        <label className="mt-4 block text-sm font-semibold">
          Rules
          <textarea className="field mt-1 min-h-24" value={draft.rules} onChange={(e) => patch({ rules: e.target.value })} />
        </label>
      </section>

      <section className="card p-4 sm:p-6">
        <p className="eyebrow">Your rates</p>
        <p className="mt-2 text-sm text-muted">You set the price. Rent-A-Dock keeps 15%. You keep 85%, paid 3 days after check-in.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-semibold">
            Nightly ($)
            <input className="field mt-1" type="number" min={1} step="1" value={draft.dailyDollars} onChange={(e) => patch({ dailyDollars: Number(e.target.value) })} required />
          </label>
          <label className="text-sm font-semibold">
            Weekly ($)
            <input className="field mt-1" type="number" min={0} step="1" value={draft.weeklyDollars} onChange={(e) => patch({ weeklyDollars: Number(e.target.value) })} />
          </label>
          <label className="text-sm font-semibold">
            Monthly ($)
            <input className="field mt-1" type="number" min={0} step="1" value={draft.monthlyDollars} onChange={(e) => patch({ monthlyDollars: Number(e.target.value) })} />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={draft.active} onChange={(e) => patch({ active: e.target.checked })} className="size-5" />
          Listing is open for requests
        </label>
        <Disclaimer className="mt-5 text-muted" />
      </section>

      {error ? <p className="text-sm font-semibold text-orange">{error}</p> : null}
      <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
