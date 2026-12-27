/* Browser-only navigation history. Native Capacitor back handling remains in taskora-navigation.bundle.js. */
(() => {
  "use strict";
  const cap = window.Capacitor;
  if (cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform() && cap.getPlatform?.() === "android") return;

  const BASE_INDEX = 0;
  let restoring = false, scheduled = false, lastSnapshot = null;
  let historyIndex = BASE_INDEX;

  const activeViewId = () => document.querySelector(".view.active")?.id || "dashboardView";
  const viewName = id => id === "dashboardView" ? "home" : id.replace(/View$/, "").replace(/-screen$/, "").replace(/([A-Z])/g, "-$1").toLowerCase();

  function isVisible(el) {
    if (!el || el.hidden || el.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  }
  function getOverlays() {
    const selectors = [
      ".comm-modal-backdrop.open", "#commRoomOverlay.open",
      "#anuHistoryDrawer.open", "#anuHistoryBackdrop.open", "#anuLightbox:not([hidden])",
      ".modal-backdrop.open", ".modal.open", ".watch-modal-backdrop:not([hidden])",
      ".watch-modal.open", ".alarm-modal.open", ".drawer.open", ".lightbox.open",
      ".sheet.open", ".bottom-sheet.open", ".theme-modal.open",
      "[role='dialog'].open", "[data-overlay].open",
      "#sessionForm:not([hidden])", "#timerComplete:not([hidden])", "#alarmRinging:not([hidden])"
    ];
    const found = new Set();
    selectors.forEach(selector => document.querySelectorAll(selector).forEach(el => {
      if (el.classList.contains("open") || isVisible(el)) found.add(el.id || String(el.className || el.tagName.toLowerCase()));
    }));
    return [...found].map(String).sort();
  }
  function getNestedView(viewId) {
    if (viewId === "communityView") {
      if (document.getElementById("commRoomOverlay")?.classList.contains("open")) return "community-room";
      const tab = document.querySelector("#commTabDoubts.active, #commTabStudy.active");
      if (tab) return tab.id;
    }
    if (viewId === "moreView") {
      const formula = document.getElementById("formulaPanel"), game = document.getElementById("gamePanel");
      if (formula && !formula.hidden) return "formulaPanel";
      if (game && !game.hidden) return "gamePanel";
      const watchTab = document.querySelector('#moreView [data-watch].active');
      if (watchTab) return "watch:" + watchTab.dataset.watch;
    }
    return null;
  }
  function snapshot() {
    const viewId = activeViewId(), overlays = getOverlays();
    return { view: viewName(viewId), viewId, modal: overlays[0] || null, overlays, nested: getNestedView(viewId) };
  }
  function sameState(a,b) {
    return !!a && !!b && a.viewId===b.viewId && a.modal===b.modal && a.nested===b.nested &&
      JSON.stringify(a.overlays||[])===JSON.stringify(b.overlays||[]);
  }
  const authLocked = () => document.body.classList.contains("auth-locked");
  const loginState = () => ({view:"login",viewId:"authGate",modal:null,overlays:[],nested:null,ekAuthGate:true,ekavritHistory:true,ekavritIndex:BASE_INDEX});
  function pushSnapshot(next) {
    if (restoring || authLocked() || sameState(lastSnapshot,next)) return;
    if (sameState(history.state,next)) { lastSnapshot=next; return; }
    historyIndex=Math.max(historyIndex,Number(history.state?.ekavritIndex)||BASE_INDEX)+1;
    history.pushState({...next,ekavritHistory:true,ekavritIndex:historyIndex},"");
    lastSnapshot=next;
  }
  function syncFromDom() {
    scheduled=false;
    if(restoring||authLocked())return;
    const next=snapshot();
    const previousOverlays=lastSnapshot?.overlays||[];
    const dismissed=previousOverlays.some(id=>!next.overlays.includes(id));
    if(dismissed&&next.overlays.length<previousOverlays.length&&history.state?.ekavritHistory&&Number(history.state?.ekavritIndex)>BASE_INDEX){
      restoring=true;history.back();return;
    }
    pushSnapshot(next);
  }
  function scheduleSync() {
    if(restoring||scheduled||authLocked())return;
    scheduled=true;
    queueMicrotask(syncFromDom);
  }
  function setActiveView(viewId) {
    const target=document.getElementById(viewId);
    if(!target?.classList.contains("view"))return;
    document.querySelectorAll(".view").forEach(view=>view.classList.toggle("active",view.id===viewId));
    document.querySelectorAll(".nav-item").forEach(button=>{
      const nav=button.dataset.nav||(button.id==="profileNav"?"profilePanel":"");
      button.classList.toggle("active",nav===viewId);
    });
    window.scrollTo({top:0,behavior:"instant"});
  }
  function restoreHistoryState(state) {
    if (authLocked() || state?.ekAuthGate) {
      historyIndex = BASE_INDEX;
      lastSnapshot = null;
      history.replaceState(loginState(), "");
      return;
    }
    restoring=true;
    historyIndex=Math.max(BASE_INDEX,Number(state?.ekavritIndex)||BASE_INDEX);
    const viewId=state?.viewId||(state?.view==="home"?"dashboardView":null)||"dashboardView";
    window.dispatchEvent(new CustomEvent("taskora-history-pop",{detail:{state:state||{}}}));

    const formula=document.getElementById("formulaPanel"),game=document.getElementById("gamePanel");
    if(formula)formula.hidden=state?.nested!=="formulaPanel";
    if(game)game.hidden=state?.nested!=="gamePanel";
    const more=document.getElementById("moreView");
    if(more)more.hidden=state?.nested==="formulaPanel"||state?.nested==="gamePanel";
    if(document.getElementById("sessionForm")&&!state?.overlays?.includes("sessionForm"))document.getElementById("closeSession")?.click();

    // Generic popup/sheet fallback; feature-owned overlays are cleaned by their own listeners.
    document.querySelectorAll(".modal-backdrop.open,.modal.open,.sheet.open,.bottom-sheet.open,.theme-modal.open,[data-overlay].open").forEach(el=>{
      if(!state?.overlays?.includes(el.id||String(el.className||el.tagName.toLowerCase()))){el.classList.remove("open");el.setAttribute("aria-hidden","true")}
    });
    if(typeof state?.nested==="string"&&state.nested.startsWith("watch:")){
      document.querySelector('#moreView [data-watch="'+state.nested.slice(6)+'"]')?.click();
    }
    setActiveView(viewId);
    lastSnapshot=snapshot();
    requestAnimationFrame(()=>{lastSnapshot=snapshot();restoring=false});
  }

  // Preserve the existing URL/path and establish the appropriate base entry.
  const initial={view:"home",viewId:"dashboardView",modal:null,overlays:[],nested:null,ekavritHistory:true,ekavritIndex:BASE_INDEX};
  history.replaceState(authLocked()?loginState():initial,"");
  historyIndex=BASE_INDEX;
  lastSnapshot=authLocked()?null:snapshot();

  const observer=new MutationObserver(scheduleSync);
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["class","hidden","aria-hidden","style"]});
  window.addEventListener("popstate",event=>restoreHistoryState(event.state||initial));
  window.addEventListener("taskora-auth-unlocked",()=>{
    historyIndex=BASE_INDEX;
    history.replaceState(initial,"");
    lastSnapshot=snapshot();
  });
  window.addEventListener("taskora-auth-state",event=>{
    if(!event.detail?.signedIn){
      historyIndex=BASE_INDEX;
      lastSnapshot=null;
      history.replaceState(loginState(),"");
    }
  });

  // Existing in-app Back controls consume the same entry when one exists.
  document.addEventListener("click",event=>{
    if(authLocked())return;
    const backControl=event.target.closest("[data-back],[data-screen-back],.sub-back,#aiBackButton,#commBackBtn,[data-history-back]");
    if(!backControl||backControl.disabled)return;
    const index=Number(history.state?.ekavritIndex);
    if(history.state?.ekavritHistory&&Number.isFinite(index)&&index>BASE_INDEX){
      event.preventDefault();event.stopImmediatePropagation();history.back();
    }
  },true);
})();
