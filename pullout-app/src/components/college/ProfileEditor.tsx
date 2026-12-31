import { useEffect, useState } from "react";
import {
  emptyRecord,
  formatShortDate,
  normalizeRecord,
  requireCloud,
  type CertItem,
  type ProjectItem,
  type SgpaItem,
  type SkillItem,
  type StudentRecord,
} from "../../lib/cloud";
import { IconPlus, IconTrash } from "../Icons";

type Props = {
  userId: string;
  defaults?: { branch?: string | null; semester?: string | null; roll_no?: string | null };
  onSaved?: (record: StudentRecord) => void;
  toast: (msg: string) => void;
};

const LEVELS = ["1 · Beginner", "2 · Basic", "3 · Comfortable", "4 · Strong", "5 · Expert"];

export function ProfileEditor({ userId, defaults, onSaved, toast }: Props) {
  const [record, setRecord] = useState<StudentRecord>(() => ({
    ...emptyRecord(userId),
    branch: defaults?.branch ?? "",
    semester: defaults?.semester ?? "",
    roll_no: defaults?.roll_no ?? "",
  }));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const sb = requireCloud();
        const { data, error: err } = await sb.from("student_records").select("*").eq("user_id", userId).maybeSingle();
        if (err) throw err;
        if (!active) return;
        if (data) {
          const rec = normalizeRecord(data as StudentRecord);
          setRecord({
            ...rec,
            branch: rec.branch || defaults?.branch || "",
            semester: rec.semester || defaults?.semester || "",
            roll_no: rec.roll_no || defaults?.roll_no || "",
          });
          setSavedAt(rec.updated_at);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load your card");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const update = <K extends keyof StudentRecord>(key: K, value: StudentRecord[K]) => {
    setRecord((r) => ({ ...r, [key]: value }));
    setError("");
  };

  const addSgpa = () => update("sgpa", [...record.sgpa, { semester: String(record.sgpa.length + 1), sgpa: 0 } as SgpaItem]);
  const addSkill = () => update("skills", [...record.skills, { name: "", level: 2 } as SkillItem]);
  const addProject = () => update("projects", [...record.projects, { title: "", description: "", link: "" } as ProjectItem]);
  const addCert = () => update("certifications", [...record.certifications, { name: "", issuer: "", year: "" } as CertItem]);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const sb = requireCloud();
      const clean: Record<string, unknown> = {
        user_id: userId,
        branch: record.branch.trim(),
        semester: record.semester.trim(),
        roll_no: record.roll_no.trim(),
        cgpa: record.cgpa === null || Number.isNaN(record.cgpa) ? null : Number(record.cgpa),
        bio: record.bio.trim(),
        sgpa: record.sgpa
          .filter((s) => s.semester.trim() && Number.isFinite(Number(s.sgpa)))
          .map((s) => ({ semester: s.semester.trim(), sgpa: Number(s.sgpa) })),
        skills: record.skills.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim(), level: Number(s.level) || 1 })),
        projects: record.projects
          .filter((p) => p.title.trim())
          .map((p) => ({ title: p.title.trim(), description: p.description.trim(), link: p.link.trim() })),
        certifications: record.certifications
          .filter((c) => c.name.trim())
          .map((c) => ({ name: c.name.trim(), issuer: c.issuer.trim(), year: c.year.trim() })),
        updated_at: new Date().toISOString(),
      };
      if (clean.cgpa !== null && (Number(clean.cgpa) < 0 || Number(clean.cgpa) > 10)) {
        throw new Error("CGPA must be between 0 and 10");
      }
      const { data, error: err } = await sb
        .from("student_records")
        .upsert(clean, { onConflict: "user_id" })
        .select()
        .single();
      if (err) throw err;
      const saved = normalizeRecord(data as StudentRecord);
      setRecord(saved);
      setSavedAt(saved.updated_at);
      toast("Your student card is saved");
      onSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your card");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className="card">
        <p className="muted">Loading your student card…</p>
      </section>
    );
  }

  return (
    <section className="card ws-profile">
      <div className="ws-section-head">
        <div>
          <h3>My student card</h3>
          <p className="muted small">
            Only you and your department admins (HOD / Dean) can see this. It powers your skill card and roadmap.
          </p>
        </div>
        {savedAt && <span className="pill">Saved {formatShortDate(savedAt.slice(0, 10))}</span>}
      </div>

      <div className="ws-form-grid">
        <div className="field">
          <label htmlFor="rec-branch">Branch</label>
          <input
            id="rec-branch"
            className="input"
            value={record.branch}
            placeholder="CSE"
            onChange={(e) => update("branch", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="rec-sem">Semester</label>
          <input
            id="rec-sem"
            className="input"
            value={record.semester}
            placeholder="5"
            onChange={(e) => update("semester", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="rec-roll">Roll number</label>
          <input
            id="rec-roll"
            className="input"
            value={record.roll_no}
            placeholder="e.g. 2023CSE045"
            onChange={(e) => update("roll_no", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="rec-cgpa">CGPA</label>
          <input
            id="rec-cgpa"
            className="input"
            type="number"
            min={0}
            max={10}
            step={0.01}
            placeholder="8.20"
            value={record.cgpa ?? ""}
            onChange={(e) => update("cgpa", e.target.value === "" ? null : Number(e.target.value))}
          />
        </div>
      </div>
      <div className="field">
        <label htmlFor="rec-bio">About / goal</label>
        <textarea
          id="rec-bio"
          className="input ws-textarea"
          rows={2}
          maxLength={240}
          placeholder="e.g. Aiming for a backend internship in 2027"
          value={record.bio}
          onChange={(e) => update("bio", e.target.value)}
        />
      </div>

      <div className="ws-repeater">
        <div className="ws-repeater-head">
          <h4>SGPA by semester</h4>
          <button type="button" className="btn btn-ghost btn-sm" onClick={addSgpa}>
            <IconPlus size={15} /> Add SGPA
          </button>
        </div>
        {record.sgpa.length === 0 && <p className="muted small">No SGPA added yet.</p>}
        {record.sgpa.map((row, idx) => (
          <div className="ws-row-inline" key={idx}>
            <input
              className="input"
              placeholder="Sem"
              aria-label="Semester"
              value={row.semester}
              onChange={(e) => {
                const next = [...record.sgpa];
                next[idx] = { ...row, semester: e.target.value };
                update("sgpa", next);
              }}
            />
            <input
              className="input"
              type="number"
              min={0}
              max={10}
              step={0.01}
              placeholder="SGPA"
              aria-label="SGPA"
              value={row.sgpa || ""}
              onChange={(e) => {
                const next = [...record.sgpa];
                next[idx] = { ...row, sgpa: Number(e.target.value) };
                update("sgpa", next);
              }}
            />
            <button
              type="button"
              className="icon-btn icon-btn-sm icon-btn-quiet"
              aria-label="Remove SGPA row"
              onClick={() => update("sgpa", record.sgpa.filter((_, i) => i !== idx))}
            >
              <IconTrash size={16} />
            </button>
          </div>
        ))}
      </div>

      <div className="ws-repeater">
        <div className="ws-repeater-head">
          <h4>Skills</h4>
          <button type="button" className="btn btn-ghost btn-sm" onClick={addSkill}>
            <IconPlus size={15} /> Add skill
          </button>
        </div>
        {record.skills.length === 0 && <p className="muted small">Add languages, frameworks and tools you know.</p>}
        {record.skills.map((row, idx) => (
          <div className="ws-row-inline" key={idx}>
            <input
              className="input"
              placeholder="e.g. React"
              aria-label="Skill name"
              value={row.name}
              onChange={(e) => {
                const next = [...record.skills];
                next[idx] = { ...row, name: e.target.value };
                update("skills", next);
              }}
            />
            <select
              className="input ws-level-select"
              aria-label="Skill level"
              value={row.level}
              onChange={(e) => {
                const next = [...record.skills];
                next[idx] = { ...row, level: Number(e.target.value) };
                update("skills", next);
              }}
            >
              {LEVELS.map((label, i) => (
                <option key={label} value={i + 1}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="icon-btn icon-btn-sm icon-btn-quiet"
              aria-label="Remove skill"
              onClick={() => update("skills", record.skills.filter((_, i) => i !== idx))}
            >
              <IconTrash size={16} />
            </button>
          </div>
        ))}
      </div>

      <div className="ws-repeater">
        <div className="ws-repeater-head">
          <h4>Projects</h4>
          <button type="button" className="btn btn-ghost btn-sm" onClick={addProject}>
            <IconPlus size={15} /> Add project
          </button>
        </div>
        {record.projects.length === 0 && <p className="muted small">Show what you have built — even small ones count.</p>}
        {record.projects.map((row, idx) => (
          <div className="ws-row-card" key={idx}>
            <div className="ws-row-inline">
              <input
                className="input"
                placeholder="Project title"
                aria-label="Project title"
                value={row.title}
                onChange={(e) => {
                  const next = [...record.projects];
                  next[idx] = { ...row, title: e.target.value };
                  update("projects", next);
                }}
              />
              <button
                type="button"
                className="icon-btn icon-btn-sm icon-btn-quiet"
                aria-label="Remove project"
                onClick={() => update("projects", record.projects.filter((_, i) => i !== idx))}
              >
                <IconTrash size={16} />
              </button>
            </div>
            <input
              className="input"
              placeholder="Description"
              aria-label="Project description"
              value={row.description}
              onChange={(e) => {
                const next = [...record.projects];
                next[idx] = { ...row, description: e.target.value };
                update("projects", next);
              }}
            />
            <input
              className="input"
              placeholder="Link (GitHub / live demo)"
              aria-label="Project link"
              value={row.link}
              onChange={(e) => {
                const next = [...record.projects];
                next[idx] = { ...row, link: e.target.value };
                update("projects", next);
              }}
            />
          </div>
        ))}
      </div>

      <div className="ws-repeater">
        <div className="ws-repeater-head">
          <h4>Certifications</h4>
          <button type="button" className="btn btn-ghost btn-sm" onClick={addCert}>
            <IconPlus size={15} /> Add certificate
          </button>
        </div>
        {record.certifications.length === 0 && <p className="muted small">Courses and certifications you have completed.</p>}
        {record.certifications.map((row, idx) => (
          <div className="ws-row-inline ws-cert-row" key={idx}>
            <input
              className="input"
              placeholder="Certificate"
              aria-label="Certificate name"
              value={row.name}
              onChange={(e) => {
                const next = [...record.certifications];
                next[idx] = { ...row, name: e.target.value };
                update("certifications", next);
              }}
            />
            <input
              className="input"
              placeholder="Issuer"
              aria-label="Issuer"
              value={row.issuer}
              onChange={(e) => {
                const next = [...record.certifications];
                next[idx] = { ...row, issuer: e.target.value };
                update("certifications", next);
              }}
            />
            <input
              className="input ws-year"
              placeholder="Year"
              aria-label="Year"
              value={row.year}
              onChange={(e) => {
                const next = [...record.certifications];
                next[idx] = { ...row, year: e.target.value };
                update("certifications", next);
              }}
            />
            <button
              type="button"
              className="icon-btn icon-btn-sm icon-btn-quiet"
              aria-label="Remove certification"
              onClick={() => update("certifications", record.certifications.filter((_, i) => i !== idx))}
            >
              <IconTrash size={16} />
            </button>
          </div>
        ))}
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary btn-block" onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save student card"}
      </button>
    </section>
  );
}
