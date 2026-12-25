/* ============================================================================
   EKAVRIT — To-Do List ("Bento Ring" Glass SaaS)
   Wires seamlessly to window.taskoraTasks (redesign.js) so localStorage,
   Firebase sync, deletion tombstones, rewards XP, and Home/Overview stats stay
   100% live with zero duplication. Pure To-Do only (no dates/scheduling).
   ============================================================================ */
(() => {
  "use strict";

  const RING_RADIUS = 39;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  const SVG_CHECK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const SVG_CLOSE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  const SVG_TRASH = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  let activeFilter = "all"; // "all" | "pending" | "completed"
  let justCheckedId = null;
  let undoEntries = null;
  let toastTimer = null;
  let view = null;
  let root = null;
  let toastEl = null;

  function getTasks() {
    if (window.taskoraTasks?.getTasks) return window.taskoraTasks.getTasks();
    try {
      const parsed = JSON.parse(localStorage.getItem("taskora-v1") || "{}");
      return Array.isArray(parsed.tasks) ? parsed.tasks : [];
    } catch {
      return [];
    }
  }

  function showUndoToast(msg, entries = null) {
    if (!toastEl) return;
    const msgEl = $("ekTodoToastMsg");
    const undoBtn = $("ekTodoUndoBtn");
    undoEntries = Array.isArray(entries) && entries.length ? entries : null;
    if (msgEl) msgEl.textContent = msg;
    if (undoBtn) undoBtn.hidden = !undoEntries;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl?.classList.remove("show");
      undoEntries = null;
    }, undoEntries ? 4500 : 2100);
  }

  function hideUndoToast() {
    clearTimeout(toastTimer);
    toastEl?.classList.remove("show");
    undoEntries = null;
  }

  function render(animateDelay = false) {
    if (!root) return;
    const tasks = getTasks();
    const total = tasks.length;
    const doneCount = tasks.filter((t) => !!t.done).length;
    const pendingCount = total - doneCount;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    const totalPill = $("ekTodoTotalPill");
    if (totalPill) totalPill.textContent = `${total} ${total === 1 ? "task" : "tasks"}`;

    const ringProgress = $("ekTodoRingProgress");
    if (ringProgress) {
      const targetOffset = RING_CIRCUMFERENCE - (pct / 100) * RING_CIRCUMFERENCE;
      if (animateDelay) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            ringProgress.style.strokeDashoffset = String(targetOffset);
          });
        });
      } else {
        ringProgress.style.strokeDashoffset = String(targetOffset);
      }
    }

    const ringPercent = $("ekTodoRingPercent");
    if (ringPercent) ringPercent.textContent = `${pct}%`;

    const ringCaption = $("ekTodoRingCaption");
    if (ringCaption) ringCaption.textContent = `${doneCount} of ${total} done`;

    const pendingVal = $("ekTodoPendingCount");
    if (pendingVal) pendingVal.textContent = String(pendingCount);

    const pendingDot = $("ekTodoPendingDot");
    if (pendingDot) pendingDot.style.opacity = pendingCount > 0 ? "1" : "0.25";

    const clearBadge = $("ekTodoClearBadge");
    if (clearBadge) clearBadge.textContent = String(doneCount);

    const clearBtn = $("ekTodoClearBtn");
    if (clearBtn) clearBtn.disabled = doneCount === 0;

    const listEl = $("ekTodoList");
    if (!listEl) return;

    const visible = tasks.filter((t) => {
      if (activeFilter === "pending") return !t.done;
      if (activeFilter === "completed") return !!t.done;
      return true;
    });

    if (!visible.length) {
      const emptyTitle =
        activeFilter === "completed"
          ? "No completed tasks yet"
          : activeFilter === "pending"
            ? (total > 0 ? "All tasks completed!" : "No pending tasks")
            : "Your list is clear";
      const emptySub =
        activeFilter === "completed"
          ? "Tap the circle beside a task to mark it complete."
          : "Add a task above to keep your study flow moving.";
      listEl.innerHTML = `<div class="td-empty-state">
        <div class="td-empty-icon" aria-hidden="true">${SVG_CHECK}</div>
        <p class="td-empty-title">${emptyTitle}</p>
        <p class="td-empty-sub">${emptySub}</p>
      </div>`;
      return;
    }

    listEl.innerHTML = visible.map((t) => {
      const isDone = !!t.done;
      const popCls = String(justCheckedId) === String(t.id) ? " pop" : "";
      const idAttr = esc(t.id);
      return `<article class="td-task-card${isDone ? " is-done" : ""}" data-td-id="${idAttr}">
        <button type="button" class="td-check-btn${isDone ? " is-done" : ""}${popCls}" data-td-toggle="${idAttr}" aria-label="${isDone ? "Mark task pending" : "Mark task completed"}" aria-pressed="${isDone}">
          ${isDone ? SVG_CHECK : ""}
        </button>
        <span class="td-task-title" data-td-toggle="${idAttr}">${esc(t.text)}</span>
        <button type="button" class="td-btn-delete" data-td-delete="${idAttr}" aria-label="Delete task" title="Delete">
          ${SVG_CLOSE}
        </button>
      </article>`;
    }).join("");

    justCheckedId = null;

    listEl.querySelectorAll("[data-td-toggle]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.tdToggle;
        const updated = window.taskoraTasks?.toggleTask?.(id);
        if (updated) {
          justCheckedId = updated.done ? updated.id : null;
          render();
        }
      });
    });

    listEl.querySelectorAll("[data-td-delete]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.dataset.tdDelete;
        const removed = window.taskoraTasks?.deleteTask?.(id);
        if (removed) {
          render();
          showUndoToast(`Deleted "${removed.item.text}"`, [removed]);
        }
      });
    });
  }

  function buildUI() {
    view = $("tasksView");
    if (!view || view.dataset.ekTodoReady === "1") return;
    view.dataset.ekTodoReady = "1";
    view.classList.add("ek-todo-view");

    root = document.createElement("div");
    root.id = "ekTodoRoot";
    root.className = "ek-td-root";
    root.innerHTML = `
      <header class="td-header">
        <div class="td-header-copy">
          <p class="td-eyebrow">ONE STEP AT A TIME</p>
          <h1 class="td-title">To-do</h1>
        </div>
        <span class="td-count-pill" id="ekTodoTotalPill">0 tasks</span>
      </header>

      <div class="td-bento-grid" aria-label="Task progress summary">
        <article class="td-bento-card td-ring-tile">
          <div class="td-ring-container">
            <svg class="td-ring-svg" viewBox="0 0 96 96" aria-hidden="true">
              <defs>
                <linearGradient id="ekTodoRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style="stop-color:var(--td-accent-2)" />
                  <stop offset="100%" style="stop-color:var(--td-accent)" />
                </linearGradient>
              </defs>
              <circle class="td-ring-track" cx="48" cy="48" r="${RING_RADIUS}" />
              <circle class="td-ring-progress" id="ekTodoRingProgress" cx="48" cy="48" r="${RING_RADIUS}" />
            </svg>
            <span class="td-ring-percent" id="ekTodoRingPercent">0%</span>
          </div>
          <span class="td-ring-caption" id="ekTodoRingCaption">0 of 0 done</span>
        </article>

        <div class="td-right-col">
          <article class="td-bento-card td-mini-tile">
            <div class="td-mini-label-row">
              <span class="td-mini-label">Pending</span>
              <span class="td-live-dot" id="ekTodoPendingDot" aria-hidden="true"></span>
            </div>
            <div class="td-pending-value" id="ekTodoPendingCount">0</div>
          </article>

          <button type="button" class="td-bento-card td-mini-tile td-clear-tile" id="ekTodoClearBtn" disabled>
            <div class="td-mini-label-row">
              <span class="td-mini-label">Cleanup</span>
              <span class="td-clear-badge" id="ekTodoClearBadge">0</span>
            </div>
            <span class="td-clear-action">
              ${SVG_TRASH}
              <span>Clear Done</span>
            </span>
          </button>
        </div>
      </div>

      <form class="td-add-capsule" id="ekTodoAddForm" novalidate>
        <input
          type="text"
          id="ekTodoInput"
          class="td-add-input"
          maxlength="140"
          placeholder="What needs to get done?"
          autocomplete="off"
          aria-label="What needs to get done?"
        />
        <button type="submit" class="td-btn-add">+ Add</button>
      </form>

      <div class="td-filter-row" role="tablist" aria-label="Filter tasks">
        <button type="button" class="td-filter-btn active" data-td-filter="all" role="tab" aria-selected="true">All</button>
        <button type="button" class="td-filter-btn" data-td-filter="pending" role="tab" aria-selected="false">Pending</button>
        <button type="button" class="td-filter-btn" data-td-filter="completed" role="tab" aria-selected="false">Completed</button>
      </div>

      <div class="td-task-list" id="ekTodoList" aria-label="Task list"></div>
    `;
    view.prepend(root);

    const ringProgress = $("ekTodoRingProgress");
    if (ringProgress) {
      ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
      ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    }

    // Floating Undo toast portal mounted on body above the fixed 5-slot dock
    toastEl = document.createElement("div");
    toastEl.id = "ekTodoToast";
    toastEl.className = "ek-todo-portal";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.innerHTML = `
      <span class="td-toast-dot" aria-hidden="true"></span>
      <span class="td-toast-msg" id="ekTodoToastMsg"></span>
      <button type="button" class="td-btn-undo" id="ekTodoUndoBtn" hidden>Undo</button>
    `;
    document.body.append(toastEl);

    $("ekTodoUndoBtn")?.addEventListener("click", () => {
      if (!undoEntries) return;
      const toRestore = undoEntries;
      hideUndoToast();
      if (window.taskoraTasks?.restoreTasks?.(toRestore)) {
        render();
        showUndoToast("Restored!");
      }
    });

    $("ekTodoAddForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("ekTodoInput");
      const text = (input?.value || "").trim();
      if (!text) {
        input?.focus();
        return;
      }
      if (window.taskoraTasks?.addTask?.(text)) {
        if (input) input.value = "";
        justCheckedId = null;
        render();
        showUndoToast("Task added!");
      }
    });

    $("ekTodoClearBtn")?.addEventListener("click", () => {
      const removed = window.taskoraTasks?.clearDone?.() || [];
      if (!removed.length) return;
      render();
      showUndoToast(`Cleared ${removed.length} completed ${removed.length === 1 ? "task" : "tasks"}`, removed);
    });

    root.querySelectorAll("[data-td-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.dataset.tdFilter || "all";
        root.querySelectorAll("[data-td-filter]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("active", on);
          b.setAttribute("aria-selected", String(on));
        });
        render();
      });
    });

    new MutationObserver(() => {
      if (!view.classList.contains("active")) hideUndoToast();
      else render(true);
    }).observe(view, { attributes: true, attributeFilter: ["class"] });

    window.addEventListener("taskora-state-changed", () => render(false));
    window.addEventListener("taskora-cloud-loaded", () => render(true));

    render(true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI, { once: true });
  } else {
    buildUI();
  }
})();
