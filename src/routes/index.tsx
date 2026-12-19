import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CATEGORIES, emptySearch, type HarborSearch, type Listing } from "@/lib/rent/catalog";
import { searchListings } from "@/lib/rent/api";
import { Shell } from "@/components/shell";
import { ListingCard } from "@/components/listing-card";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const navigate = useNavigate();
  const [form, setForm] = useState<HarborSearch>(emptySearch);
  const [featured, setFeatured] = useState<Listing[]>([]);

  useEffect(() => {
    searchListings({ data: emptySearch })
      .then((rows) => setFeatured(rows.slice(0, 4)))
      .catch(() => setFeatured([]));
  }, []);

  function go(event: React.FormEvent) {
    event.preventDefault();
    void navigate({ to: "/search", search: form });
  }

  return (
    <Shell>
      <section className="bg-navy text-foam">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-8 lg:grid-cols-2 lg:gap-10 lg:px-6 lg:py-16">
          <div className="min-w-0">
            <p className="eyebrow">rentadock.org</p>
            <h1 className="mt-3 font-display text-4xl text-foam lg:text-6xl">Dock & Watercraft Rentals</h1>
            <p className="mt-4 max-w-md text-foam/80">
              Rent a slip, a mooring buoy, a jet ski, or a pontoon from people who already keep them in the water.
              Listing is free. Hosts keep 85%.
            </p>
          </div>
          <div className="min-w-0 rounded-3xl bg-foam p-3 lg:p-5">
            <img src="/logo.jpg" alt="Rent-A-Dock — docks, watercraft, jet skis, small boats, and buoys" className="mx-auto h-auto max-h-56 w-full object-contain lg:max-h-none" />
          </div>
        </div>
      </section>

      <form onSubmit={go} className="mx-auto -mt-5 grid max-w-6xl gap-3 px-4 lg:-mt-8 lg:grid-cols-5 lg:px-6">
        <div className="card grid gap-3 p-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-5 lg:p-4">
          <label className="text-sm font-semibold lg:col-span-2">
            Where
            <input
              className="field mt-1"
              placeholder="Cane River, Toledo Bend…"
              value={form.q}
              onChange={(e) => setForm({ ...form, q: e.target.value })}
            />
          </label>
          <label className="text-sm font-semibold">
            What
            <select className="field mt-1" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="">Anything</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold">
            Check-in
            <input className="field mt-1" type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          </label>
          <label className="text-sm font-semibold">
            Check-out
            <input className="field mt-1" type="date" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
          </label>
          <div className="sm:col-span-2 lg:col-span-5">
            <button type="submit" className="btn btn-primary w-full lg:w-auto">Search the water</button>
          </div>
        </div>
      </form>

      <section className="mx-auto max-w-6xl px-4 py-10 lg:px-6 lg:py-14">
        <p className="eyebrow">Categories</p>
        <h2 className="mt-2 font-display text-3xl">Five ways onto the water</h2>
        <div className="mt-5 flex snap-x gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => void navigate({ to: "/search", search: { ...emptySearch, category: cat.id } })}
              className="card w-56 shrink-0 snap-start overflow-hidden text-left lg:w-auto"
            >
              <img src={cat.photo} alt="" className="aspect-[16/10] w-full object-cover" />
              <div className="p-3">
                <p className="font-display text-xl">{cat.label}</p>
                <p className="text-sm text-muted">{cat.blurb}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-10 lg:px-6 lg:pb-14">
        <div>
          <p className="eyebrow">Open now</p>
          <h2 className="mt-2 font-display text-3xl">Slips and boats ready to request</h2>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          {featured.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
        {featured.length === 0 ? <p className="mt-4 text-muted">The harbor is loading.</p> : null}
      </section>

      <section className="bg-navy text-foam">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-2 lg:px-6 lg:py-16">
          <div>
            <p className="eyebrow">For hosts</p>
            <h2 className="mt-2 font-display text-4xl text-foam">List free. Keep 85%.</h2>
            <p className="mt-4 text-foam/80">
              Photos, a pin on the map, water depth, slip size, amenities, and house rules. You set nightly, weekly, and monthly rates, open or close the calendar, and approve every request.
            </p>
          </div>
          <ol className="grid gap-3">
            {[
              ["Free to list", "No subscription. Turn a listing off whenever the boat is home."],
              ["You approve", "A request places a card hold. Nothing is final until you say yes."],
              ["15% fee", "Rent-A-Dock keeps fifteen percent. The other eighty-five is yours."],
              ["Paid on day three", "Host payouts release three days after check-in."],
            ].map(([title, body]) => (
              <li key={title} className="rounded-2xl border border-foam/15 p-4">
                <p className="font-semibold text-orange">{title}</p>
                <p className="mt-1 text-sm text-foam/80">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 sm:grid-cols-3 lg:px-6 lg:py-16">
        {[
          ["1", "Search", "Filter by water, dates, depth, length, and beam."],
          ["2", "Request", "Pick nights. We place a hold. The host approves."],
          ["3", "Meet at the dock", "Message on the booking. Review after the stay."],
        ].map(([n, title, body]) => (
          <article key={n} className="card p-5">
            <p className="font-display text-3xl text-orange">{n}</p>
            <h3 className="mt-2 text-2xl">{title}</h3>
            <p className="mt-2 text-sm text-muted">{body}</p>
          </article>
        ))}
      </section>
    </Shell>
  );
}
