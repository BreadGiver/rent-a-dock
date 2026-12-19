import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { adminDesk, decideBooking } from "@/lib/rent/api";
import { money } from "@/lib/rent/pricing";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/admin")({ component: AdminPage });

function AdminPage() {
  const { user, isPending } = useCurrentUserState();
  const [desk, setDesk] = useState<Awaited<ReturnType<typeof adminDesk>> | null>(null);

  function load() {
    adminDesk().then(setDesk).catch(() => setDesk(null));
  }

  useEffect(() => {
    if (!user) return;
    load();
  }, [user?.id]);

  if (isPending) return <Shell><p className="px-4 py-16 text-muted">Checking your account…</p></Shell>;
  if (!user) return <RedirectToSignIn />;
  if (!desk) return <Shell><p className="px-4 py-16 text-muted">Opening the desk…</p></Shell>;
  if (!desk.allowed) {
    return (
      <Shell>
        <div className="mx-auto max-w-xl px-4 py-16">
          <h1 className="font-display text-4xl">Operator desk</h1>
          <p className="mt-3 text-muted">This account is not the operator. The first person to join runs the desk.</p>
        </div>
      </Shell>
    );
  }

  const stats = [
    ["Listings", desk.totals.listings],
    ["Open", desk.totals.active],
    ["Members", desk.totals.members],
    ["Waiting", desk.totals.requested],
    ["Approved", desk.totals.approved],
    ["GMV", money(desk.totals.gmv)],
    ["Fees 15%", money(desk.totals.fees)],
    ["Host 85%", money(desk.totals.payouts)],
    ["Referrals", money(desk.totals.referrals)],
  ];

  return (
    <Shell>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <p className="eyebrow">Operator</p>
        <h1 className="mt-2 font-display text-4xl">Harbor desk</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          {desk.stripe
            ? "Stripe is connected. New requests open a manual-capture PaymentIntent for the full stay."
            : "Stripe is not connected yet. Holds are recorded in the ledger with the same 15% fee. Add STRIPE_SECRET_KEY on the live site and the same checkout authorizes a real card."}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map(([label, value]) => (
            <div key={String(label)} className="card p-4">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 font-display text-2xl tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-10 font-display text-2xl">Recent bookings</h2>
        <ul className="mt-3 grid gap-3">
          {desk.recent.map((row) => (
            <li key={row.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold">{row.title}</p>
                <p className="text-sm text-muted">{row.renterName} · {row.startDate} → {row.endDate} · {row.status}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/trip/$bookingId" params={{ bookingId: String(row.id) }} className="btn btn-ghost">Open</Link>
                {row.status === "requested" ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void decideBooking({ data: { id: row.id, decision: "approved" } }).then(load)}
                  >
                    Approve
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
