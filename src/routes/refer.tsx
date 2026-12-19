import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { referralDesk } from "@/lib/rent/api";
import { money } from "@/lib/rent/pricing";
import { Shell } from "@/components/shell";
import { QrCard } from "@/components/qr-card";

export const Route = createFileRoute("/refer")({ component: ReferPage });

function ReferPage() {
  const { user, isPending } = useCurrentUserState();
  const [desk, setDesk] = useState<Awaited<ReturnType<typeof referralDesk>> | null>(null);

  useEffect(() => {
    if (!user) return;
    referralDesk().then(setDesk).catch(() => setDesk(null));
  }, [user?.id]);

  if (isPending) return <Shell><p className="px-4 py-16 text-muted">Checking your account…</p></Shell>;
  if (!user) return <RedirectToSignIn />;

  const code = desk?.profile?.referralCode ?? "";

  return (
    <Shell>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p className="eyebrow">Referrals</p>
        <h1 className="mt-2 font-display text-4xl">Put the harbor on a business card</h1>
        <p className="mt-3 text-muted">
          Share your code. For the first six months you earn 25% of Rent-A-Dock’s fee on stays booked by people you bring in. After that, 15% of the fee.
        </p>
        {code ? <div className="mt-8"><QrCard code={code} /></div> : <p className="mt-8 text-muted">Minting your code…</p>}
        <dl className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            ["People", String(desk?.people ?? 0)],
            ["Approved stays", String(desk?.stays ?? 0)],
            ["Earned", money(desk?.earnedCents ?? 0)],
          ].map(([label, value]) => (
            <div key={label} className="card p-4">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 font-display text-3xl tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted">Pending on requests still waiting for a host: {money(desk?.pendingCents ?? 0)}.</p>
      </div>
    </Shell>
  );
}
