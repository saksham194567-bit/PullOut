export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function todayISO(now: number = Date.now()): string {
  return dayKey(now);
}

export function minutesToday(sessions: { minutes: number; endedAt: number }[], now: number = Date.now()): number {
  const k = dayKey(now);
  return sessions.filter((s) => dayKey(s.endedAt) === k).reduce((a, s) => a + s.minutes, 0);
}

export function streakDays(sessions: { endedAt: number }[], now: number = Date.now()): number {
  const days = new Set(sessions.map((s) => dayKey(s.endedAt)));
  const d = new Date(now);
  if (!days.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d.getTime()))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function countdownParts(ms: number): { days: number; hours: number; minutes: number; seconds: number } {
  const sec = Math.floor(Math.max(0, ms) / 1000);
  return {
    days: Math.floor(sec / 86400),
    hours: Math.floor((sec % 86400) / 3600),
    minutes: Math.floor((sec % 3600) / 60),
    seconds: sec % 60,
  };
}

export function examTarget(iso: string): number {
  return new Date(iso + "T00:00:00").getTime();
}

export function formatExamDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function compactCountdown(ms: number): string {
  if (ms <= 0) return "Finished";
  const p = countdownParts(ms);
  if (p.days >= 1) return `${p.days}d ${p.hours}h left`;
  if (p.hours >= 1) return `${p.hours}h ${p.minutes}m left`;
  if (p.minutes >= 1) return `${p.minutes}m left`;
  return "Less than a minute";
}

export function formatSessionTime(ts: number, now: number = Date.now()): string {
  const d = new Date(ts);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (dayKey(ts) === dayKey(now)) return `Today, ${time}`;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (dayKey(y.getTime()) === dayKey(ts)) return `Yesterday, ${time}`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + `, ${time}`;
}

export type { AppState, Exam, Session, TimerState } from "./types";
