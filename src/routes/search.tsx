import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CATEGORIES, parseSearch, type Listing } from "@/lib/rent/catalog";
import { searchListings } from "@/lib/rent/api";
import { Shell } from "@/components/shell";
import { ListingCard } from "@/components/listing-card";

export const Route = createFileRoute("/search")({
  validateSearch: (search) => parseSearch(search as Record<string, unknown>),
  component: SearchPage,
});

function SearchPage() {
  const initial = Route.useSearch();
  const navigate = Route.useNavigate();
  const [form, setForm] = useState(initial);
  const [rows, setRows] = useState<Listing[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const key = JSON.stringify(initial);

  useEffect(() => {
    setForm(initial);
    setState("loading");
    searchListings({ data: initial })
      .then((found) => {
        setRows(found);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [key]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void navigate({ search: form });
  }

  return (
    <Shell>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-4 lg:px-6 lg:py-10">
        <form onSubmit={submit} className="card h-fit p-4 lg:sticky lg:top-6">
          <p className="eyebrow">Explore</p>
          <h1 className="mt-2 font-display text-3xl">Find a dock or a boat</h1>
          <div className="mt-4 grid gap-3">
            <label className="text-sm font-semibold">
              Water or town
              <input className="field mt-1" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} />
            </label>
            <label className="text-sm font-semibold">
              Category
              <select className="field mt-1" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">All</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold">
                Check-in
                <input className="field mt-1" type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              </label>
              <label className="text-sm font-semibold">
                Check-out
                <input className="field mt-1" type="date" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-sm font-semibold">
                Depth
                <input className="field mt-1" type="number" min={0} inputMode="decimal" value={form.minDepth || ""} placeholder="ft" onChange={(e) => setForm({ ...form, minDepth: Number(e.target.value) || 0 })} />
              </label>
              <label className="text-sm font-semibold">
                Length
                <input className="field mt-1" type="number" min={0} inputMode="decimal" value={form.minLength || ""} placeholder="ft" onChange={(e) => setForm({ ...form, minLength: Number(e.target.value) || 0 })} />
              </label>
              <label className="text-sm font-semibold">
                Width
                <input className="field mt-1" type="number" min={0} inputMode="decimal" value={form.minWidth || ""} placeholder="ft" onChange={(e) => setForm({ ...form, minWidth: Number(e.target.value) || 0 })} />
              </label>
            </div>
            <button type="submit" className="btn btn-primary w-full">Update results</button>
          </div>
        </form>

        <div className="lg:col-span-3">
          {state === "loading" ? <p className="text-muted">Looking across the harbors…</p> : null}
          {state === "error" ? <p className="font-semibold text-orange">Search could not load. Try again in a moment.</p> : null}
          {state === "ready" && rows.length === 0 ? (
            <p className="text-muted">Nothing matches those dates and dimensions. Widen the search or shift a day.</p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {rows.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </div>
      </div>
    </Shell>
  );
}
