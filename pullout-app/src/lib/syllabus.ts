import type {
  Chapter,
  ChapterStatus,
  Exam,
  ExpenseCategory,
  SessionGoal,
  Subject,
} from "./types";
import { examTarget } from "./time";
import { uid } from "./store";

/* ---------- Labels & status scale ---------- */

export const STATUS_META: Record<ChapterStatus, { label: string; next: ChapterStatus; factor: number }> = {
  todo: { label: "Not started", next: "learning", factor: 0 },
  learning: { label: "Learning", next: "done", factor: 0.35 },
  done: { label: "Done", next: "revised", factor: 0.75 },
  revised: { label: "Revised", next: "mock", factor: 0.95 },
  mock: { label: "Mock-tested", next: "todo", factor: 1 },
};

export function cycleStatus(s: ChapterStatus): ChapterStatus {
  return STATUS_META[s].next;
}

export const GOAL_LABELS: Record<SessionGoal, string> = {
  learn: "Learn",
  practice: "Practice",
  revise: "Revise",
  mock: "Mock test",
};

export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  application: "Exam fee",
  books: "Books",
  coaching: "Coaching",
  materials: "Materials",
  other: "Other",
};

export function formatINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

/* ---------- Readiness ---------- */

function readinessOf(chapters: Chapter[]): number | null {
  const total = chapters.reduce((a, c) => a + c.weight, 0);
  if (!total) return null;
  const earned = chapters.reduce((a, c) => a + c.weight * STATUS_META[c.status].factor, 0);
  return Math.round((earned / total) * 100);
}

export function subjectReadiness(subject: Subject): number | null {
  return readinessOf(subject.chapters);
}

export function examReadiness(exam: Exam): number | null {
  return readinessOf(exam.subjects.flatMap((s) => s.chapters));
}

export type ExamStats = {
  subjects: number;
  chapters: number;
  started: number;
  mastered: number;
};

export function examStats(exam: Exam): ExamStats {
  const chapters = exam.subjects.flatMap((s) => s.chapters);
  return {
    subjects: exam.subjects.length,
    chapters: chapters.length,
    started: chapters.filter((c) => c.status !== "todo").length,
    mastered: chapters.filter((c) => c.status === "revised" || c.status === "mock").length,
  };
}

export function examSpend(exam: Exam): number {
  return exam.expenses.reduce((a, e) => a + e.amount, 0);
}

/* ---------- Today's top 3 targets ---------- */

export type Target = {
  examId: string;
  examName: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  status: ChapterStatus;
  weight: number;
  suggestedGoal: SessionGoal;
};

const GOAL_BY_STATUS: Record<ChapterStatus, SessionGoal> = {
  todo: "learn",
  learning: "practice",
  done: "revise",
  revised: "mock",
  mock: "mock",
};

const STATUS_RANK: Record<ChapterStatus, number> = {
  todo: 0,
  learning: 1,
  done: 2,
  revised: 3,
  mock: 9,
};

/**
 * Picks up to `limit` chapters to focus on next:
 * least-progressed status first, heavier weight first, sooner exam first.
 */
export function topTargets(exams: Exam[], now: number, limit = 3): Target[] {
  const upcoming = exams
    .filter((e) => examTarget(e.date) > now)
    .sort((a, b) => examTarget(a.date) - examTarget(b.date));

  const candidates: { t: Target; examIdx: number; subjectIdx: number; chapterIdx: number }[] = [];
  upcoming.forEach((exam, examIdx) => {
    exam.subjects.forEach((subject, subjectIdx) => {
      subject.chapters.forEach((chapter, chapterIdx) => {
        if (chapter.status === "mock") return;
        candidates.push({
          examIdx,
          subjectIdx,
          chapterIdx,
          t: {
            examId: exam.id,
            examName: exam.name,
            subjectId: subject.id,
            subjectName: subject.name,
            chapterId: chapter.id,
            chapterName: chapter.name,
            status: chapter.status,
            weight: chapter.weight,
            suggestedGoal: GOAL_BY_STATUS[chapter.status],
          },
        });
      });
    });
  });

  candidates.sort((a, b) => {
    const byStatus = STATUS_RANK[a.t.status] - STATUS_RANK[b.t.status];
    if (byStatus) return byStatus;
    const byWeight = b.t.weight - a.t.weight;
    if (byWeight) return byWeight;
    if (a.examIdx !== b.examIdx) return a.examIdx - b.examIdx;
    if (a.subjectIdx !== b.subjectIdx) return a.subjectIdx - b.subjectIdx;
    return a.chapterIdx - b.chapterIdx;
  });

  return candidates.slice(0, limit).map((c) => c.t);
}

/* ---------- Spaced revision ---------- */

export type RevisionItem = {
  examId: string;
  examName: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  status: ChapterStatus;
  suggestedGoal: SessionGoal;
};

/**
 * Chapters that were studied but are not yet mock-tested.
 * "Done" chapters need a revision pass; "Revised" ones are ready for a mock.
 */
export function revisionDue(exams: Exam[], now: number, limit = 4): RevisionItem[] {
  const upcoming = exams
    .filter((e) => examTarget(e.date) > now)
    .sort((a, b) => examTarget(a.date) - examTarget(b.date));

  const items: { item: RevisionItem; examIdx: number; rank: number }[] = [];
  upcoming.forEach((exam, examIdx) => {
    exam.subjects.forEach((subject) => {
      subject.chapters.forEach((chapter) => {
        if (chapter.status !== "done" && chapter.status !== "revised") return;
        items.push({
          examIdx,
          rank: chapter.status === "done" ? 0 : 1,
          item: {
            examId: exam.id,
            examName: exam.name,
            subjectId: subject.id,
            subjectName: subject.name,
            chapterId: chapter.id,
            chapterName: chapter.name,
            status: chapter.status,
            suggestedGoal: chapter.status === "done" ? "revise" : "mock",
          },
        });
      });
    });
  });

  items.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (a.examIdx !== b.examIdx) return a.examIdx - b.examIdx;
    return 0;
  });

  return items.slice(0, limit).map((x) => x.item);
}

/* ---------- Pure exam mutators (return a new Exam) ---------- */

export function withSubject(exam: Exam, name: string): Exam {
  const subject: Subject = { id: uid(), name: name.trim(), chapters: [] };
  return { ...exam, subjects: [...exam.subjects, subject] };
}

export function withoutSubject(exam: Exam, subjectId: string): Exam {
  return { ...exam, subjects: exam.subjects.filter((s) => s.id !== subjectId) };
}

export function withChapter(exam: Exam, subjectId: string, name: string, weight: number): Exam {
  const w = Math.min(100, Math.max(1, Math.round(Number(weight) || 10)));
  return {
    ...exam,
    subjects: exam.subjects.map((s) =>
      s.id !== subjectId
        ? s
        : {
            ...s,
            chapters: [...s.chapters, { id: uid(), name: name.trim(), weight: w, status: "todo", updatedAt: Date.now() }],
          },
    ),
  };
}

export function withoutChapter(exam: Exam, subjectId: string, chapterId: string): Exam {
  return {
    ...exam,
    subjects: exam.subjects.map((s) =>
      s.id !== subjectId ? s : { ...s, chapters: s.chapters.filter((c) => c.id !== chapterId) },
    ),
  };
}

export function withCycledChapter(exam: Exam, subjectId: string, chapterId: string): Exam {
  return {
    ...exam,
    subjects: exam.subjects.map((s) =>
      s.id !== subjectId
        ? s
        : {
            ...s,
            chapters: s.chapters.map((c) =>
              c.id !== chapterId ? c : { ...c, status: cycleStatus(c.status), updatedAt: Date.now() },
            ),
          },
    ),
  };
}

export function withExpensesEnabled(exam: Exam, on: boolean): Exam {
  return { ...exam, expensesEnabled: on };
}

export function withExpense(
  exam: Exam,
  input: { label: string; amount: number; category: ExpenseCategory; dueDate?: string },
): Exam {
  return {
    ...exam,
    expensesEnabled: true,
    expenses: [
      ...exam.expenses,
      {
        id: uid(),
        label: input.label.trim(),
        amount: Math.round(input.amount * 100) / 100,
        category: input.category,
        dueDate: input.dueDate || undefined,
        createdAt: Date.now(),
      },
    ],
  };
}

/** A focus session completing moves its tagged chapter from Not started → Learning. */
export function advanceChapterOnSession(
  exams: Exam[],
  link: { examId?: string | null; subjectId?: string | null; chapterId?: string | null },
): Exam[] {
  if (!link.examId || !link.subjectId || !link.chapterId) return exams;
  return exams.map((e) =>
    e.id !== link.examId
      ? e
      : {
          ...e,
          subjects: e.subjects.map((s) =>
            s.id !== link.subjectId
              ? s
              : {
                  ...s,
                  chapters: s.chapters.map((c) =>
                    c.id === link.chapterId && c.status === "todo"
                      ? { ...c, status: "learning" as const, updatedAt: Date.now() }
                      : c,
                  ),
                },
          ),
        },
  );
}

export function withoutExpense(exam: Exam, expenseId: string): Exam {
  return { ...exam, expenses: exam.expenses.filter((e) => e.id !== expenseId) };
}
