export const PLATFORM_FEE = 0.15;
export const REFERRAL_INTRO = 0.25;
export const REFERRAL_STEADY = 0.15;
const SIX_MONTHS_MS = 182 * 24 * 60 * 60 * 1000;

export function money(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function quoteStay(dailyCents: number, weeklyCents: number, monthlyCents: number, nights: number) {
  if (!Number.isFinite(nights) || nights < 1) {
    return null;
  }
  let left = nights;
  let total = 0;
  if (monthlyCents > 0 && left >= 28) {
    const blocks = Math.floor(left / 28);
    total += blocks * monthlyCents;
    left -= blocks * 28;
  }
  if (weeklyCents > 0 && left >= 7) {
    const blocks = Math.floor(left / 7);
    total += blocks * weeklyCents;
    left -= blocks * 7;
  }
  total += left * dailyCents;
  const feeCents = Math.round(total * PLATFORM_FEE);
  return {
    nights,
    totalCents: total,
    feeCents,
    payoutCents: total - feeCents,
  };
}

export function referralCut(feeCents: number, referredAtIso: string, now = Date.now()) {
  const started = Date.parse(referredAtIso);
  if (!Number.isFinite(started)) return Math.round(feeCents * REFERRAL_INTRO);
  const rate = now - started < SIX_MONTHS_MS ? REFERRAL_INTRO : REFERRAL_STEADY;
  return Math.round(feeCents * rate);
}

export function nightsBetween(start: string, end: string) {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000);
}

export function addIsoDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function eachNight(start: string, endExclusive: string) {
  const days: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor < endExclusive && guard < 400) {
    days.push(cursor);
    cursor = addIsoDays(cursor, 1);
    guard += 1;
  }
  return days;
}

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
