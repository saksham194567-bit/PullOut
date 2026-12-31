import { useState } from "react";
import { LogoMark, Wordmark } from "../components/Logo";
import { IconArrowRight, IconCheck, IconPlus } from "../components/Icons";
import { PRESETS, presetsForTrack } from "../lib/presets";
import type { Preset } from "../lib/presets";
import { TRACKS, trackInfo } from "../lib/tracks";
import type { Track } from "../lib/types";

export type FirstExam = { name: string; date: string; subjects: string[] };

type Props = {
  onDone: (name: string, track: Track, firstExam: FirstExam | null) => void;
};

export function Onboarding({ onDone }: Props) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [track, setTrack] = useState<Track | null>(null);
  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [presetName, setPresetName] = useState<string | null>(null);
  const [error, setError] = useState("");
  const minDate = new Date();
  const minDateISO = `${minDate.getFullYear()}-${String(minDate.getMonth() + 1).padStart(2, "0")}-${String(minDate.getDate()).padStart(2, "0")}`;

  const activeTrack: Track = track ?? "other";
  const presets = presetsForTrack(activeTrack);

  const subjectsFor = (): string[] => {
    const preset = PRESETS.find((p) => p.name === presetName);
    return preset ? [...preset.subjects] : [...trackInfo(activeTrack).subjects];
  };

  const finish = (withExam: boolean) => {
    const first =
      withExam && examName.trim() && examDate
        ? { name: examName.trim(), date: examDate, subjects: subjectsFor() }
        : null;
    onDone(name, activeTrack, first);
  };

  const pickPreset = (p: Preset) => {
    setExamName(p.name);
    setExamDate(p.date);
    setPresetName(p.name);
    setError("");
  };

  const addFromStep2 = () => {
    if (!examName.trim()) {
      setError("Give the exam a name — or skip for now.");
      return;
    }
    if (!examDate) {
      setError("Pick the exam date — or skip for now.");
      return;
    }
    if (new Date(examDate + "T00:00:00").getTime() < new Date(minDateISO + "T00:00:00").getTime()) {
      setError("Pick a date in the future.");
      return;
    }
    setError("");
    setStep(2);
  };

  const chosenSubjects = subjectsFor();
  const hasExam = Boolean(examName.trim() && examDate);

  return (
    <div className="onboard">
      <div className="onboard-top">
        <div className="brand">
          <LogoMark size={32} />
          <Wordmark />
        </div>
        {step < 2 && (
          <button className="btn btn-quiet" onClick={() => finish(false)}>
            Skip
          </button>
        )}
      </div>

      <div className="steps" aria-label={`Step ${step + 1} of 3`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={"step-dot" + (i === step ? " active" : i < step ? " done" : "")} />
        ))}
      </div>

      {step === 0 && (
        <div className="onboard-body">
          <p className="eyebrow">Welcome to PullOut · Step 1 of 3</p>
          <h1 className="onboard-title">Focus, counted.</h1>
          <p className="lede">
            Exam countdowns, a syllabus you can tick off, exam expenses and a timer that never loses time — all in one
            calm place.
          </p>
          <div className="field">
            <label htmlFor="ob-name">
              What should we call you? <span className="optional">(optional)</span>
            </label>
            <input
              id="ob-name"
              className="input"
              type="text"
              maxLength={24}
              placeholder="Your first name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="field">
            <span className="field-label" id="ob-track-label">
              What are you preparing for? <span className="optional">(optional)</span>
            </span>
            <div className="track-grid" role="group" aria-labelledby="ob-track-label">
              {TRACKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={"track-chip" + (track === t.id ? " active" : "")}
                  aria-pressed={track === t.id}
                  onClick={() => {
                    setTrack(t.id);
                    setPresetName(null);
                  }}
                >
                  <span className="track-name">{t.label}</span>
                  <span className="track-hint">{t.hint}</span>
                </button>
              ))}
            </div>
            <p className="field-hint">Sets up matching subjects and exam templates. You can change everything later.</p>
          </div>
          <div className="onboard-actions">
            <button className="btn btn-primary btn-lg btn-block" onClick={() => setStep(1)}>
              Continue <IconArrowRight size={18} />
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="onboard-body">
          <p className="eyebrow">Step 2 of 3</p>
          <h1 className="onboard-title">What's your next exam?</h1>
          <p className="lede">
            Pick a template and we'll add the usual subjects — or type your own. Every subject and chapter stays editable.
          </p>
          <div className="chips" role="group" aria-label="Exam templates">
            {presets.map((p) => (
              <button
                key={p.name}
                type="button"
                className={"chip" + (presetName === p.name ? " active" : "")}
                onClick={() => pickPreset(p)}
              >
                {p.name}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="ob-exam-name">Exam name</label>
            <input
              id="ob-exam-name"
              className="input"
              type="text"
              maxLength={48}
              placeholder="e.g. JEE Main 2027"
              value={examName}
              onChange={(e) => {
                setExamName(e.target.value);
                setPresetName(null);
                setError("");
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="ob-exam-date">Exam date</label>
            <input
              id="ob-exam-date"
              className="input"
              type="date"
              min={minDateISO}
              value={examDate}
              onChange={(e) => {
                setExamDate(e.target.value);
                setError("");
              }}
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="onboard-actions">
            <button className="btn btn-primary btn-lg btn-block" onClick={addFromStep2}>
              <IconPlus size={18} /> Add exam &amp; continue
            </button>
            <button
              className="btn btn-ghost btn-block"
              onClick={() => {
                setError("");
                setExamName("");
                setExamDate("");
                setPresetName(null);
                setStep(2);
              }}
            >
              I'll add it later
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="onboard-body">
          <p className="eyebrow">Step 3 of 3</p>
          <h1 className="onboard-title">You're all set.</h1>
          <p className="lede">
            {hasExam ? "Your first countdown is ready." : "You can add exams whenever you're ready."}
          </p>
          <ul className="check-list">
            <li>
              <IconCheck size={18} />
              <span>
                {hasExam
                  ? `${examName.trim()} · ${new Date(examDate + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                  : "No exam added yet — add one anytime"}
              </span>
            </li>
            {hasExam && chosenSubjects.length > 0 && (
              <li>
                <IconCheck size={18} />
                <span>{chosenSubjects.join(", ")} ready as subjects — add chapters anytime</span>
              </li>
            )}
            <li>
              <IconCheck size={18} />
              <span>Readiness score and Today's top 3 update as you tick off chapters</span>
            </li>
            <li>
              <IconCheck size={18} />
              <span>Deadline-based timer that survives closing the app</span>
            </li>
          </ul>
          <div className="onboard-actions">
            <button className="btn btn-primary btn-lg btn-block" onClick={() => finish(true)}>
              Start focusing <IconArrowRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
