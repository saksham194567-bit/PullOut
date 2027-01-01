import type { AppState } from "./types";
import { examReadiness } from "./syllabus";
import { minutesToday, streakDays } from "./time";

export const LOCAL_LEVELS = [
  { level: 1, name: "Spark", minXp: 0 },
  { level: 2, name: "Maker", minXp: 100 },
  { level: 3, name: "Builder", minXp: 300 },
  { level: 4, name: "Achiever", minXp: 600 },
  { level: 5, name: "Trailblazer", minXp: 1000 },
] as const;

export type LocalBadge = {
  code: string;
  name: string;
  description: string;
  icon: string;
  criteria: string;
  earned: boolean;
};

export type LocalAchievements = {
  focusToday: number;
  focusTotal: number;
  focusHours: number;
  sessionCount: number;
  focusStreak: number;
  focusGoalPct: number;
  masteredChapters: number;
  totalChapters: number;
  maxReadiness: number;
  xp: number;
  level: number;
  levelName: string;
  nextXp: number | null;
  levelProgress: number;
  badges: LocalBadge[];
  earnedBadges: number;
};

export function getLocalAchievements(state: AppState, now = Date.now()): LocalAchievements {
  const sessions = state.sessions;
  const focusToday = minutesToday(sessions, now);
  const focusTotal = sessions.reduce((sum, session) => sum + session.minutes, 0);
  const focusStreak = streakDays(sessions, now);
  const chapters = state.exams.flatMap((exam) => exam.subjects.flatMap((subject) => subject.chapters));
  const masteredChapters = chapters.filter(
    (chapter) => chapter.status === "revised" || chapter.status === "mock",
  ).length;
  const maxReadiness = state.exams.reduce((best, exam) => Math.max(best, examReadiness(exam) ?? 0), 0);

  // Personal XP is derived from local study state only.
  const xp = focusTotal + masteredChapters * 15 + state.exams.length * 5;
  let levelIndex = 0;
  for (let i = 0; i < LOCAL_LEVELS.length; i += 1) {
    if (xp >= LOCAL_LEVELS[i].minXp) levelIndex = i;
  }
  const current = LOCAL_LEVELS[levelIndex];
  const next = LOCAL_LEVELS[levelIndex + 1] ?? null;
  const levelProgress = next
    ? Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100)
    : 100;

  const badges: LocalBadge[] = [
    {
      code: "first_focus",
      name: "First Focus",
      description: "Completed your first focus session.",
      icon: "🌱",
      criteria: "Complete 1 focus session",
      earned: sessions.length >= 1,
    },
    {
      code: "hour_one",
      name: "Hour One",
      description: "Logged your first full hour of focused study.",
      icon: "⏱️",
      criteria: "Log 60 focus minutes",
      earned: focusTotal >= 60,
    },
    {
      code: "five_hours",
      name: "Five Hours",
      description: "Built momentum with five focused hours.",
      icon: "🔥",
      criteria: "Log 300 focus minutes",
      earned: focusTotal >= 300,
    },
    {
      code: "ten_hours",
      name: "Ten Hours",
      description: "Ten focused hours banked.",
      icon: "🏆",
      criteria: "Log 600 focus minutes",
      earned: focusTotal >= 600,
    },
    {
      code: "focus_streak_3",
      name: "3-Day Focus Streak",
      description: "Focused on three days in a row.",
      icon: "📅",
      criteria: "Focus 3 consecutive days",
      earned: focusStreak >= 3,
    },
    {
      code: "focus_streak_7",
      name: "Week Warrior",
      description: "Kept a focus session going for a full week.",
      icon: "🗓️",
      criteria: "Focus 7 consecutive days",
      earned: focusStreak >= 7,
    },
    {
      code: "chapter_master",
      name: "Chapter Master",
      description: "Marked a chapter Revised or Mock-tested.",
      icon: "✅",
      criteria: "Master 1 chapter",
      earned: masteredChapters >= 1,
    },
    {
      code: "exam_ready_50",
      name: "Halfway Ready",
      description: "Reached 50% readiness on an exam.",
      icon: "🎯",
      criteria: "Reach 50% readiness on any exam",
      earned: maxReadiness >= 50,
    },
    {
      code: "exam_ready_80",
      name: "Exam Ready",
      description: "Reached 80% readiness on an exam.",
      icon: "🚀",
      criteria: "Reach 80% readiness on any exam",
      earned: maxReadiness >= 80,
    },
    {
      code: "planner",
      name: "Planner",
      description: "Added three exams to your study plan.",
      icon: "📋",
      criteria: "Add 3 exams",
      earned: state.exams.length >= 3,
    },
  ];

  return {
    focusToday,
    focusTotal,
    focusHours: Number((focusTotal / 60).toFixed(1)),
    sessionCount: sessions.length,
    focusStreak,
    focusGoalPct: Math.min(100, Math.round((focusToday / 60) * 100)),
    masteredChapters,
    totalChapters: chapters.length,
    maxReadiness,
    xp,
    level: current.level,
    levelName: current.name,
    nextXp: next ? next.minXp : null,
    levelProgress: Math.max(0, Math.min(100, levelProgress)),
    badges,
    earnedBadges: badges.filter((badge) => badge.earned).length,
  };
}
