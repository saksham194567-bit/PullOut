/* PullOut showcase site — interactions (no dependencies) */
(() => {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const pad = (n) => String(n).padStart(2, "0");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- App link override: ?app=https://your-app-url ---------- */
  const appParam = new URLSearchParams(location.search).get("app");
  if (appParam) $$("[data-app-link]").forEach((a) => (a.href = appParam));

  /* ---------- Header scrolled state ---------- */
  const header = $(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 10);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Mobile menu ---------- */
  const menuBtn = $(".menu-btn");
  const nav = $("#primary-nav");
  if (menuBtn && nav) {
    const setMenu = (open) => {
      nav.classList.toggle("open", open);
      document.body.classList.toggle("menu-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        setMenu(false);
        menuBtn.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 920 && nav.classList.contains("open")) setMenu(false);
    });
  }

  /* ---------- Scroll reveal ---------- */
  const reveals = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const revealer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            revealer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    reveals.forEach((el) => revealer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("in"));
  }

  /* ---------- Scroll spy (active nav link) ---------- */
  const spyLinks = $$("[data-nav]");
  const spySections = spyLinks.map((l) => document.getElementById(l.dataset.nav)).filter(Boolean);
  if (spySections.length) {
    let spyTick = false;
    const updateSpy = () => {
      spyTick = false;
      const probe = window.innerHeight * 0.42;
      let current = null;
      spySections.forEach((s) => {
        const r = s.getBoundingClientRect();
        if (r.top <= probe && r.bottom > probe) current = s.id;
      });
      spyLinks.forEach((l) => l.classList.toggle("active", l.dataset.nav === current));
    };
    const queueSpy = () => {
      if (!spyTick) {
        spyTick = true;
        window.requestAnimationFrame(updateSpy);
      }
    };
    window.addEventListener("scroll", queueSpy, { passive: true });
    window.addEventListener("resize", queueSpy);
    updateSpy();
  }

  /* ---------- Live exam countdowns ---------- */
  const toMs = (iso) => new Date(iso + "T00:00:00").getTime();
  const cdNodes = $$("[data-countdown]");
  const compactNodes = $$("[data-compact]");

  function compact(ms) {
    if (ms <= 0) return "Finished";
    const sec = Math.floor(ms / 1000);
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d >= 1) return `${d}d ${h}h left`;
    if (h >= 1) return `${h}h ${m}m left`;
    if (m >= 1) return `${m}m left`;
    return "Less than a minute";
  }

  function paintCountdowns() {
    const now = Date.now();
    cdNodes.forEach((el) => {
      const ms = Math.max(0, toMs(el.dataset.date) - now);
      const sec = Math.floor(ms / 1000);
      const parts = {
        d: Math.floor(sec / 86400),
        h: Math.floor((sec % 86400) / 3600),
        m: Math.floor((sec % 3600) / 60),
        s: sec % 60,
      };
      el.querySelectorAll("[data-u]").forEach((u) => {
        const val = parts[u.dataset.u];
        if (val === undefined) return;
        u.textContent = u.dataset.u === "d" ? String(val).padStart(2, "0") : pad(val);
      });
      const label = el.querySelector(".ps-cd");
      if (label) {
        label.setAttribute(
          "aria-label",
          `${parts.d} days, ${parts.h} hours, ${parts.m} minutes, ${parts.s} seconds left`,
        );
      }
    });
    compactNodes.forEach((el) => {
      el.textContent = compact(toMs(el.dataset.compact) - now);
    });
  }
  paintCountdowns();
  window.setInterval(paintCountdowns, 1000);

  /* ---------- Inside-the-app tour tabs ---------- */
  const tabs = $$('[role="tab"]');
  const panels = $$('[role="tabpanel"]');

  function selectTab(tab, moveFocus = false) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p) => {
      p.hidden = p.id !== tab.getAttribute("aria-controls");
    });
    if (moveFocus) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (e) => {
      let next = null;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === "Home") next = tabs[0];
      else if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) {
        e.preventDefault();
        selectTab(next, true);
      }
    });
  });

  /* ---------- Focus timer demo (deadline-based, like the real app) ---------- */
  const focus = $("#panel-focus");
  if (focus) {
    const R = 84;
    const C = 2 * Math.PI * R;
    const prog = $("[data-f-prog]", focus);
    const timeEl = $("[data-f-time]", focus);
    const statusEl = $("[data-f-status]", focus);
    const subEl = $("[data-f-sub]", focus);
    const noteEl = $("[data-f-note]", focus);
    const toggleBtn = $("[data-f-toggle]", focus);
    const toggleLabel = $("[data-f-toggle-label]", focus);
    const toggleIcon = $("use", toggleBtn);
    const resetBtn = $("[data-f-reset]", focus);
    const chips = $$("[data-f-preset]", focus);

    const DEFAULT_NOTE = "Live demo — it runs on a real deadline.";
    const state = { duration: 25 * 60, status: "idle", endAt: 0, remainingMs: 25 * 60 * 1000 };
    const totalMs = () => state.duration * 1000;
    const mins = () => Math.round(state.duration / 60);
    const clock = (ms) => {
      const t = Math.max(0, Math.ceil(ms / 1000));
      return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
    };

    function finish() {
      state.status = "done";
      state.remainingMs = 0;
      noteEl.textContent = `Session complete — ${mins()} min logged. That's the app's catch-up behaviour, live.`;
      noteEl.classList.add("is-done");
    }

    function paint() {
      if (state.status === "running") {
        state.remainingMs = Math.max(0, state.endAt - Date.now());
        if (state.remainingMs <= 0) finish();
      }
      const rem = state.status === "running" ? Math.max(0, state.endAt - Date.now()) : state.remainingMs;
      const progress = Math.min(1, Math.max(0, 1 - rem / totalMs()));
      prog.style.strokeDasharray = String(C);
      prog.style.strokeDashoffset = String(C * (1 - progress));
      timeEl.textContent = clock(rem);

      const idle = state.status === "idle" || state.status === "done";

      if (state.status === "idle") {
        statusEl.textContent = "Ready";
        statusEl.className = "tf-status";
        subEl.textContent = "pick a length below";
        toggleLabel.textContent = "Start focus";
        toggleIcon.setAttribute("href", "#i-play");
        noteEl.textContent = DEFAULT_NOTE;
        noteEl.classList.remove("is-done");
      } else if (state.status === "running") {
        statusEl.textContent = "Focusing";
        statusEl.className = "tf-status";
        subEl.textContent = `of ${mins()} min`;
        toggleLabel.textContent = "Pause";
        toggleIcon.setAttribute("href", "#i-pause");
      } else if (state.status === "paused") {
        statusEl.textContent = "Paused";
        statusEl.className = "tf-status is-paused";
        subEl.textContent = `of ${mins()} min`;
        toggleLabel.textContent = "Resume";
        toggleIcon.setAttribute("href", "#i-play");
      } else {
        statusEl.textContent = "Complete";
        statusEl.className = "tf-status";
        subEl.textContent = `of ${mins()} min`;
        toggleLabel.textContent = "Start again";
        toggleIcon.setAttribute("href", "#i-play");
      }

      chips.forEach((c) => {
        const on = Number(c.dataset.fPreset) * 60 === state.duration;
        c.classList.toggle("is-on", on && idle);
        c.setAttribute("aria-pressed", String(on && idle));
        c.disabled = !idle;
      });
    }

    toggleBtn.addEventListener("click", () => {
      if (state.status === "idle" || state.status === "done") {
        if (state.status === "done") state.remainingMs = totalMs();
        state.status = "running";
        state.endAt = Date.now() + state.remainingMs;
      } else if (state.status === "running") {
        state.remainingMs = Math.max(0, state.endAt - Date.now());
        if (state.remainingMs <= 0) finish();
        else state.status = "paused";
      } else if (state.status === "paused") {
        state.status = "running";
        state.endAt = Date.now() + state.remainingMs;
      }
      paint();
    });

    resetBtn.addEventListener("click", () => {
      state.status = "idle";
      state.remainingMs = totalMs();
      paint();
    });

    chips.forEach((chip) =>
      chip.addEventListener("click", () => {
        if (state.status === "running" || state.status === "paused") return;
        state.duration = Number(chip.dataset.fPreset) * 60;
        state.status = "idle";
        state.remainingMs = state.duration * 1000;
        paint();
      }),
    );

    window.setInterval(paint, 250);
    paint();
  }
})();
