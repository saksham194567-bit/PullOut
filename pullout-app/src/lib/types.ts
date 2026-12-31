export const TRACK_IDS = ["school", "jee", "neet", "college", "other"] as const;
export type Track = (typeof TRACK_IDS)[number];

export const CHAPTER_STATUSES = ["todo", "learning", "done", "revised", "mock"] as const;
export type ChapterStatus = (typeof CHAPTER_STATUSES)[number];

export const SESSION_GOALS = ["learn", "practice", "revise", "mock"] as const;
export type SessionGoal = (typeof SESSION_GOALS)[number];

export const EXPENSE_CATEGORIES = ["application", "books", "coaching", "materials", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type Chapter = {
  id: string;
  name: string;
  /** Relative weight / marks; used to weight readiness. 1–100. */
  weight: number;
  status: ChapterStatus;
  updatedAt: number;
};

export type Subject = {
  id: string;
  name: string;
  chapters: Chapter[];
};

export type Expense = {
  id: string;
  label: string;
  amount: number;
  category: ExpenseCategory;
  dueDate?: string; // YYYY-MM-DD, optional
  createdAt: number;
};

export type Exam = {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
  subjects: Subject[];
  expenses: Expense[];
  expensesEnabled: boolean;
};

export type TimerLink = {
  examId?: string | null;
  subjectId?: string | null;
  chapterId?: string | null;
  goal?: SessionGoal;
};

export type Session = {
  id: string;
  startedAt: number;
  endedAt: number;
  minutes: number;
  examId?: string | null;
  subjectId?: string | null;
  chapterId?: string | null;
  goal?: SessionGoal;
};

export type RunningTimer = {
  status: "running";
  durationSec: number;
  startedAt: number;
  endAt: number;
  examId?: string | null;
  subjectId?: string | null;
  chapterId?: string | null;
  goal?: SessionGoal;
};

export type PausedTimer = {
  status: "paused";
  durationSec: number;
  startedAt: number;
  pausedAt: number;
  remainingMs: number;
  examId?: string | null;
  subjectId?: string | null;
  chapterId?: string | null;
  goal?: SessionGoal;
};

export type TimerState = RunningTimer | PausedTimer;

export type AppState = {
  version: 2;
  onboarded: boolean;
  track: Track;
  profile: { name: string };
  exams: Exam[];
  sessions: Session[];
  timer: TimerState | null;
};
