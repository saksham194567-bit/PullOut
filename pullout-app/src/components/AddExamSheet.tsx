import { useState } from "react";
import type { FormEvent } from "react";
import { IconPlus, IconX } from "./Icons";
import { presetsForTrack } from "../lib/presets";
import type { Preset } from "../lib/presets";
import { trackInfo } from "../lib/tracks";
import type { Track } from "../lib/types";
import { todayISO } from "../lib/time";

type Props = {
  track: Track;
  onClose: () => void;
  onSave: (name: string, date: string, subjects: string[]) => void;
};

export function AddExamSheet({ track, onClose, onSave }: Props) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [presetName, setPresetName] = useState<string | null>(null);
  const [error, setError] = useState("");
  const minDate = todayISO();
  const presets = presetsForTrack(track);

  const pickPreset = (p: Preset) => {
    setName(p.name);
    setDate(p.date);
    setPresetName(p.name);
    setError("");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give the exam a name.");
      return;
    }
    if (!date) {
      setError("Pick the exam date.");
      return;
    }
    if (new Date(date + "T00:00:00").getTime() < new Date(minDate + "T00:00:00").getTime()) {
      setError("Pick a date in the future.");
      return;
    }
    const preset = presets.find((p) => p.name === presetName);
    const subjects = preset ? [...preset.subjects] : [...trackInfo(track).subjects];
    onSave(name.trim(), date, subjects);
  };

  const subjects = (() => {
    const preset = presets.find((p) => p.name === presetName);
    return preset ? preset.subjects : trackInfo(track).subjects;
  })();

  return (
    <div
      className="sheet-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-exam-title"
        onSubmit={submit}
        noValidate
      >
        <div className="sheet-head">
          <h2 id="add-exam-title">Add an exam</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <IconX size={20} />
          </button>
        </div>
        <p className="muted small">Pick a template or make it your own.</p>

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
          <label htmlFor="exam-name">Exam name</label>
          <input
            id="exam-name"
            className="input"
            type="text"
            maxLength={48}
            placeholder="e.g. JEE Main 2027"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setPresetName(null);
              setError("");
            }}
            autoFocus
          />
        </div>
        <div className="field">
          <label htmlFor="exam-date">Exam date</label>
          <input
            id="exam-date"
            className="input"
            type="date"
            min={minDate}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setError("");
            }}
          />
        </div>

        {subjects.length > 0 && (
          <p className="field-hint sheet-hint">
            Adds these subjects, chapters empty: {subjects.join(", ")}
          </p>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-primary btn-block btn-lg" type="submit">
          <IconPlus size={20} /> Add exam
        </button>
      </form>
    </div>
  );
}
