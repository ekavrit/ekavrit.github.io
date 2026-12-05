import { App } from "@capacitor/app";

(() => {
  "use strict";
  const getActiveView = () => document.querySelector(".view.active")?.id || "dashboardView";
  let currentView = getActiveView();
  const viewStack = [currentView];
  let restoring = false;

  history.replaceState({ ...(history.state || {}), taskoraView: currentView }, "", location.href);

  function activateView(id) {
    const target = document.getElementById(id);
    if (!target || !target.classList.contains("view")) return;
    restoring = true;
    document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === id));
    document.querySelectorAll(".nav-item").forEach(button => {
      button.classList.toggle("active", button.dataset.nav === id);
    });
    currentView = id;
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => { restoring = false; });
  }

  const observer = new MutationObserver(() => {
    if (restoring) return;
    const nextView = getActiveView();
    if (!nextView || nextView === currentView) return;
    currentView = nextView;
    viewStack.push(nextView);
    history.pushState({ taskoraView: nextView }, "", location.href);
  });

  observer.observe(document.querySelector("main") || document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["class"]
  });

  window.addEventListener("popstate", event => {
    const target = event.state?.taskoraView || "dashboardView";
    while (viewStack.length > 1 && viewStack[viewStack.length - 1] !== target) viewStack.pop();
    if (viewStack[viewStack.length - 1] !== target) viewStack.push(target);
    activateView(target);
  });

  let calculatorCanGoBack = false;
  window.addEventListener("message", event => {
    const frame = document.querySelector("#calculatorView iframe");
    if (event.origin !== location.origin || !frame || event.source !== frame.contentWindow) return;
    if (event.data?.type === "taskora-calculator-state") {
      calculatorCanGoBack = !!event.data.canGoBack;
    }
  });

  App.addListener("backButton", () => {
    if (currentView === "calculatorView" && calculatorCanGoBack) {
      const frame = document.querySelector("#calculatorView iframe");
      frame?.contentWindow?.postMessage({ type: "taskora-calculator-back" }, location.origin);
      return;
    }
    if (currentView !== "dashboardView" && viewStack.length > 1) {
      history.back();
    } else {
      App.exitApp();
    }
  }).catch(error => console.warn("Taskora back navigation listener unavailable:", error));
})();
