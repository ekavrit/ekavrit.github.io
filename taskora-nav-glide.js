/* Animated active dock pill and directional screen glide. No navigation or data logic is changed. */
(() => {
  "use strict";
  const nav = document.querySelector(".bottom-nav");
  if (!nav) return;

  const primaryOrder = ["dashboardView", "tasksView", "moreView", "timetableView", "profilePanel"];
  let currentView = document.querySelector(".view.active")?.id || "dashboardView";
  let pillFrame = 0;
  let lastPillTarget = "";

  function activeNavItem() {
    return nav.querySelector(".nav-item.active");
  }

  function updatePill() {
    cancelAnimationFrame(pillFrame);
    pillFrame = requestAnimationFrame(() => {
      const item = activeNavItem();
      if (!item) return;
      const navRect = nav.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const x = itemRect.left - navRect.left;
      const y = itemRect.top - navRect.top;
      nav.style.setProperty("--ekavrit-pill-x", x + "px");
      nav.style.setProperty("--ekavrit-pill-y", y + "px");
      nav.style.setProperty("--ekavrit-pill-width", itemRect.width + "px");
      nav.style.setProperty("--ekavrit-pill-height", itemRect.height + "px");
      nav.dataset.ekavritActive = item.dataset.nav || "";
      nav.classList.add("ekavrit-pill-ready");
      lastPillTarget = item.dataset.nav || item.id || "";
    });
  }

  function glideScreen(nextView) {
    if (!nextView || nextView === currentView) return;
    const oldIndex = primaryOrder.indexOf(currentView);
    const nextIndex = primaryOrder.indexOf(nextView);
    const direction = oldIndex >= 0 && nextIndex >= 0 && nextIndex < oldIndex ? "backward" : "forward";
    const target = document.getElementById(nextView);
    currentView = nextView;
    if (!target) return;

    target.classList.remove("ekavrit-glide-forward", "ekavrit-glide-backward");
    void target.offsetWidth;
    target.classList.add(direction === "backward" ? "ekavrit-glide-backward" : "ekavrit-glide-forward");
    target.addEventListener("animationend", () => {
      target.classList.remove("ekavrit-glide-forward", "ekavrit-glide-backward");
    }, { once: true });
    updatePill();
  }

  const observer = new MutationObserver(() => {
    const nextView = document.querySelector(".view.active")?.id || currentView;
    if (nextView !== currentView) glideScreen(nextView);
    else {
      const target = activeNavItem();
      const key = target?.dataset.nav || target?.id || "";
      if (key !== lastPillTarget) updatePill();
    }
  });
  observer.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["class"]
  });

  window.addEventListener("resize", updatePill, { passive: true });
  window.addEventListener("orientationchange", updatePill, { passive: true });
  updatePill();
})();
