import { useRef, useState } from "react";
import type { AppState, Track } from "../lib/types";
import { TRACKS } from "../lib/tracks";
import { LogoMark, Wordmark } from "../components/Logo";
import { dayKey } from "../lib/time";
import { IconDownload, IconTrash, IconUpload } from "../components/Icons";

type Props = {
  state: AppState;
  setName: (n: string) => void;
  setTrack: (t: Track) => void;
  importState: (data: unknown) => void;
  resetAll: () => void;
  toast: (m: string) => void;
};

export function SettingsScreen({ state, setName, setTrack, importState, resetAll, toast }: Props) {
  const [name, setNameLocal] = useState(state.profile.name);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pullout-backup-${dayKey(Date.now())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Backup exported");
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const ok =
        data &&
        typeof data === "object" &&
        Array.isArray((data as any).exams) &&
        Array.isArray((data as any).sessions);
      if (!ok) throw new Error("invalid");
      importState(data);
    } catch {
      toast("That file isn't a PullOut backup");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const totalMinutes = state.sessions.reduce((a, s) => a + s.minutes, 0);
  const totalChapters = state.exams.reduce(
    (a, e) => a + e.subjects.reduce((b, s) => b + s.chapters.length, 0),
    0,
  );

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Your account</p>
          <h1 className="page-title">Settings</h1>
        </div>
      </header>

      <section className="card">
        <h3>Profile</h3>
        <div className="field">
          <label htmlFor="profile-name">What should we call you?</label>
          <div className="inline-form">
            <input
              id="profile-name"
              className="input"
              type="text"
              maxLength={24}
              placeholder="Your first name"
              value={name}
              onChange={(e) => setNameLocal(e.target.value)}
            />
            <button className="btn btn-primary" onClick={() => setName(name)}>
              Save
            </button>
          </div>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <span className="field-label" id="settings-track-label">
            What are you preparing for?
          </span>
          <div className="chips track-row" role="group" aria-labelledby="settings-track-label">
            {TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                className="chip"
                aria-pressed={state.track === t.id}
                onClick={() => setTrack(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="field-hint">New exams use this to suggest subjects and templates.</p>
        </div>
      </section>

      <section className="card">
        <h3>Your data</h3>
        <p className="muted small">
          Stored on this device. Export a backup whenever you like — it's one JSON file with your exams, syllabus,
          expenses, sessions and timer.
        </p>
        <div className="data-summary">
          <span>
            <b>{state.exams.length}</b> exams
          </span>
          <span>
            <b>{totalChapters}</b> chapters
          </span>
          <span>
            <b>{state.sessions.length}</b> sessions
          </span>
          <span>
            <b>{totalMinutes}</b> minutes
          </span>
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost grow" onClick={exportData}>
            <IconDownload size={18} /> Export backup
          </button>
          <button className="btn btn-ghost grow" onClick={() => fileRef.current?.click()}>
            <IconUpload size={18} /> Import backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </div>
        <button
          className="btn btn-danger btn-block btn-sm"
          style={{ marginTop: 12 }}
          onClick={() => {
            if (window.confirm("Reset all PullOut data? This can't be undone.")) resetAll();
          }}
        >
          <IconTrash size={16} /> Reset everything
        </button>
      </section>

      <section className="card about">
        <LogoMark size={44} />
        <div>
          <div className="about-name">
            <Wordmark />
          </div>
          <p className="muted small">Version 0.2.0 · Focus, counted.</p>
        </div>
      </section>
    </div>
  );
}
