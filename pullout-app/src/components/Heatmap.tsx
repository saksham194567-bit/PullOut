import { useMemo } from "react";
import { dayKey } from "../lib/time";

type Props = {
  sessions: { endedAt: number; minutes: number }[];
  now: number;
  weeks?: number;
};

type Cell = { key: string; minutes: number; level: number; future: boolean; title: string };

function levelFor(minutes: number): number {
  if (minutes <= 0) return 0;
  if (minutes <= 15) return 1;
  if (minutes <= 40) return 2;
  if (minutes <= 90) return 3;
  return 4;
}

/**
 * Activity grid for the last `weeks` weeks (columns = weeks, rows = Mon–Sun).
 * Recomputed only when sessions or the calendar day change.
 */
export function Heatmap({ sessions, now, weeks = 16 }: Props) {
  const todayKey = dayKey(now);
  const { cells, activeDays, totalMinutes } = useMemo(() => {
    const dayMs = 86400000;
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const todayIdx = (today.getDay() + 6) % 7; // Mon = 0 … Sun = 6
    const weekStart = new Date(today.getTime() - todayIdx * dayMs);
    const start = new Date(weekStart.getTime() - (weeks - 1) * 7 * dayMs);

    const perDay = new Map<string, number>();
    sessions.forEach((s) => {
      const k = dayKey(s.endedAt);
      perDay.set(k, (perDay.get(k) ?? 0) + s.minutes);
    });

    const out: Cell[] = [];
    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(start.getTime() + i * dayMs);
      const k = dayKey(d.getTime());
      const future = d.getTime() > today.getTime();
      const minutes = future ? 0 : perDay.get(k) ?? 0;
      const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      out.push({ key: k, minutes, level: levelFor(minutes), future, title: `${label}: ${minutes} min` });
    }
    const active = out.filter((c) => !c.future && c.minutes > 0).length;
    const total = out.reduce((a, c) => a + c.minutes, 0);
    return { cells: out, activeDays: active, totalMinutes: total };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, todayKey, weeks]);

  const summary =
    activeDays === 0
      ? `Study activity over the last ${weeks} weeks: no sessions logged yet.`
      : `Study activity over the last ${weeks} weeks: ${totalMinutes} minutes across ${activeDays} active days.`;

  return (
    <div className="heatmap" role="img" aria-label={summary}>
      <div className="heat-grid" aria-hidden="true">
        {cells.map((c) => (
          <span
            key={c.key}
            className={`heat-cell lvl-${c.level}${c.future ? " is-future" : ""}`}
            title={c.title}
          />
        ))}
      </div>
      <div className="heat-foot" aria-hidden="true">
        <span>{weeks} weeks</span>
        <span className="heat-legend">
          Less
          <i className="heat-cell lvl-0" />
          <i className="heat-cell lvl-1" />
          <i className="heat-cell lvl-2" />
          <i className="heat-cell lvl-3" />
          <i className="heat-cell lvl-4" />
          More
        </span>
      </div>
    </div>
  );
}
