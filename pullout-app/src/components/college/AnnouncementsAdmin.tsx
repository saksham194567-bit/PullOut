import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { requireCloud, type Announcement, type Workspace } from "../../lib/cloud";
import { IconRefresh, IconTrash } from "../Icons";

type Props = {
  workspace: Workspace;
  user: User;
  toast: (msg: string) => void;
};

export function AnnouncementsAdmin({ workspace, user, toast }: Props) {
  const [list, setList] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sb = requireCloud();
      const { data, error: err } = await sb
        .from("announcements")
        .select("*")
        .eq("workspace_id", workspace.id)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setList((data ?? []) as Announcement[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load announcements");
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const publish = async () => {
    if (title.trim().length < 2) {
      setError("Give the announcement a title.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const sb = requireCloud();
      const { error: err } = await sb.from("announcements").insert({
        workspace_id: workspace.id,
        title: title.trim(),
        body: body.trim(),
        created_by: user.id,
      });
      if (err) throw err;
      toast("Announcement posted");
      setTitle("");
      setBody("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post announcement");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: Announcement) => {
    if (!window.confirm(`Delete announcement “${item.title}”?`)) return;
    try {
      const sb = requireCloud();
      const { error: err } = await sb.from("announcements").delete().eq("id", item.id);
      if (err) throw err;
      toast("Announcement deleted");
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete announcement");
    }
  };

  return (
    <section className="ws-announcements-admin">
      <div className="ws-section-head">
        <div>
          <h3>Announcements</h3>
          <p className="muted small">Notices for everyone approved in {workspace.name}. Students see them in the Notices tab.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
          <IconRefresh size={16} /> Refresh
        </button>
      </div>

      <div className="card ws-subcard">
        <div className="field">
          <label htmlFor="ann-title">Title</label>
          <input
            id="ann-title"
            className="input"
            placeholder="e.g. Lab exam dates released"
            maxLength={100}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError("");
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="ann-body">Message</label>
          <textarea
            id="ann-body"
            className="input ws-textarea"
            rows={3}
            maxLength={600}
            placeholder="Write the notice for students…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-block" onClick={publish} disabled={saving}>
          {saving ? "Posting…" : "Post announcement"}
        </button>
      </div>

      {loading ? (
        <div className="card">
          <p className="muted">Loading announcements…</p>
        </div>
      ) : list.length === 0 ? (
        <div className="card ws-empty">
          <p className="muted small">No announcements yet.</p>
        </div>
      ) : (
        <div className="ws-batch-list">
          {list.map((a) => (
            <article className="card ws-admin-batch" key={a.id}>
              <div className="ws-section-head">
                <div>
                  <h4>{a.title}</h4>
                  <p className="muted small">{new Date(a.created_at).toLocaleString()}</p>
                </div>
                <button
                  className="icon-btn icon-btn-sm icon-btn-quiet"
                  aria-label={`Delete ${a.title}`}
                  onClick={() => remove(a)}
                >
                  <IconTrash size={16} />
                </button>
              </div>
              {a.body && <p className="ws-preline">{a.body}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
