import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  requireCloud,
  type Roadmap,
  type RoadmapItem,
  type Workspace,
} from "../../lib/cloud";
import { IconArrowUpRight, IconPlus, IconRefresh, IconTrash } from "../Icons";

type Props = {
  workspace: Workspace;
  user: User;
  toast: (msg: string) => void;
};

type ParsedItem = { title: string; resource_url: string; description: string };

function parseItems(text: string): ParsedItem[] {
  const out: ParsedItem[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split("|").map((p) => p.trim());
    const title = parts[0];
    if (!title) continue;
    out.push({
      title: title.slice(0, 120),
      resource_url: (parts[1] ?? "").slice(0, 500),
      description: (parts[2] ?? "").slice(0, 300),
    });
  }
  return out;
}

export function RoadmapsAdmin({ workspace, user, toast }: Props) {
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [itemsByRoadmap, setItemsByRoadmap] = useState<Record<string, RoadmapItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [itemsText, setItemsText] = useState("");
  const [publishNow, setPublishNow] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sb = requireCloud();
      const { data: roadmapData, error: rErr } = await sb
        .from("roadmaps")
        .select("*")
        .eq("workspace_id", workspace.id)
        .order("created_at", { ascending: false });
      if (rErr) throw rErr;
      const list = (roadmapData ?? []) as Roadmap[];
      setRoadmaps(list);
      const ids = list.map((r) => r.id);
      if (ids.length === 0) {
        setItemsByRoadmap({});
      } else {
        const { data: itemData, error: iErr } = await sb
          .from("roadmap_items")
          .select("*")
          .in("roadmap_id", ids)
          .order("order_index", { ascending: true });
        if (iErr) throw iErr;
        const grouped: Record<string, RoadmapItem[]> = {};
        for (const item of (itemData ?? []) as RoadmapItem[]) (grouped[item.roadmap_id] ||= []).push(item);
        setItemsByRoadmap(grouped);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load roadmaps");
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const createRoadmap = async () => {
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError("Give the roadmap a title.");
      return;
    }
    const parsed = parseItems(itemsText);
    if (parsed.length === 0) {
      setError("Add at least one item — one per line.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const sb = requireCloud();
      const { data, error: rErr } = await sb
        .from("roadmaps")
        .insert({
          workspace_id: workspace.id,
          title: cleanTitle,
          description: description.trim(),
          published: publishNow,
          created_by: user.id,
        })
        .select()
        .single();
      if (rErr) throw rErr;
      const roadmapId = data.id as string;
      const rows = parsed.map((p, idx) => ({
        roadmap_id: roadmapId,
        title: p.title,
        description: p.description,
        resource_url: p.resource_url,
        order_index: idx,
      }));
      const { error: iErr } = await sb.from("roadmap_items").insert(rows);
      if (iErr) throw iErr;
      toast(publishNow ? "Roadmap published to students" : "Roadmap saved as draft");
      setTitle("");
      setDescription("");
      setItemsText("");
      setPublishNow(true);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create roadmap");
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (roadmap: Roadmap) => {
    setWorkingId(roadmap.id);
    try {
      const sb = requireCloud();
      const { error: err } = await sb
        .from("roadmaps")
        .update({ published: !roadmap.published })
        .eq("id", roadmap.id);
      if (err) throw err;
      toast(roadmap.published ? "Roadmap moved to draft" : "Roadmap published to students");
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update roadmap");
    } finally {
      setWorkingId(null);
    }
  };

  const deleteRoadmap = async (roadmap: Roadmap) => {
    if (
      !window.confirm(
        `Delete “${roadmap.title}”? Student progress on this roadmap will also be removed. This cannot be undone.`,
      )
    ) {
      return;
    }
    setWorkingId(roadmap.id);
    try {
      const sb = requireCloud();
      const { error: err } = await sb.from("roadmaps").delete().eq("id", roadmap.id);
      if (err) throw err;
      toast("Roadmap deleted");
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete roadmap");
    } finally {
      setWorkingId(null);
    }
  };

  const formVisible = showForm || (!loading && roadmaps.length === 0);

  return (
    <section className="ws-roadmaps-admin">
      <div className="ws-section-head">
        <div>
          <h3>Skill roadmaps</h3>
          <p className="muted small">
            Publish the skills your students should learn. They tick items off in their workspace and you see their
            progress on their student card.
          </p>
        </div>
        <div className="ws-head-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
            <IconRefresh size={16} /> Refresh
          </button>
          {!formVisible && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowForm(true)}>
              <IconPlus size={17} /> New roadmap
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {formVisible && (
        <div className="card ws-subcard">
          <h4>New roadmap</h4>
          <div className="field">
            <label htmlFor="rm-title">Roadmap title</label>
            <input
              id="rm-title"
              className="input"
              placeholder="e.g. DSA for placements"
              maxLength={90}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError("");
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="rm-desc">Short description</label>
            <input
              id="rm-desc"
              className="input"
              placeholder="What will students be able to do?"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rm-items">Roadmap items</label>
            <textarea
              id="rm-items"
              className="input ws-textarea ws-items-textarea"
              rows={7}
              placeholder={"Arrays & strings | https://example.com/arrays | Start here\nLinked lists | https://example.com/linked-list | Build a playlist app\nStacks & queues | | Practice 10 problems"}
              value={itemsText}
              onChange={(e) => {
                setItemsText(e.target.value);
                setError("");
              }}
            />
            <p className="field-hint">One item per line: <code>Title | Resource URL | Description</code> (URL and description optional).</p>
          </div>
          <label className="ws-checkbox">
            <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} />
            <span>Publish to students immediately</span>
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="ws-editor-actions">
            {roadmaps.length > 0 && (
              <button className="btn btn-ghost" onClick={() => setShowForm(false)} disabled={saving}>
                Cancel
              </button>
            )}
            <button className="btn btn-primary" onClick={createRoadmap} disabled={saving}>
              {saving ? "Saving…" : publishNow ? "Publish roadmap" : "Save draft"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card">
          <p className="muted">Loading roadmaps…</p>
        </div>
      ) : roadmaps.length === 0 ? (
        <div className="card ws-empty">
          <p className="muted small">No roadmaps yet — create the first one above.</p>
        </div>
      ) : (
        <div className="ws-batch-list">
          {roadmaps.map((roadmap) => {
            const items = itemsByRoadmap[roadmap.id] ?? [];
            const working = workingId === roadmap.id;
            return (
              <article className="card ws-admin-batch" key={roadmap.id}>
                <div className="ws-section-head">
                  <div>
                    <h4>{roadmap.title}</h4>
                    {roadmap.description && <p className="muted small">{roadmap.description}</p>}
                  </div>
                  <span className={"pill" + (roadmap.published ? " pill-emerald" : "")}>
                    {roadmap.published ? "Published" : "Draft"}
                  </span>
                </div>
                <details className="ws-batch-details">
                  <summary>{items.length} {items.length === 1 ? "item" : "items"}</summary>
                  <ol className="ws-admin-items">
                    {items.map((item) => (
                      <li key={item.id}>
                        <b>{item.title}</b>
                        {item.description ? ` — ${item.description}` : ""}
                        {item.resource_url && (
                          <a className="ws-link" href={item.resource_url} target="_blank" rel="noreferrer">
                            {" "}
                            resource <IconArrowUpRight size={12} />
                          </a>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
                <div className="ws-batch-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => togglePublished(roadmap)} disabled={working}>
                    {roadmap.published ? "Move to draft" : "Publish to students"}
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => deleteRoadmap(roadmap)} disabled={working}>
                    <IconTrash size={15} /> Delete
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
