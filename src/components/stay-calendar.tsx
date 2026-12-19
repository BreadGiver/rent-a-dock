import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { todayIso } from "@/lib/rent/pricing";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function isoOf(year: number, month: number, day: number) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function StayCalendar({
  booked,
  blocked,
  start,
  end,
  onRange,
}: {
  booked: string[];
  blocked: string[];
  start: string;
  end: string;
  onRange: (start: string, end: string) => void;
}) {
  const today = todayIso();
  const initial = start || today;
  const [cursor, setCursor] = useState(() => {
    const [y, m] = initial.split("-").map(Number);
    return { y, m: (m ?? 1) - 1 };
  });
  const closed = useMemo(() => new Set([...booked, ...blocked]), [booked, blocked]);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1).getDay();
    const count = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const out: Array<string | null> = Array.from({ length: first }, () => null);
    for (let day = 1; day <= count; day += 1) out.push(isoOf(cursor.y, cursor.m, day));
    return out;
  }, [cursor]);

  function pick(day: string) {
    if (day < today || closed.has(day)) return;
    if (!start || (start && end)) {
      onRange(day, "");
      return;
    }
    if (day <= start) {
      onRange(day, "");
      return;
    }
    const span: string[] = [];
    let cursorDay = start;
    while (cursorDay < day) {
      if (closed.has(cursorDay)) {
        onRange(day, "");
        return;
      }
      span.push(cursorDay);
      const [y, m, d] = cursorDay.split("-").map(Number);
      const next = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
      next.setUTCDate(next.getUTCDate() + 1);
      cursorDay = next.toISOString().slice(0, 10);
      if (span.length > 120) return;
    }
    onRange(start, day);
  }

  const label = new Date(cursor.y, cursor.m, 1).toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-full border border-line"
          aria-label="Previous month"
          onClick={() =>
            setCursor((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }))
          }
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="font-semibold">{label}</p>
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-full border border-line"
          aria-label="Next month"
          onClick={() =>
            setCursor((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }))
          }
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
        {WEEK.map((day) => (
          <span key={day} className="py-1">{day}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          if (!day) return <span key={`e-${index}`} />;
          const off = day < today || closed.has(day);
          const inStay = start && end && day >= start && day < end;
          const edge = day === start || day === end;
          return (
            <button
              key={day}
              type="button"
              disabled={off}
              onClick={() => pick(day)}
              className={`h-11 rounded-xl text-sm tabular-nums ${
                edge
                  ? "bg-orange font-semibold text-navy"
                  : inStay
                    ? "bg-paper font-semibold"
                    : off
                      ? "text-muted/50"
                      : "hover:bg-paper"
              }`}
            >
              {Number(day.slice(-2))}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">
        Orange days are check-in or check-out. Held and blocked nights stay quiet.
      </p>
    </div>
  );
}

export function BlockCalendar({
  blocked,
  onChange,
}: {
  blocked: string[];
  onChange: (days: string[]) => void;
}) {
  const today = todayIso();
  const [cursor, setCursor] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { y, m: (m ?? 1) - 1 };
  });
  const set = new Set(blocked);
  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1).getDay();
    const count = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const out: Array<string | null> = Array.from({ length: first }, () => null);
    for (let day = 1; day <= count; day += 1) out.push(isoOf(cursor.y, cursor.m, day));
    return out;
  }, [cursor]);
  const label = new Date(cursor.y, cursor.m, 1).toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-line" aria-label="Previous month" onClick={() => setCursor((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }))}>
          <ChevronLeft className="size-4" />
        </button>
        <p className="font-semibold">{label}</p>
        <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-line" aria-label="Next month" onClick={() => setCursor((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }))}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          if (!day) return <span key={`b-${index}`} />;
          const on = set.has(day);
          return (
            <button
              key={day}
              type="button"
              onClick={() => onChange(on ? blocked.filter((d) => d !== day) : [...blocked, day].sort())}
              className={`h-11 rounded-xl text-sm tabular-nums ${on ? "bg-navy font-semibold text-foam" : "hover:bg-paper"}`}
            >
              {Number(day.slice(-2))}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">Navy days are closed. Renters cannot request them.</p>
    </div>
  );
}
