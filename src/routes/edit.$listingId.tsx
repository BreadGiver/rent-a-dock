import { useEffect, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getCalendar, getListing, setBlockedDates, updateListing } from "@/lib/rent/api";
import { Shell } from "@/components/shell";
import { ListingForm, type ListingDraft } from "@/components/listing-form";
import { BlockCalendar } from "@/components/stay-calendar";

export const Route = createFileRoute("/edit/$listingId")({ component: EditListing });

function EditListing() {
  const { listingId } = Route.useParams();
  const id = Number(listingId);
  const { user, isPending } = useCurrentUserState();
  const router = useRouter();
  const [draft, setDraft] = useState<ListingDraft | null>(null);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!user) return;
    getListing({ data: { id } })
      .then((listing) => {
        if (!listing || listing.hostId !== user.id) {
          setMissing(true);
          return;
        }
        setDraft({
          title: listing.title,
          category: listing.category,
          description: listing.description,
          place: listing.place,
          region: listing.region,
          address: listing.address,
          lat: listing.lat,
          lng: listing.lng,
          depthFt: listing.depthFt,
          lengthFt: listing.lengthFt,
          widthFt: listing.widthFt,
          amenities: listing.amenities,
          rules: listing.rules,
          dailyDollars: listing.dailyCents / 100,
          weeklyDollars: listing.weeklyCents / 100,
          monthlyDollars: listing.monthlyCents / 100,
          photo: listing.photo,
          active: listing.active,
        });
      })
      .catch(() => setMissing(true));
    getCalendar({ data: { id } })
      .then((cal) => setBlocked(cal.blocked))
      .catch(() => undefined);
  }, [user?.id, id]);

  if (isPending) return <Shell><p className="px-4 py-16 text-muted">Checking your account…</p></Shell>;
  if (!user) return <RedirectToSignIn />;

  return (
    <Shell>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p className="eyebrow">Edit</p>
        <h1 className="mt-2 font-display text-4xl">Update the listing</h1>
        {missing ? <p className="mt-6">That listing is not on your account.</p> : null}
        {draft ? (
          <div className="mt-6">
            <ListingForm
              initial={draft}
              submitLabel="Save changes"
              onSubmit={async (next) => {
                await updateListing({ data: { ...next, id } });
                await router.navigate({ to: "/host" });
              }}
            />
            <section className="card mt-6 p-4 sm:p-6">
              <p className="eyebrow">Calendar</p>
              <h2 className="mt-2 font-display text-2xl">Close nights</h2>
              <div className="mt-4">
                <BlockCalendar blocked={blocked} onChange={setBlocked} />
              </div>
              <button
                type="button"
                className="btn btn-navy mt-4"
                onClick={() => {
                  void setBlockedDates({ data: { id, days: blocked } })
                    .then(() => setSaved("Calendar saved."))
                    .catch((err: unknown) => setSaved(err instanceof Error ? err.message : "Could not save."));
                }}
              >
                Save closed nights
              </button>
              {saved ? <p className="mt-3 text-sm">{saved}</p> : null}
            </section>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
