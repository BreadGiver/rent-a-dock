import { Link } from "@tanstack/react-router";
import { categoryLabel, type Listing } from "@/lib/rent/catalog";
import { money } from "@/lib/rent/pricing";

export function ListingCard({ listing }: { listing: Listing }) {
  return (
    <Link
      to="/listing/$listingId"
      params={{ listingId: String(listing.id) }}
      className="card group flex overflow-hidden sm:flex-col"
    >
      <div className="relative w-36 shrink-0 self-stretch bg-paper sm:aspect-[16/10] sm:w-full">
        <img
          src={listing.photo}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <span className="absolute left-2 top-2 rounded-full bg-foam px-2 py-1 text-xs font-semibold sm:left-3 sm:top-3 sm:px-3">
          {categoryLabel(listing.category)}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-3 sm:gap-2 sm:p-4">
        <h3 className="font-display text-lg leading-tight sm:text-xl">{listing.title}</h3>
        <p className="truncate text-sm text-muted">
          {listing.place} · {listing.region}
        </p>
        <p className="text-sm text-muted">
          {listing.depthFt} ft · {listing.lengthFt} × {listing.widthFt} ft
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="font-semibold tabular-nums">
            {money(listing.dailyCents)}
            <span className="font-normal text-muted"> / night</span>
          </p>
          <p className="text-sm text-muted">
            {listing.reviewCount > 0 ? `${listing.rating.toFixed(1)} · ${listing.reviewCount}` : "New"}
          </p>
        </div>
      </div>
    </Link>
  );
}
