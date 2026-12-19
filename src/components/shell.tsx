import { useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Anchor, Compass, LayoutDashboard, QrCode, Ship } from "lucide-react";
import { create } from "zustand";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ensureProfile, type Profile } from "@/lib/rent/api";
import { emptySearch } from "@/lib/rent/catalog";
import { Disclaimer } from "@/components/disclaimer";

type HarborState = {
  profile: Profile | null;
  setProfile: (profile: Profile | null) => void;
};

const useHarbor = create<HarborState>((set) => ({
  profile: null,
  setProfile: (profile) => set({ profile }),
}));

function readRef() {
  const fromUrl = new URLSearchParams(window.location.search).get("ref") ?? "";
  if (/^RAD-[A-Za-z0-9-]{4,16}$/i.test(fromUrl)) {
    const code = fromUrl.toUpperCase();
    localStorage.setItem("rad-ref", code);
    return code;
  }
  return localStorage.getItem("rad-ref") ?? "";
}

const links = [
  { to: "/search", label: "Explore", icon: Compass },
  { to: "/host", label: "Host", icon: Anchor },
  { to: "/trips", label: "Trips", icon: Ship },
  { to: "/refer", label: "Refer", icon: QrCode },
] as const;

function isOn(path: string, to: string) {
  return path === to || path.startsWith(`${to}/`);
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const setProfile = useHarbor((s) => s.setProfile);
  const profile = useHarbor((s) => s.profile);
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (isPending) return;
    if (!user) {
      setProfile(null);
      return;
    }
    let cancel = false;
    ensureProfile({ data: { displayName: user.displayName ?? "", referralCode: readRef() } })
      .then((next) => {
        if (!cancel) setProfile(next);
      })
      .catch(() => {
        if (!cancel) setProfile(null);
      });
    return () => {
      cancel = true;
    };
  }, [isPending, user?.id, user?.displayName, setProfile]);

  return (
    <div className="flex min-h-screen bg-paper text-navy">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-foam lg:flex">
        <Link to="/" className="flex items-center gap-2 px-5 py-6" aria-label="Rent-A-Dock home">
          <img src="/mark.png" alt="" className="h-12 w-auto" />
          <span className="text-xl font-bold italic tracking-tight">
            Rent-<span className="text-orange">A</span>-Dock
          </span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {links.map((link) => {
            const on = isOn(path, link.to);
            const Icon = link.icon;
            return (
              <Link
                key={link.to}
                to={link.to}
                search={link.to === "/search" ? emptySearch : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold ${on ? "bg-paper text-navy" : "text-muted hover:bg-paper hover:text-navy"}`}
              >
                <Icon className={`size-5 ${on ? "text-orange" : ""}`} />
                {link.label}
              </Link>
            );
          })}
          {profile?.isAdmin ? (
            <Link
              to="/admin"
              className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold ${isOn(path, "/admin") ? "bg-paper text-orange" : "text-orange hover:bg-paper"}`}
            >
              <LayoutDashboard className="size-5" />
              Desk
            </Link>
          ) : null}
        </nav>
        <div className="border-t border-line p-4">
          {isPending ? <span className="block h-11 animate-pulse rounded-full bg-paper" /> : null}
          <SignedOut>
            <Link to="/login" className="btn btn-navy w-full text-sm">
              Sign in
            </Link>
          </SignedOut>
          <SignedIn>
            <UserButton />
          </SignedIn>
          <p className="mt-4 text-xs text-muted">Hosts keep 85%. Fee is 15%.</p>
          <Disclaimer className="mt-3 text-muted" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="safe-top sticky top-0 z-40 border-b border-line bg-foam lg:hidden">
          <div className="flex items-center gap-3 px-4 py-3">
            <Link to="/" className="flex min-w-0 items-center gap-2" aria-label="Rent-A-Dock home">
              <img src="/mark.png" alt="" className="h-10 w-auto shrink-0" />
              <span className="truncate text-lg font-bold italic tracking-tight">
                Rent-<span className="text-orange">A</span>-Dock
              </span>
            </Link>
            <div className="ml-auto">
              {isPending ? <span className="block h-10 w-20 animate-pulse rounded-full bg-paper" /> : null}
              <SignedOut>
                <Link to="/login" className="btn btn-navy px-4 text-sm">
                  Sign in
                </Link>
              </SignedOut>
              <SignedIn>
                <UserButton />
              </SignedIn>
            </div>
          </div>
        </header>

        <main className="flex-1 pb-28 lg:pb-0">{children}</main>

        <footer className="hidden border-t border-line bg-navy text-foam lg:block">
          <div className="mx-auto grid max-w-6xl gap-6 px-6 py-10 sm:grid-cols-3">
            <div>
              <p className="font-display text-2xl">Rent-A-Dock</p>
              <p className="mt-2 text-sm text-foam/80">Dock & Watercraft Rentals · rentadock.org</p>
            </div>
            <div className="text-sm leading-6 text-foam/80">
              <p>Docks · Buoys · Jet Skis · Small Boats · Pontoons</p>
              <p>Hosts list free and keep 85%. Platform fee is 15%.</p>
            </div>
            <div className="flex flex-col gap-2 text-sm font-semibold">
              <Link to="/search" search={emptySearch} className="hover:text-orange">Explore the water</Link>
              <Link to="/host" className="hover:text-orange">List a slip</Link>
              <Link to="/refer" className="hover:text-orange">Referral cards</Link>
            </div>
          </div>
          <Disclaimer className="mt-8 max-w-3xl text-foam/70" />
        </footer>

        <nav className="dock fixed inset-x-0 bottom-0 z-40 border-t border-line bg-foam lg:hidden" aria-label="App">
          <div className="grid grid-cols-4">
            {links.map((link) => {
              const on = isOn(path, link.to);
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  search={link.to === "/search" ? emptySearch : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${on ? "text-orange" : "text-muted"}`}
                >
                  <Icon className="size-6" />
                  {link.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}