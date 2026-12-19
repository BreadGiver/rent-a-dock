import { createFileRoute, useRouter } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { createListing } from "@/lib/rent/api";
import { Shell } from "@/components/shell";
import { ListingForm, blankDraft } from "@/components/listing-form";

export const Route = createFileRoute("/list-new")({ component: NewListing });

function NewListing() {
  const { user, isPending } = useCurrentUserState();
  const router = useRouter();
  if (isPending) return <Shell><p className="px-4 py-16 text-muted">Checking your account…</p></Shell>;
  if (!user) return <RedirectToSignIn />;
  return (
    <Shell>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p className="eyebrow">New listing</p>
        <h1 className="mt-2 font-display text-4xl">Put it on the water</h1>
        <div className="mt-6">
          <ListingForm
            initial={blankDraft}
            submitLabel="Publish listing"
            onSubmit={async (draft) => {
              const created = await createListing({ data: draft });
              await router.navigate({ to: "/listing/$listingId", params: { listingId: String(created.id) } });
            }}
          />
        </div>
      </div>
    </Shell>
  );
}
