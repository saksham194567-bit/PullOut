import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  countdownLabel,
  daysUntil,
  formatShortDate,
  formatTime12,
  requireCloud,
  type Announcement,
  type AppNotification,
  type Membership,
  type Progress,
  type ProgressStatus,
  type Roadmap,
  type RoadmapItem,
  type TimetableBatch,
  type TimetableEntry,
  type Workspace,
} from "../../lib/cloud";
import {
  disablePush,
  enablePush,
  hasLocalPushSubscription,
  pushAvailable,
} from "../../lib/push";
import { IconArrowUpRight, IconCheck, IconRefresh } from "../Icons";
import { ProfileEditor } from "./ProfileEditor";
import { StudentEngagementPanel } from "./StudentEngagementPanel";

type Props = {
  user: User;
  membership: Membership;
  workspace: Workspace;
  addExam: (name: string, date: string, subjects: string[]) => void;
  toast: (msg: string) => void;
};

type Tab = "timetable" | "roadmaps" | "notices" | "card";

export function StudentWorkspace({ user, membership, workspace, addExam, toast }: Props) {
  const [tab, setTab] = useState<Tab>("timetable");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);
  const [now, setNow] = useState(Date.now());

  const [batches, setBatches] = useState<TimetableBatch[]>([]);
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [items, setItems] = useState<RoadmapItem[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    hasLocalPushSubscription().then(setPushOn);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sb = requireCloud();
      const [bRes, aRes, rRes, nRes, pRes] = await Promise.all([
        sb
          .from("timetable_batches")
          .select("*")
          .eq("workspace_id", workspace.id)
          .eq("status", "published")
          .order("published_at", { ascending: false }),
        sb.from("announcements").select("*").eq("workspace_id", workspace.id).order("created_at", { ascending: false }),
        sb
          .from("roadmaps")
          .select("*")
          .eq("workspace_id", workspace.id)
          .eq("published", true)
          .order("created_at", { ascending: false }),
        sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(30),
        sb.from("roadmap_progress").select("*").eq("user_id", user.id),
      ]);
      for (const res of [bRes, aRes, rRes, nRes, pRes]) {
        if (res.error) throw res.error;
      }
      const batchList = (bRes.data ?? []) as TimetableBatch[];
      const roadmapList = (rRes.data ?? []) as Roadmap[];
      setBatches(batchList);
      setAnnouncements((aRes.data ?? []) as Announcement[]);
      setRoadmaps(roadmapList);
      setNotifications((nRes.data ?? []) as AppNotification[]);
      setProgress((pRes.data ?? []) as Progress[]);

      const batchIds = batchList.map((b) => b.id);
      if (batchIds.length > 0) {
        const eRes = await sb
          .from("timetable_entries")
          .select("*")
          .in("batch_id", batchIds)
          .order("exam_date", { ascending: true })
          .order("start_time", { ascending: true });
        if (eRes.error) throw eRes.error;
        setEntries((eRes.data ?? []) as TimetableEntry[]);
      } else {
        setEntries([]);
      }

      const roadmapIds = roadmapList.map((r) => r.id);
      if (roadmapIds.length > 0) {
        const iRes = await sb
          .from("roadmap_items")
          .select("*")
          .in("roadmap_id", roadmapIds)
          .order("order_index", { ascending: true });
        if (iRes.error) throw iRes.error;
        setItems((iRes.data ?? []) as RoadmapItem[]);
      } else {
        setItems([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your workspace");
    } finally {
      setLoading(false);
    }
  }, [workspace.id, user.id]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  // Live in-app notification when the HOD publishes while PullOut is open.
  useEffect(() => {
    const sb = requireCloud();
    const channel = sb
      .channel(`pullout-notifications-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const n = payload.new as AppNotification;
          setNotifications((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]));
          toast(`🔔 ${n.title}`);
          setReloadKey((k) => k + 1);
        },
      )
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [user.id, toast]);

  const togglePush = async () => {
    setPushBusy(true);
    setPushMessage("");
    try {
      if (pushOn) {
        const res = await disablePush();
        setPushOn(false);
        setPushMessage(res.message);
      } else {
        if (!pushAvailable()) {
          setPushMessage(
            "Phone alerts are not configured on this build yet (needs HTTPS + VAPID key). In-app alerts still work.",
          );
          return;
        }
        const res = await enablePush(user.id);
        if (res.ok) setPushOn(true);
        setPushMessage(res.message);
      }
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : "Could not update notifications");
    } finally {
      setPushBusy(false);
    }
  };

  const markAllRead = async () => {
    try {
      const sb = requireCloud();
      await sb.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      /* non-critical */
    }
  };

  const cycleProgress = async (item: RoadmapItem) => {
    const current = progress.find((p) => p.item_id === item.id)?.status ?? "todo";
    const next: ProgressStatus = current === "todo" ? "in_progress" : current === "in_progress" ? "done" : "todo";
    const sb = requireCloud();
    const prev = progress;
    // optimistic update
    if (next === "todo") {
      setProgress((list) => list.filter((p) => p.item_id !== item.id));
    } else {
      setProgress((list) => {
        const without = list.filter((p) => p.item_id !== item.id);
        return [
          ...without,
          {
            id: `tmp-${item.id}`,
            item_id: item.id,
            user_id: user.id,
            status: next,
            updated_at: new Date().toISOString(),
          },
        ];
      });
    }
    try {
      if (next === "todo") {
        const { error: err } = await sb.from("roadmap_progress").delete().eq("item_id", item.id).eq("user_id", user.id);
        if (err) throw err;
      } else {
        const { error: err } = await sb
          .from("roadmap_progress")
          .upsert(
            { item_id: item.id, user_id: user.id, status: next, updated_at: new Date().toISOString() },
            { onConflict: "item_id,user_id" },
          );
        if (err) throw err;
      }
    } catch (err) {
      setProgress(prev);
      toast(err instanceof Error ? err.message : "Could not save progress");
    }
  };

  const unread = notifications.filter((n) => !n.read).length;
  const entriesByBatch = useMemo(() => {
    const map = new Map<string, TimetableEntry[]>();
    for (const e of entries) {
      const arr = map.get(e.batch_id) ?? [];
      arr.push(e);
      map.set(e.batch_id, arr);
    }
    return map;
  }, [entries]);

  const progressByItem = useMemo(() => {
    const map = new Map<string, ProgressStatus>();
    for (const p of progress) map.set(p.item_id, p.status);
    return map;
  }, [progress]);

  const doneItems = useMemo(() => {
    const itemIds = new Set(items.map((item) => item.id));
    return progress.filter((p) => p.status === "done" && itemIds.has(p.item_id)).length;
  }, [items, progress]);

  return (
    <div className="screen ws-screen">
      <section className="card card-focus ws-hero">
        <div className="ws-hero-top">
          <div>
            <p className="eyebrow">Student workspace</p>
            <h1 className="ws-title">{workspace.name}</h1>
            <p className="muted small">
              {[membership.roll_no, membership.branch, membership.semester ? `Sem ${membership.semester}` : ""]
                .filter(Boolean)
                .join(" · ") || "Approved member"}
            </p>
          </div>
          <button
            className={"btn btn-sm " + (pushOn ? "btn-ghost" : "btn-primary")}
            onClick={togglePush}
            disabled={pushBusy}
            aria-pressed={pushOn}
          >
            <IconBellDot /> {pushBusy ? "…" : pushOn ? "Alerts on" : "Enable phone alerts"}
          </button>
        </div>
        <p className="field-hint ws-push-hint">
          {pushOn
            ? "Exam timetable alerts will arrive on this device. Add PullOut to your Home Screen so they reach your lock screen."
            : "Get a phone notification when your HOD publishes an exam timetable. Add PullOut to your Home Screen first."}
        </p>
        {pushMessage && (
          <p className="field-hint ws-push-msg" role="status">
            {pushMessage}
          </p>
        )}
      </section>

      <nav className="ws-tabs" role="tablist" aria-label="Workspace sections">
        <button role="tab" aria-selected={tab === "timetable"} className={"ws-tab" + (tab === "timetable" ? " active" : "")} onClick={() => setTab("timetable")}>
          Timetable
        </button>
        <button role="tab" aria-selected={tab === "roadmaps"} className={"ws-tab" + (tab === "roadmaps" ? " active" : "")} onClick={() => setTab("roadmaps")}>
          Roadmaps
        </button>
        <button role="tab" aria-selected={tab === "notices"} className={"ws-tab" + (tab === "notices" ? " active" : "")} onClick={() => setTab("notices")}>
          Notices{unread > 0 ? <span className="ws-badge">{unread}</span> : null}
        </button>
        <button role="tab" aria-selected={tab === "card"} className={"ws-tab" + (tab === "card" ? " active" : "")} onClick={() => setTab("card")}>
          My card
        </button>
      </nav>

      {error && (
        <div className="card ws-error" role="alert">
          <span>{error}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      )}

      {tab === "timetable" && (
        <>
          {loading ? (
            <section className="card">
              <p className="muted">Loading timetable…</p>
            </section>
          ) : batches.length === 0 ? (
            <section className="card empty-card ws-empty">
              <h2>No timetable published yet.</h2>
              <p className="muted">
                Your HOD will push exam dates here. When they do, you'll get a notification and can add any paper to
                your personal PullOut exams with one tap.
              </p>
              <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
                <IconRefresh size={16} /> Refresh
              </button>
            </section>
          ) : (
            batches.map((batch) => {
              const list = entriesByBatch.get(batch.id) ?? [];
              return (
                <article className="card ws-batch" key={batch.id}>
                  <div className="ws-batch-head">
                    <div>
                      <h3>{batch.title}</h3>
                      <p className="muted small">
                        Published {batch.published_at ? formatShortDate(batch.published_at.slice(0, 10)) : ""} ·{" "}
                        {batch.source === "pdf" ? "From official PDF" : "Manual"} · {list.length}{" "}
                        {list.length === 1 ? "paper" : "papers"}
                      </p>
                    </div>
                    <span className="pill pill-emerald">Exam schedule</span>
                  </div>
                  {batch.notes && <p className="muted small ws-batch-notes">{batch.notes}</p>}
                  {list.length === 0 ? (
                    <p className="muted small">No papers have been added to this timetable yet.</p>
                  ) : (
                    <div className="ws-entries">
                      {list.map((entry) => {
                        const days = daysUntil(entry.exam_date, now);
                        const past = days < 0;
                        const d = new Date(entry.exam_date + "T00:00:00");
                        const day = d.toLocaleDateString("en-GB", { day: "2-digit" });
                        const month = d.toLocaleDateString("en-GB", { month: "short" }).toUpperCase();
                        const timeText =
                          entry.start_time || entry.end_time
                            ? `${formatTime12(entry.start_time)}${entry.end_time ? ` – ${formatTime12(entry.end_time)}` : ""}`
                            : "";
                        return (
                          <div className={"ws-entry" + (past ? " is-past" : "")} key={entry.id}>
                            <div className="ws-date">
                              <span className="ws-date-day">{day}</span>
                              <span className="ws-date-month">{month}</span>
                            </div>
                            <div className="ws-entry-main">
                              <p className="ws-entry-name">{entry.subject_name}</p>
                              <p className="ws-entry-meta">
                                {[entry.subject_code, entry.branch, entry.semester ? `Sem ${entry.semester}` : "", timeText, entry.venue]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            <div className="ws-entry-side">
                              <span className={"pill" + (!past && days <= 3 ? " pill-emerald" : "")}>
                                {past ? "Done" : countdownLabel(entry.exam_date, now)}
                              </span>
                              <button
                                className="btn btn-ghost btn-sm"
                                disabled={past}
                                title={past ? "This exam date has passed" : "Add this paper as an exam in your personal PullOut"}
                                onClick={() =>
                                  addExam(`${batch.title} — ${entry.subject_name}`, entry.exam_date, [entry.subject_name])
                                }
                              >
                                + Add exam
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </>
      )}

      {tab === "roadmaps" && (
        <>
          {loading ? (
            <section className="card">
              <p className="muted">Loading roadmaps…</p>
            </section>
          ) : roadmaps.length === 0 ? (
            <section className="card empty-card ws-empty">
              <h2>No skill roadmap yet.</h2>
              <p className="muted">Your HOD can publish learning roadmaps here — DSA, web development, placements and more.</p>
            </section>
          ) : (
            roadmaps.map((roadmap) => {
              const roadmapItems = items.filter((i) => i.roadmap_id === roadmap.id);
              const doneCount = roadmapItems.filter((i) => progressByItem.get(i.id) === "done").length;
              const inProgress = roadmapItems.filter((i) => progressByItem.get(i.id) === "in_progress").length;
              const pct = roadmapItems.length > 0 ? Math.round((doneCount / roadmapItems.length) * 100) : 0;
              return (
                <article className="card ws-roadmap" key={roadmap.id}>
                  <div className="ws-section-head">
                    <div>
                      <h3>{roadmap.title}</h3>
                      {roadmap.description && <p className="muted small">{roadmap.description}</p>}
                    </div>
                    <span className="pill pill-emerald">{pct}% done</span>
                  </div>
                  <div className="bar ws-progressbar" aria-hidden="true">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <p className="muted small ws-roadmap-count">
                    {doneCount} done · {inProgress} learning · {roadmapItems.length - doneCount - inProgress} to start
                  </p>
                  <div className="ws-roadmap-items">
                    {roadmapItems.map((item) => {
                      const status = progressByItem.get(item.id) ?? "todo";
                      const next = status === "todo" ? "Learning" : status === "in_progress" ? "Done" : "Reset";
                      return (
                        <div className={"ws-roadmap-item status-" + status} key={item.id}>
                          <button
                            className="ws-check"
                            onClick={() => cycleProgress(item)}
                            aria-label={`${item.title}: ${status}. Tap to mark ${next}`}
                            title={`Tap: ${next}`}
                          >
                            {status === "done" ? <IconCheck size={16} /> : status === "in_progress" ? <span>•</span> : null}
                          </button>
                          <div className="ws-roadmap-text">
                            <p className="ws-roadmap-title">
                              {item.title}
                              <span className="ws-status-tag">{status === "todo" ? "To start" : status === "in_progress" ? "Learning" : "Done"}</span>
                            </p>
                            {item.description && <p className="muted small">{item.description}</p>}
                            {item.resource_url && (
                              <a className="ws-link" href={item.resource_url} target="_blank" rel="noreferrer">
                                Open resource <IconArrowUpRight size={14} />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })
          )}
        </>
      )}

      {tab === "notices" && (
        <>
          <section className="card">
            <div className="ws-section-head">
              <h3>Notifications</h3>
              {unread > 0 && (
                <button className="btn btn-ghost btn-sm" onClick={markAllRead}>
                  Mark all read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="muted small">No notifications yet. Timetable alerts will show up here.</p>
            ) : (
              <ul className="ws-notice-list">
                {notifications.map((n) => (
                  <li key={n.id} className={"ws-notice" + (n.read ? "" : " unread")}>
                    <span className="ws-notice-dot" aria-hidden="true" />
                    <div>
                      <p className="ws-notice-title">{n.title}</p>
                      <p className="muted small">{n.body}</p>
                      <p className="ws-notice-time">{new Date(n.created_at).toLocaleString()}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h3>Announcements from HOD</h3>
            {announcements.length === 0 ? (
              <p className="muted small">No announcements yet.</p>
            ) : (
              <ul className="ws-notice-list">
                {announcements.map((a) => (
                  <li key={a.id} className="ws-notice">
                    <div>
                      <p className="ws-notice-title">{a.title}</p>
                      <p className="muted small ws-preline">{a.body}</p>
                      <p className="ws-notice-time">{new Date(a.created_at).toLocaleString()}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {tab === "card" && (
        <>
          <StudentEngagementPanel userId={user.id} doneItems={doneItems} refreshKey={profileRefreshKey} />
          <ProfileEditor
            userId={user.id}
            defaults={{ branch: membership.branch, semester: membership.semester, roll_no: membership.roll_no }}
            toast={toast}
            onSaved={() => setProfileRefreshKey((k) => k + 1)}
          />
        </>
      )}
    </div>
  );
}

function IconBellDot() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9a6 6 0 1 1 12 0c0 4.5 1.6 5.8 2 6.5H4c.4-.7 2-2 2-6.5Z" />
      <path d="M10 19a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}
