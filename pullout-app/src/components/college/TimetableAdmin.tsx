import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  formatShortDate,
  formatTime12,
  requireCloud,
  type ParsedEntry,
  type ParsedTimetable,
  type TimetableBatch,
  type TimetableEntry,
  type Workspace,
} from "../../lib/cloud";
import { todayISO } from "../../lib/time";
import { IconPlus, IconRefresh, IconTrash, IconUpload, IconX } from "../Icons";

type Toast = (msg: string) => void;

async function edgeErrorMessage(error: unknown): Promise<string> {
  const anyErr = error as { message?: string; context?: Response };
  const ctx = anyErr?.context;
  if (ctx && typeof ctx.json === "function") {
    try {
      const body = await ctx.json();
      if (body?.error) return String(body.error);
    } catch {
      /* ignore */
    }
  }
  return anyErr?.message || "Request failed";
}

async function sendPublishAlerts(batchId: string): Promise<{ ok: boolean; message: string }> {
  try {
    const sb = requireCloud();
    const { data, error } = await sb.functions.invoke("notify-publish", { body: { batch_id: batchId } });
    if (error) return { ok: false, message: await edgeErrorMessage(error) };
    if (data?.error) return { ok: false, message: String(data.error) };
    const notified = Number(data?.notified ?? 0);
    const pushed = Number(data?.pushed ?? 0);
    return {
      ok: true,
      message: `${notified} student${notified === 1 ? "" : "s"} notified${pushed > 0 ? ` · ${pushed} phone alert${pushed === 1 ? "" : "s"}` : ""}`,
    };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Could not send alerts" };
  }
}

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------
type DraftEntry = ParsedEntry & { key: string };

type Draft = {
  id?: string;
  title: string;
  notes: string;
  source: "manual" | "pdf";
  source_file_path: string | null;
  entries: DraftEntry[];
  warnings: string[];
};

function newKey(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

type EditorProps = {
  workspace: Workspace;
  user: User;
  initial: Draft;
  suggestedBranch: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  toast: Toast;
};

function TimetableEditor({ workspace, user, initial, suggestedBranch, onClose, onSaved, toast }: EditorProps) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const addRow = () => {
    const last = draft.entries[draft.entries.length - 1];
    const row: DraftEntry = {
      key: newKey(),
      subject_code: "",
      subject_name: "",
      exam_date: todayISO(),
      start_time: null,
      end_time: null,
      branch: last?.branch || suggestedBranch,
      semester: last?.semester || "",
      venue: "",
    };
    setDraft((d) => ({ ...d, entries: [...d.entries, row] }));
    setError("");
  };

  const updateEntry = (key: string, patch: Partial<ParsedEntry>) => {
    setDraft((d) => ({
      ...d,
      entries: d.entries.map((e) => (e.key === key ? { ...e, ...patch } : e)),
    }));
    setError("");
  };

  const removeEntry = (key: string) => {
    setDraft((d) => ({ ...d, entries: d.entries.filter((e) => e.key !== key) }));
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setInfo("");
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setError("Please choose a PDF file.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError("PDF is larger than 12 MB.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setUploading(true);
    try {
      const sb = requireCloud();
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${workspace.id}/${Date.now()}-${safe}`;
      const up = await sb.storage.from("timetables").upload(path, file, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (up.error) throw up.error;

      const inv = await sb.functions.invoke("parse-timetable", {
        body: { workspace_id: workspace.id, file_path: path, file_name: file.name },
      });
      if (inv.error) throw new Error(await edgeErrorMessage(inv.error));
      const parsed = inv.data as ParsedTimetable;
      if (!parsed || parsed.error) throw new Error(parsed?.error || "Could not read the PDF");

      const parsedRows: DraftEntry[] = (parsed.entries ?? []).map((e) => ({
        ...e,
        key: newKey(),
        branch: e.branch || suggestedBranch,
        semester: e.semester || parsed.semester || "",
      }));

      setDraft((d) => ({
        ...d,
        title: d.title.trim() ? d.title : parsed.title || d.title,
        source: "pdf",
        source_file_path: path,
        warnings: parsed.warnings ?? [],
        entries: [...d.entries, ...parsedRows],
      }));

      if (parsed.needs_ocr) {
        setInfo("Scanned PDF detected — automatic reading was not possible. Source PDF saved; add the rows below.");
      } else if (parsedRows.length === 0) {
        setInfo("The PDF was read but no rows were detected. Add them manually below.");
      } else {
        setInfo(
          `Extracted ${parsedRows.length} row${parsedRows.length === 1 ? "" : "s"} ${parsed.method === "ocr" ? "using OCR" : "from the PDF text"}. Review every row before publishing.`,
        );
      }
    } catch (err) {
      setError(await edgeErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const validate = (): string | null => {
    if (draft.title.trim().length < 2) return "Give this timetable a title.";
    if (draft.entries.length === 0) return "Add at least one paper — manually or by uploading a PDF.";
    for (let i = 0; i < draft.entries.length; i++) {
      const e = draft.entries[i];
      if (!e.subject_name.trim()) return `Row ${i + 1}: add the subject name.`;
      if (!e.exam_date) return `Row ${i + 1}: pick the exam date.`;
    }
    return null;
  };

  const persist = async (publish: boolean) => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const sb = requireCloud();
      let batchId = draft.id;
      const base = {
        workspace_id: workspace.id,
        title: draft.title.trim(),
        notes: draft.notes.trim(),
        source: draft.source,
        source_file_path: draft.source === "pdf" ? draft.source_file_path : null,
      };

      if (!batchId) {
        const { data, error: insertErr } = await sb
          .from("timetable_batches")
          .insert({ ...base, status: "draft", created_by: user.id })
          .select()
          .single();
        if (insertErr) throw insertErr;
        batchId = data.id as string;
      } else {
        const { error: updateErr } = await sb.from("timetable_batches").update(base).eq("id", batchId);
        if (updateErr) throw updateErr;
      }

      const { error: delErr } = await sb.from("timetable_entries").delete().eq("batch_id", batchId);
      if (delErr) throw delErr;

      const rows = draft.entries.map((e, idx) => ({
        batch_id: batchId,
        workspace_id: workspace.id,
        subject_code: e.subject_code.trim(),
        subject_name: e.subject_name.trim(),
        exam_date: e.exam_date,
        start_time: e.start_time || null,
        end_time: e.end_time || null,
        branch: e.branch.trim(),
        semester: e.semester.trim(),
        venue: e.venue.trim(),
        sort_order: idx,
      }));
      const { error: insertErr } = await sb.from("timetable_entries").insert(rows);
      if (insertErr) throw insertErr;

      if (publish) {
        const { error: pubErr } = await sb
          .from("timetable_batches")
          .update({ status: "published", published_at: new Date().toISOString() })
          .eq("id", batchId);
        if (pubErr) throw pubErr;
        const alert = await sendPublishAlerts(batchId);
        if (!alert.ok) {
          toast(`Published — but alerts failed: ${alert.message}`);
        } else {
          toast(`Timetable published · ${alert.message}`);
        }
      } else {
        toast("Draft saved");
      }

      await onSaved();
    } catch (err) {
      setError(await edgeErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ws-editor">
      <div className="ws-section-head">
        <div>
          <h3>{draft.id ? "Edit timetable draft" : "New timetable"}</h3>
          <p className="muted small">
            Upload the official PDF, or type rows manually. Nothing is visible to students until you publish.
          </p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onClose} disabled={busy || uploading}>
          <IconX size={16} /> Close
        </button>
      </div>

      <div className="field">
        <label htmlFor="tt-title">Timetable title</label>
        <input
          id="tt-title"
          className="input"
          placeholder="e.g. Mid Term-II Examination Dec 2026"
          maxLength={120}
          value={draft.title}
          onChange={(e) => {
            setDraft((d) => ({ ...d, title: e.target.value }));
            setError("");
          }}
        />
      </div>

      <div className="ws-upload-box">
        <div>
          <p className="ws-upload-title">Import from PDF</p>
          <p className="muted small">
            Text PDFs are read automatically. Scanned PDFs need OCR configured (or manual entry). You always review
            before publishing.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => fileRef.current?.click()}
          disabled={uploading || busy}
        >
          <IconUpload size={16} /> {uploading ? "Reading PDF…" : "Upload PDF"}
        </button>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      <div className="field">
        <label htmlFor="tt-notes">Note for students (optional)</label>
        <input
          id="tt-notes"
          className="input"
          placeholder="e.g. Reach 15 minutes early · carry ID card"
          maxLength={200}
          value={draft.notes}
          onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
        />
      </div>

      {info && (
        <p className="ws-info" role="status">
          {info}
        </p>
      )}
      {draft.warnings.length > 0 && (
        <ul className="ws-warnings" aria-label="Review notes">
          {draft.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}

      <div className="ws-section-head ws-rows-head">
        <h4>
          Papers to publish <span className="pill">{draft.entries.length}</span>
        </h4>
        <button type="button" className="btn btn-ghost btn-sm" onClick={addRow}>
          <IconPlus size={15} /> Add row
        </button>
      </div>

      {draft.entries.length === 0 ? (
        <p className="muted small ws-rows-empty">
          No rows yet. Upload a PDF above or add a row manually.
        </p>
      ) : (
        <div className="ws-edit-rows">
          {draft.entries.map((entry, idx) => (
            <div className="ws-edit-row" key={entry.key}>
              <input
                className="input"
                aria-label={`Row ${idx + 1} subject code`}
                placeholder="Code"
                value={entry.subject_code}
                onChange={(e) => updateEntry(entry.key, { subject_code: e.target.value })}
              />
              <input
                className="input ws-grow"
                aria-label={`Row ${idx + 1} subject name`}
                placeholder="Subject name"
                value={entry.subject_name}
                onChange={(e) => updateEntry(entry.key, { subject_name: e.target.value })}
              />
              <input
                className="input"
                type="date"
                aria-label={`Row ${idx + 1} exam date`}
                value={entry.exam_date}
                onChange={(e) => updateEntry(entry.key, { exam_date: e.target.value })}
              />
              <input
                className="input"
                type="time"
                aria-label={`Row ${idx + 1} start time`}
                value={entry.start_time ?? ""}
                onChange={(e) => updateEntry(entry.key, { start_time: e.target.value || null })}
              />
              <input
                className="input"
                type="time"
                aria-label={`Row ${idx + 1} end time`}
                value={entry.end_time ?? ""}
                onChange={(e) => updateEntry(entry.key, { end_time: e.target.value || null })}
              />
              <input
                className="input"
                aria-label={`Row ${idx + 1} branch or batch`}
                placeholder="Branch / batch"
                value={entry.branch}
                onChange={(e) => updateEntry(entry.key, { branch: e.target.value })}
              />
              <input
                className="input"
                aria-label={`Row ${idx + 1} semester`}
                placeholder="Sem"
                value={entry.semester}
                onChange={(e) => updateEntry(entry.key, { semester: e.target.value })}
              />
              <input
                className="input"
                aria-label={`Row ${idx + 1} venue`}
                placeholder="Venue"
                value={entry.venue}
                onChange={(e) => updateEntry(entry.key, { venue: e.target.value })}
              />
              <button
                type="button"
                className="icon-btn icon-btn-sm icon-btn-quiet ws-del"
                aria-label={`Remove row ${idx + 1}`}
                onClick={() => removeEntry(entry.key)}
              >
                <IconTrash size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="ws-editor-actions">
        <button className="btn btn-ghost" onClick={() => persist(false)} disabled={busy || uploading}>
          {busy ? "Saving…" : "Save draft"}
        </button>
        <button className="btn btn-primary" onClick={() => persist(true)} disabled={busy || uploading}>
          {busy ? "Publishing…" : "Publish & notify students"}
        </button>
      </div>
      <p className="field-hint">
        Publishing pushes this timetable to every approved student in {workspace.name} and sends a phone alert to
        everyone with notifications on.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Admin timetable panel
// ---------------------------------------------------------------------------
type Props = {
  workspace: Workspace;
  user: User;
  toast: Toast;
};

function suggestedBranchFor(workspaceName: string): string {
  const parts = workspaceName.split(/[•|/–-]/).map((s) => s.trim()).filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  return last.length <= 8 && /^[A-Za-z]+$/.test(last) ? last.toUpperCase() : "";
}

export function TimetableAdmin({ workspace, user, toast }: Props) {
  const [batches, setBatches] = useState<TimetableBatch[]>([]);
  const [entriesByBatch, setEntriesByBatch] = useState<Record<string, TimetableEntry[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [workingId, setWorkingId] = useState<string | null>(null);

  const suggestedBranch = useMemo(() => suggestedBranchFor(workspace.name), [workspace.name]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sb = requireCloud();
      const [bRes, eRes] = await Promise.all([
        sb
          .from("timetable_batches")
          .select("*")
          .eq("workspace_id", workspace.id)
          .order("created_at", { ascending: false }),
        sb
          .from("timetable_entries")
          .select("*")
          .eq("workspace_id", workspace.id)
          .order("exam_date", { ascending: true })
          .order("start_time", { ascending: true }),
      ]);
      if (bRes.error) throw bRes.error;
      if (eRes.error) throw eRes.error;
      const grouped: Record<string, TimetableEntry[]> = {};
      for (const e of (eRes.data ?? []) as TimetableEntry[]) {
        (grouped[e.batch_id] ||= []).push(e);
      }
      setBatches((bRes.data ?? []) as TimetableBatch[]);
      setEntriesByBatch(grouped);
    } catch (err) {
      setError(await edgeErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const openEditor = (batch?: TimetableBatch) => {
    if (batch) {
      const rows = (entriesByBatch[batch.id] ?? []).map((e) => ({
        subject_code: e.subject_code,
        subject_name: e.subject_name,
        exam_date: e.exam_date,
        start_time: e.start_time,
        end_time: e.end_time,
        branch: e.branch,
        semester: e.semester,
        venue: e.venue,
        key: newKey(),
      }));
      setEditing({
        id: batch.id,
        title: batch.title,
        notes: batch.notes,
        source: batch.source,
        source_file_path: batch.source_file_path,
        entries: rows,
        warnings: [],
      });
    } else {
      setEditing({
        title: "",
        notes: "",
        source: "manual",
        source_file_path: null,
        entries: [],
        warnings: [],
      });
    }
  };

  const publishExisting = async (batch: TimetableBatch) => {
    const entries = entriesByBatch[batch.id] ?? [];
    if (entries.length === 0) {
      toast("Add at least one paper before publishing");
      return;
    }
    if (
      !window.confirm(
        `Publish “${batch.title}” to all approved students in ${workspace.name}? They will be notified on their phone.`,
      )
    ) {
      return;
    }
    setWorkingId(batch.id);
    try {
      const sb = requireCloud();
      const { error: pubErr } = await sb
        .from("timetable_batches")
        .update({ status: "published", published_at: new Date().toISOString() })
        .eq("id", batch.id);
      if (pubErr) throw pubErr;
      const alert = await sendPublishAlerts(batch.id);
      if (alert.ok) toast(`Timetable published · ${alert.message}`);
      else toast(`Published — but alerts failed: ${alert.message}`);
      await load();
    } catch (err) {
      toast(await edgeErrorMessage(err));
    } finally {
      setWorkingId(null);
    }
  };

  const unpublish = async (batch: TimetableBatch) => {
    if (!window.confirm(`Move “${batch.title}” back to draft? Students will stop seeing it.`)) return;
    setWorkingId(batch.id);
    try {
      const sb = requireCloud();
      const { error: err } = await sb
        .from("timetable_batches")
        .update({ status: "draft", published_at: null })
        .eq("id", batch.id);
      if (err) throw err;
      toast("Moved back to draft");
      await load();
    } catch (err) {
      toast(await edgeErrorMessage(err));
    } finally {
      setWorkingId(null);
    }
  };

  const resendAlerts = async (batch: TimetableBatch) => {
    if (!window.confirm(`Send the timetable alert again to all students for “${batch.title}”?`)) return;
    setWorkingId(batch.id);
    const alert = await sendPublishAlerts(batch.id);
    toast(alert.ok ? `Alerts sent · ${alert.message}` : `Alerts failed: ${alert.message}`);
    setWorkingId(null);
  };

  const removeBatch = async (batch: TimetableBatch) => {
    if (!window.confirm(`Delete “${batch.title}” and its ${entriesByBatch[batch.id]?.length ?? 0} rows? This cannot be undone.`)) {
      return;
    }
    setWorkingId(batch.id);
    try {
      const sb = requireCloud();
      const { error: err } = await sb.from("timetable_batches").delete().eq("id", batch.id);
      if (err) throw err;
      if (batch.source_file_path) {
        await sb.storage.from("timetables").remove([batch.source_file_path]);
      }
      toast("Timetable deleted");
      await load();
    } catch (err) {
      toast(await edgeErrorMessage(err));
    } finally {
      setWorkingId(null);
    }
  };

  if (editing) {
    return (
      <div className="card">
        <TimetableEditor
          workspace={workspace}
          user={user}
          initial={editing}
          suggestedBranch={suggestedBranch}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
          toast={toast}
        />
      </div>
    );
  }

  return (
    <section className="ws-timetable-admin">
      <div className="ws-section-head">
        <div>
          <h3>Exam timetables</h3>
          <p className="muted small">
            Push exam schedules to every student in {workspace.name}. Manual entry and PDF import both go through a
            review step before publishing.
          </p>
        </div>
        <div className="ws-head-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
            <IconRefresh size={16} /> Refresh
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => openEditor()}>
            <IconPlus size={17} /> New timetable
          </button>
        </div>
      </div>

      {error && (
        <div className="card ws-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card">
          <p className="muted">Loading timetables…</p>
        </div>
      ) : batches.length === 0 ? (
        <div className="card empty-card ws-empty">
          <h2>No timetables yet.</h2>
          <p className="muted">
            Upload the official exam timetable PDF or add rows manually. Review the draft, then publish to notify
            students.
          </p>
          <button className="btn btn-primary" onClick={() => openEditor()}>
            <IconPlus size={18} /> Create timetable
          </button>
        </div>
      ) : (
        <div className="ws-batch-list">
          {batches.map((batch) => {
            const list = entriesByBatch[batch.id] ?? [];
            const working = workingId === batch.id;
            return (
              <article className={"card ws-admin-batch" + (batch.status === "published" ? " is-published" : "")} key={batch.id}>
                <div className="ws-section-head">
                  <div>
                    <h4>{batch.title}</h4>
                    <p className="muted small">
                      {batch.published_at
                        ? `Published ${formatShortDate(batch.published_at.slice(0, 10))}`
                        : `Created ${formatShortDate(batch.created_at.slice(0, 10))}`}{" "}
                      · {batch.source === "pdf" ? "PDF import" : "Manual"} · {list.length}{" "}
                      {list.length === 1 ? "paper" : "papers"}
                    </p>
                  </div>
                  <span className={"pill" + (batch.status === "published" ? " pill-emerald" : "")}>
                    {batch.status === "published" ? "Published" : "Draft"}
                  </span>
                </div>
                {batch.notes && <p className="muted small ws-batch-notes">{batch.notes}</p>}
                {list.length > 0 && (
                  <details className="ws-batch-details">
                    <summary>Preview {list.length} papers</summary>
                    <ul className="ws-batch-preview">
                      {list.map((e) => (
                        <li key={e.id}>
                          <span>{formatShortDate(e.exam_date)}</span>
                          <span>
                            {[e.subject_code, e.subject_name, e.branch, e.semester ? `Sem ${e.semester}` : ""].filter(Boolean).join(" · ")}
                            {e.start_time ? ` · ${formatTime12(e.start_time)}${e.end_time ? `–${formatTime12(e.end_time)}` : ""}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <div className="ws-batch-actions">
                  {batch.status === "draft" ? (
                    <>
                      <button className="btn btn-primary btn-sm" disabled={working} onClick={() => publishExisting(batch)}>
                        {working ? "Publishing…" : "Publish & notify"}
                      </button>
                      <button className="btn btn-ghost btn-sm" disabled={working} onClick={() => openEditor(batch)}>
                        Edit draft
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-ghost btn-sm" disabled={working} onClick={() => resendAlerts(batch)}>
                        Alert students again
                      </button>
                      <button className="btn btn-ghost btn-sm" disabled={working} onClick={() => unpublish(batch)}>
                        Move to draft
                      </button>
                    </>
                  )}
                  <button className="btn btn-danger btn-sm" disabled={working} onClick={() => removeBatch(batch)}>
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
