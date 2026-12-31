import {
  CHAPTER_STATUSES,
  EXPENSE_CATEGORIES,
  SESSION_GOALS,
  TRACK_IDS,
  type AppState,
  type Chapter,
  type ChapterStatus,
  type Exam,
  type Expense,
  type ExpenseCategory,
  type Session,
  type SessionGoal,
  type Subject,
  type TimerState,
  type Track,
} from "./types";

const KEY = "pullout.state.v2";
const LEGACY_KEY = "pullout.state.v1";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function defaultState(): AppState {
  return {
    version: 2,
    onboarded: false,
    track: "other",
    profile: { name: "" },
    exams: [],
    sessions: [],
    timer: null,
  };
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isChapterStatus(v: unknown): v is ChapterStatus {
  return typeof v === "string" && (CHAPTER_STATUSES as readonly string[]).includes(v);
}

function isGoal(v: unknown): v is SessionGoal {
  return typeof v === "string" && (SESSION_GOALS as readonly string[]).includes(v);
}

function isCategory(v: unknown): v is ExpenseCategory {
  return typeof v === "string" && (EXPENSE_CATEGORIES as readonly string[]).includes(v);
}

function isTrack(v: unknown): v is Track {
  return typeof v === "string" && (TRACK_IDS as readonly string[]).includes(v);
}

function parseChapter(x: any): Chapter | null {
  if (!x || typeof x !== "object" || typeof x.name !== "string" || !x.name.trim()) return null;
  return {
    id: typeof x.id === "string" && x.id ? x.id : uid(),
    name: x.name.trim().slice(0, 90),
    weight: Math.round(clampNum(x.weight, 10, 1, 100)),
    status: isChapterStatus(x.status) ? x.status : "todo",
    updatedAt: Number.isFinite(Number(x.updatedAt)) ? Number(x.updatedAt) : Date.now(),
  };
}

function parseSubject(x: any): Subject | null {
  if (!x || typeof x !== "object" || typeof x.name !== "string" || !x.name.trim()) return null;
  const chapters = Array.isArray(x.chapters)
    ? x.chapters.map(parseChapter).filter((c: Chapter | null): c is Chapter => Boolean(c))
    : [];
  return {
    id: typeof x.id === "string" && x.id ? x.id : uid(),
    name: x.name.trim().slice(0, 60),
    chapters,
  };
}

function parseExpense(x: any): Expense | null {
  if (!x || typeof x !== "object" || typeof x.label !== "string" || !x.label.trim()) return null;
  const amount = Number(x.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const expense: Expense = {
    id: typeof x.id === "string" && x.id ? x.id : uid(),
    label: x.label.trim().slice(0, 70),
    amount: Math.min(1e9, Math.round(amount * 100) / 100),
    category: isCategory(x.category) ? x.category : "other",
    createdAt: Number.isFinite(Number(x.createdAt)) ? Number(x.createdAt) : Date.now(),
  };
  if (typeof x.dueDate === "string" && DATE_RE.test(x.dueDate)) expense.dueDate = x.dueDate;
  return expense;
}

function parseExam(x: any): Exam | null {
  if (!x || typeof x !== "object" || typeof x.name !== "string" || !x.name.trim()) return null;
  if (typeof x.date !== "string" || !DATE_RE.test(x.date)) return null;
  return {
    id: typeof x.id === "string" && x.id ? x.id : uid(),
    name: x.name.trim().slice(0, 60),
    date: x.date,
    createdAt: Number.isFinite(Number(x.createdAt)) ? Number(x.createdAt) : Date.now(),
    subjects: Array.isArray(x.subjects)
      ? x.subjects.map(parseSubject).filter((s: Subject | null): s is Subject => Boolean(s))
      : [],
    expenses: Array.isArray(x.expenses)
      ? x.expenses.map(parseExpense).filter((e: Expense | null): e is Expense => Boolean(e))
      : [],
    expensesEnabled: Boolean(x.expensesEnabled),
  };
}

function parseLink(x: any) {
  return {
    examId: typeof x.examId === "string" ? x.examId : null,
    subjectId: typeof x.subjectId === "string" ? x.subjectId : null,
    chapterId: typeof x.chapterId === "string" ? x.chapterId : null,
    goal: isGoal(x.goal) ? x.goal : undefined,
  };
}

function parseTimer(x: any): TimerState | null {
  if (!x || typeof x !== "object") return null;
  if (typeof x.durationSec !== "number" || x.durationSec <= 0) return null;
  if (x.status === "running" && typeof x.endAt === "number" && typeof x.startedAt === "number") {
    return { status: "running", durationSec: x.durationSec, startedAt: x.startedAt, endAt: x.endAt, ...parseLink(x) };
  }
  if (x.status === "paused" && typeof x.remainingMs === "number" && typeof x.startedAt === "number") {
    return {
      status: "paused",
      durationSec: x.durationSec,
      startedAt: x.startedAt,
      pausedAt: typeof x.pausedAt === "number" ? x.pausedAt : Date.now(),
      remainingMs: Math.max(0, x.remainingMs),
      ...parseLink(x),
    };
  }
  return null;
}

export function sanitizeState(input: unknown): AppState {
  const base = defaultState();
  if (!input || typeof input !== "object") return base;
  const s = input as any;

  const exams: Exam[] = Array.isArray(s.exams)
    ? s.exams.map(parseExam).filter((e: Exam | null): e is Exam => Boolean(e))
    : [];

  const sessions: Session[] = Array.isArray(s.sessions)
    ? s.sessions
        .filter((x: any) => x && typeof x === "object" && typeof x.minutes === "number" && typeof x.endedAt === "number")
        .map((x: any) => {
          const session: Session = {
            id: typeof x.id === "string" ? x.id : uid(),
            startedAt: Number(x.startedAt) || Number(x.endedAt),
            endedAt: Number(x.endedAt),
            minutes: clampNum(x.minutes, 1, 1, 1440),
            examId: typeof x.examId === "string" ? x.examId : null,
            subjectId: typeof x.subjectId === "string" ? x.subjectId : null,
            chapterId: typeof x.chapterId === "string" ? x.chapterId : null,
            goal: isGoal(x.goal) ? x.goal : undefined,
          };
          return session;
        })
    : [];

  return {
    version: 2,
    onboarded: Boolean(s.onboarded),
    track: isTrack(s.track) ? s.track : base.track,
    profile: { name: typeof s.profile?.name === "string" ? s.profile.name.slice(0, 24) : "" },
    exams,
    sessions,
    timer: parseTimer(s.timer),
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return sanitizeState(JSON.parse(raw));

    // Migrate a v1 backup (exams, sessions, timer) to the v2 shape.
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = sanitizeState(JSON.parse(legacy));
      saveState(migrated);
      try {
        localStorage.removeItem(LEGACY_KEY);
      } catch {
        // ignore — legacy key is harmless
      }
      return migrated;
    }
    return defaultState();
  } catch {
    return defaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage unavailable — app still works in memory
  }
}
