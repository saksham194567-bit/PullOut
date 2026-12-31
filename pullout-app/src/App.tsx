import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { defaultState, loadState, sanitizeState, saveState, uid } from "./lib/store";
import type { AppState, Exam, Session, TimerLink, Track } from "./lib/types";
import { minutesToday } from "./lib/time";
import { advanceChapterOnSession } from "./lib/syllabus";
import { IconBuilding, IconCalendar, IconHome, IconSettings, IconTimer } from "./components/Icons";
import { LogoMark, Wordmark } from "./components/Logo";
import { AddExamSheet } from "./components/AddExamSheet";
import { Onboarding } from "./screens/Onboarding";
import { HomeScreen } from "./screens/Home";
import { ExamsScreen } from "./screens/Exams";
import { ExamDetailScreen } from "./screens/ExamDetail";
import { TimerScreen } from "./screens/Timer";
import { SettingsScreen } from "./screens/Settings";
import { CollegeScreen } from "./screens/College";

export type Page = "home" | "exams" | "college" | "exam" | "timer" | "settings";
export type Go = (page: Page, examId?: string) => void;

type View = { page: Page; examId?: string };
const PAGES: Page[] = ["home", "exams", "college", "timer", "settings"];

function parseHash(): View {
  const h = window.location.hash.replace(/^#\/?/, "");
  const [page, ...rest] = h.split("/");
  if (page === "exam" && rest[0]) return { page: "exam", examId: decodeURIComponent(rest.join("/")) };
  if ((PAGES as string[]).includes(page)) return { page: page as Page };
  return { page: "home" };
}

function newExam(name: string, date: string, subjectNames: string[]): Exam {
  return {
    id: uid(),
    name: name.trim(),
    date,
    createdAt: Date.now(),
    subjects: subjectNames.map((n) => ({ id: uid(), name: n, chapters: [] })),
    expenses: [],
    expensesEnabled: false,
  };
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [view, setView] = useState<View>(() => parseHash());
  const [now, setNow] = useState<number>(() => Date.now());
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [focusLink, setFocusLink] = useState<TimerLink | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onHash = () => setView(parseHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Each screen starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view.page, view.examId]);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 3400);
  }, []);

  const go = useCallback<Go>((page, examId) => {
    window.location.hash = page === "exam" && examId ? "#/exam/" + encodeURIComponent(examId) : "#/" + page;
  }, []);

  const openFocusFor = useCallback(
    (link: TimerLink) => {
      setFocusLink(link);
      go("timer");
    },
    [go],
  );

  // Auto-complete timers whose deadline has passed (also catches up after reload/close).
  useEffect(() => {
    const t = state.timer;
    if (!t || t.status !== "running" || now < t.endAt) return;
    const minutes = Math.max(1, Math.round(t.durationSec / 60));

    // Will this session move its tagged chapter from Not started → Learning?
    const exam = t.examId ? state.exams.find((e) => e.id === t.examId) : undefined;
    const subject = exam && t.subjectId ? exam.subjects.find((s) => s.id === t.subjectId) : undefined;
    const chapter = subject && t.chapterId ? subject.chapters.find((c) => c.id === t.chapterId) : undefined;
    const startsChapter = chapter?.status === "todo";

    setState((prev) => {
      const cur = prev.timer;
      if (!cur || cur.status !== "running" || cur.endAt > now) return prev;
      const session: Session = {
        id: uid(),
        startedAt: cur.startedAt,
        endedAt: cur.endAt,
        minutes,
        examId: cur.examId ?? null,
        subjectId: cur.subjectId ?? null,
        chapterId: cur.chapterId ?? null,
        goal: cur.goal,
      };
      return {
        ...prev,
        timer: null,
        exams: advanceChapterOnSession(prev.exams, cur),
        sessions: [...prev.sessions, session],
      };
    });
    toast(
      startsChapter
        ? `Focus session complete — ${minutes} min logged · chapter moved to Learning`
        : `Focus session complete — ${minutes} min logged`,
    );
  }, [now, state.timer, state.exams, toast]);

  const startTimer = useCallback((durationSec: number, link?: TimerLink) => {
    const t = Date.now();
    setState((s) => ({
      ...s,
      timer: {
        status: "running",
        durationSec,
        startedAt: t,
        endAt: t + durationSec * 1000,
        examId: link?.examId ?? null,
        subjectId: link?.subjectId ?? null,
        chapterId: link?.chapterId ?? null,
        goal: link?.goal,
      },
    }));
    setNow(t);
  }, []);

  const pauseTimer = useCallback(() => {
    setState((s) => {
      const t = s.timer;
      if (!t || t.status !== "running") return s;
      return {
        ...s,
        timer: {
          status: "paused",
          durationSec: t.durationSec,
          startedAt: t.startedAt,
          pausedAt: Date.now(),
          remainingMs: Math.max(0, t.endAt - Date.now()),
          examId: t.examId ?? null,
          subjectId: t.subjectId ?? null,
          chapterId: t.chapterId ?? null,
          goal: t.goal,
        },
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    setState((s) => {
      const t = s.timer;
      if (!t || t.status !== "paused") return s;
      return {
        ...s,
        timer: {
          status: "running",
          durationSec: t.durationSec,
          startedAt: t.startedAt,
          endAt: Date.now() + t.remainingMs,
          examId: t.examId ?? null,
          subjectId: t.subjectId ?? null,
          chapterId: t.chapterId ?? null,
          goal: t.goal,
        },
      };
    });
  }, []);

  const resetTimer = useCallback(() => setState((s) => ({ ...s, timer: null })), []);

  const addExam = useCallback(
    (name: string, date: string, subjects: string[]) => {
      setState((s) => ({ ...s, exams: [...s.exams, newExam(name, date, subjects)] }));
      toast("Exam added");
    },
    [toast],
  );

  const updateExam = useCallback((examId: string, fn: (exam: Exam) => Exam) => {
    setState((s) => ({ ...s, exams: s.exams.map((e) => (e.id === examId ? fn(e) : e)) }));
  }, []);

  const deleteExam = useCallback(
    (id: string) => {
      setState((s) => ({ ...s, exams: s.exams.filter((e) => e.id !== id) }));
      toast("Exam removed");
    },
    [toast],
  );

  const setName = useCallback(
    (name: string) => {
      setState((s) => ({ ...s, profile: { ...s.profile, name: name.trim() } }));
      toast("Name saved");
    },
    [toast],
  );

  const setTrack = useCallback(
    (track: Track) => {
      setState((s) => ({ ...s, track }));
      toast("Study track updated");
    },
    [toast],
  );

  const finishOnboarding = useCallback(
    (name: string, track: Track, first: { name: string; date: string; subjects: string[] } | null) => {
      setState((s) => ({
        ...s,
        onboarded: true,
        track,
        profile: { ...s.profile, name: name.trim() },
        exams: first ? [...s.exams, newExam(first.name, first.date, first.subjects)] : s.exams,
      }));
      go("home");
    },
    [go],
  );

  const importState = useCallback(
    (data: unknown) => {
      setState((s) => {
        const clean = sanitizeState(data);
        return {
          ...clean,
          onboarded: true,
          profile: { name: clean.profile.name || s.profile.name },
        };
      });
      setFocusLink(null);
      toast("Backup imported");
    },
    [toast],
  );

  const resetAll = useCallback(() => {
    setState(defaultState());
    setSheetOpen(false);
    setFocusLink(null);
    go("home");
    toast("All data reset");
  }, [go, toast]);

  if (!state.onboarded) return <Onboarding onDone={finishOnboarding} />;

  const nav: { id: Page; label: string; icon: ReactNode }[] = [
    { id: "home", label: "Home", icon: <IconHome size={22} /> },
    { id: "exams", label: "Exams", icon: <IconCalendar size={22} /> },
    { id: "college", label: "College", icon: <IconBuilding size={22} /> },
    { id: "timer", label: "Focus", icon: <IconTimer size={22} /> },
    { id: "settings", label: "Settings", icon: <IconSettings size={22} /> },
  ];
  const activeNav: Page = view.page === "exam" ? "exams" : view.page;
  const detailExam = view.page === "exam" ? state.exams.find((e) => e.id === view.examId) : undefined;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <LogoMark size={36} />
          <Wordmark />
        </div>
        <nav className="side-nav" aria-label="Primary">
          {nav.map((n) => (
            <button
              key={n.id}
              className={"side-item" + (activeNav === n.id ? " active" : "")}
              aria-current={activeNav === n.id ? "page" : undefined}
              onClick={() => go(n.id)}
            >
              {n.icon}
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">v0.2.0 · Focus, counted.</div>
      </aside>

      <main className="main">
        <div className="mobile-topbar">
          <div className="brand">
            <LogoMark size={30} />
            <Wordmark />
          </div>
          <span className="mobile-streak">{minutesToday(state.sessions, now)} min today</span>
        </div>
        <div className="content">
          {view.page === "home" && (
            <HomeScreen state={state} now={now} go={go} openAddExam={() => setSheetOpen(true)} openFocusFor={openFocusFor} />
          )}
          {view.page === "exams" && (
            <ExamsScreen
              state={state}
              now={now}
              onDelete={deleteExam}
              openAddExam={() => setSheetOpen(true)}
              openExam={(id) => go("exam", id)}
            />
          )}
          {view.page === "college" && <CollegeScreen addExam={addExam} toast={toast} />}
          {view.page === "exam" && (
            <ExamDetailScreen exam={detailExam} now={now} go={go} onUpdate={updateExam} />
          )}
          {view.page === "timer" && (
            <TimerScreen
              state={state}
              now={now}
              startTimer={startTimer}
              pauseTimer={pauseTimer}
              resumeTimer={resumeTimer}
              resetTimer={resetTimer}
              initialLink={focusLink}
              onLinkConsumed={() => setFocusLink(null)}
            />
          )}
          {view.page === "settings" && (
            <SettingsScreen
              state={state}
              setName={setName}
              setTrack={setTrack}
              importState={importState}
              resetAll={resetAll}
              toast={toast}
            />
          )}
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Primary">
        {nav.map((n) => (
          <button
            key={n.id}
            className={"nav-item" + (activeNav === n.id ? " active" : "")}
            aria-current={activeNav === n.id ? "page" : undefined}
            onClick={() => go(n.id)}
          >
            {n.icon}
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      {sheetOpen && (
        <AddExamSheet
          track={state.track}
          onClose={() => setSheetOpen(false)}
          onSave={(name, date, subjects) => {
            addExam(name, date, subjects);
            setSheetOpen(false);
          }}
        />
      )}
      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
