import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

(() => {
  "use strict";
  const KEY = "taskora-screens-v1";
  const BASE_ID = 62000;
  const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const TUNES = [
    { name: "Sunrise Glow", id: "taskora_alarm_sunrise_glow_v1", sound: "sunrise_glow" },
    { name: "Soft Chimes", id: "taskora_alarm_soft_chimes_v1", sound: "soft_chimes" },
    { name: "Morning Birds", id: "taskora_alarm_morning_birds_v1", sound: "morning_birds" },
    { name: "Gentle Piano", id: "taskora_alarm_gentle_piano_v1", sound: "gentle_piano" },
    { name: "Calm Harp", id: "taskora_alarm_calm_harp_v1", sound: "calm_harp" }
  ];
  const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  const $ = id => document.getElementById(id);
  const toast = message => {
    const el = $("toast");
    if (el) { el.textContent = message; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2800); }
  };
  const readData = () => {
    try { const value = JSON.parse(localStorage.getItem(KEY) || "{}"); return value && typeof value === "object" ? value : {}; }
    catch { return {}; }
  };
  let data = readData();
  let alarms = Array.isArray(data.alarms) ? data.alarms : [];
  // Migrate the previous single-alarm format without losing its schedule.
  if (!alarms.length && data.alarm && data.alarm.time) {
    alarms = [{ ...data.alarm, id: "legacy-" + Date.now(), enabled: true, scheduleIds: [] }];
  }
  const persist = () => {
    data.alarms = alarms;
    if (alarms.length) data.alarm = alarms[0];
    else delete data.alarm;
    localStorage.setItem(KEY, JSON.stringify(data));
    localStorage.setItem("taskora_alarms", JSON.stringify(alarms));
  };
  const persistAndSync = () => {
    persist();
    const cloud = window.taskoraCloud;
    if (cloud?.getUser?.() && cloud.saveAlarms) cloud.saveAlarms(alarms).catch(error => console.warn("Alarm cloud sync failed:", error));
  };
  const stableBase = id => {
    let hash = 0;
    for (let i = 0; i < String(id).length; i++) hash = (hash * 31 + String(id).charCodeAt(i)) >>> 0;
    return BASE_ID + (hash % 100000) * 8;
  };
  const channelFor = tune => TUNES[Math.max(0, Math.min(4, Number(tune) || 0))];
  const channelSetup = async () => {
    const existing = await LocalNotifications.listChannels();
    const known = new Set((existing.channels || []).map(channel => channel.id));
    for (const tune of TUNES) {
      if (!known.has(tune.id)) {
        await LocalNotifications.createChannel({
          id: tune.id, name: tune.name + " alarm",
          description: "Taskora gentle alarm: " + tune.name,
          sound: tune.sound, importance: 5, visibility: 1,
          vibration: true, lights: true, lightColor: "#D98AA7"
        });
      }
    }
  };
  const permissionState = async () => {
    const notifications = await LocalNotifications.checkPermissions();
    let exact = "denied";
    try {
      const result = await LocalNotifications.checkExactNotificationSetting();
      exact = result?.exact_alarm || "denied";
    } catch (error) {
      console.warn("Exact alarm permission check failed:", error);
    }
    return { notifications: notifications.display, exact };
  };
  const updatePermissionUI = async () => {
    const panel = $("alarmPermissionPanel");
    if (!panel || !native) return;
    const status = await permissionState();
    $("alarmNotificationPermissionText").textContent =
      status.notifications === "granted" ? "Notifications: allowed ✓" : "Notifications are off. Allow them to show alarm alerts.";
    $("alarmExactPermissionText").textContent =
      status.exact === "granted" ? "Exact alarms: allowed ✓" : "Exact alarms are not allowed. Android may delay or skip scheduled alarms.";
    $("enableAlarmNotifications").hidden = status.notifications === "granted";
    $("openExactAlarmSettings").hidden = status.exact === "granted";
    panel.hidden = false;
  };
  const ensurePermissions = async () => {
    let status = await permissionState();
    if (status.notifications !== "granted") {
      const result = await LocalNotifications.requestPermissions();
      status.notifications = result.display;
    }
    await updatePermissionUI();
    if (status.notifications !== "granted") throw new Error("Please allow Taskora notifications.");
    if (status.exact !== "granted") throw new Error("Please allow Taskora under Android Settings → Alarms & reminders.");
  };
  const alarmNotificationIds = alarm => Array.isArray(alarm.scheduleIds) ? alarm.scheduleIds : [];
  const cancelAlarm = async alarm => {
    const ids = alarmNotificationIds(alarm);
    if (native && ids.length) {
      await LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) });
    }
    alarm.scheduleIds = [];
  };
  const nextOneTimeDate = time => {
    const [hour, minute] = time.split(":").map(Number);
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 1);
    return date;
  };
  const buildNotifications = alarm => {
    const tune = channelFor(alarm.tune);
    const base = stableBase(alarm.id);
    const common = {
      title: alarm.name || "Taskora alarm",
      body: "Your alarm time is here. Open Taskora to manage it.",
      channelId: tune.id, ongoing: false, autoCancel: true
    };
    if (Array.isArray(alarm.days) && alarm.days.length) {
      return alarm.days.map(day => ({
        ...common, id: base + Number(day),
        schedule: {
          on: {
            weekday: Number(day) === 6 ? 1 : Number(day) + 2,
            hour: Number(alarm.time.slice(0, 2)),
            minute: Number(alarm.time.slice(3, 5)), second: 0
          },
          allowWhileIdle: true
        }
      }));
    }
    const at = alarm.nextAt ? new Date(alarm.nextAt) : nextOneTimeDate(alarm.time);
    return [{ ...common, id: base + 7, schedule: { at, allowWhileIdle: true } }];
  };
  const scheduleAlarm = async alarm => {
    if (!native) return;
    await ensurePermissions();
    await channelSetup();
    await cancelAlarm(alarm);
    const notifications = buildNotifications(alarm);
    await LocalNotifications.schedule({ notifications });
    alarm.scheduleIds = notifications.map(item => item.id);
  };
  const addPermissionPanel = () => {
    const root = document.querySelector('[data-watch-pane="alarm"]') || $("alarmPanel");
    if (!root || $("alarmPermissionPanel")) return;
    const panel = document.createElement("article");
    panel.id = "alarmPermissionPanel";
    panel.className = "surface-card alarm-permission-panel";
    panel.innerHTML = `
      <h2>Alarm permissions</h2>
      <p id="alarmNotificationPermissionText" class="muted small">Checking notifications…</p>
      <button id="enableAlarmNotifications" class="save-alarm">Allow notifications</button>
      <p id="alarmExactPermissionText" class="muted small">Checking exact alarms…</p>
      <button id="openExactAlarmSettings" class="save-alarm">Open Alarms & reminders settings</button>
      <button id="showBatteryGuide" class="text-btn">Battery Unrestricted guide</button>
      <div id="batteryGuide" class="battery-guide" hidden><strong>Oppo / Android battery setting</strong>
        <ol><li>Settings → Apps → Taskora.</li><li>Battery usage → Unrestricted.</li><li>If available, enable Auto launch / Allow auto start.</li><li>Do not Force stop Taskora if alarms are needed.</li></ol>
      </div>`;
    const card = root.querySelector(".next-alarm") || root.querySelector(".alarm-card");
    (card || root.firstElementChild)?.insertAdjacentElement("afterend", panel);
    $("enableAlarmNotifications").onclick = async () => {
      try { await LocalNotifications.requestPermissions(); await updatePermissionUI(); }
      catch (_) { toast("Could not request notification permission."); }
    };
    $("openExactAlarmSettings").onclick = async () => {
      try { await LocalNotifications.changeExactNotificationSetting(); }
      catch (_) { toast("Android Settings → Apps → Special app access → Alarms & reminders."); }
      setTimeout(() => updatePermissionUI().catch(() => {}), 1200);
    };
    $("showBatteryGuide").onclick = () => { $("batteryGuide").hidden = !$("batteryGuide").hidden; };
    panel.hidden = !native;
  };
  const confirmInPage = message => new Promise(resolve => {
    const old = $("alarmConfirm"); if (old) old.remove();
    const overlay = document.createElement("div"); overlay.id = "alarmConfirm"; overlay.className = "community-confirm-backdrop";
    const card = document.createElement("section"); card.className = "community-confirm-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
    const title = document.createElement("h3"); title.textContent = message;
    const actions = document.createElement("div"); actions.className = "community-confirm-actions";
    const cancel = document.createElement("button"); cancel.className = "community-confirm-cancel"; cancel.textContent = "Cancel";
    const yes = document.createElement("button"); yes.className = "community-confirm-yes"; yes.textContent = "Yes";
    actions.append(cancel, yes); card.append(title, actions); overlay.append(card); document.body.append(overlay);
    const done = value => { overlay.remove(); resolve(value); };
    cancel.onclick = () => done(false); yes.onclick = () => done(true);
    overlay.onclick = e => { if (e.target === overlay) done(false); }; yes.focus();
  });
  const ensureList = () => {
    let list = $("yourAlarms");
    if (!list) {
      list = document.createElement("section"); list.id = "yourAlarms"; list.className = "your-alarms";
      const save = $("saveAlarm");
      if (save) save.insertAdjacentElement("afterend", list);
      else $("alarmPanel")?.append(list);
    }
    return list;
  };
  const renderList = () => {
    const list = ensureList();
    const sorted = [...alarms].sort((a, b) => String(a.time).localeCompare(String(b.time)));
    list.replaceChildren();
    const heading = document.createElement("h2"); heading.className = "subsection-title"; heading.textContent = "Your alarms"; list.append(heading);
    if (!sorted.length) {
      const empty = document.createElement("p"); empty.className = "muted small"; empty.textContent = "No alarms saved yet."; list.append(empty); return;
    }
    sorted.forEach(alarm => {
      const item = document.createElement("article"); item.className = "your-alarm-row";
      const details = document.createElement("div"); details.className = "your-alarm-details";
      const time = document.createElement("strong"); time.className = "your-alarm-time"; time.textContent = alarm.time || "--:--";
      const tune = document.createElement("span"); tune.textContent = channelFor(alarm.tune).name;
      const days = document.createElement("small"); days.textContent = alarm.days?.length ? alarm.days.map(d => DAY_NAMES[d]).join(" · ") : "One time";
      details.append(time, tune, days);
      const toggle = document.createElement("input"); toggle.type = "checkbox"; toggle.className = "your-alarm-toggle"; toggle.checked = alarm.enabled !== false; toggle.setAttribute("aria-label", "Turn alarm on or off");
      toggle.onchange = async () => {
        const previous = alarm.enabled !== false; alarm.enabled = toggle.checked;
        try {
          if (alarm.enabled) { alarm.nextAt = alarm.days?.length ? null : nextOneTimeDate(alarm.time).getTime(); await scheduleAlarm(alarm); }
          else await cancelAlarm(alarm);
          persistAndSync(); renderList();
        } catch (error) { alarm.enabled = previous; toggle.checked = previous; toast(error.message || "Could not change alarm."); }
      };
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "your-alarm-delete"; remove.textContent = "🗑"; remove.setAttribute("aria-label", "Delete alarm");
      remove.onclick = async () => {
        if (!(await confirmInPage("Delete this alarm?"))) return;
        try { await cancelAlarm(alarm); alarms = alarms.filter(a => a.id !== alarm.id); persistAndSync(); renderList(); toast("Alarm deleted."); }
        catch (error) { toast(error.message || "Could not delete alarm."); }
      };
      item.append(details, toggle, remove); list.append(item);
    });
  };
  const saveNewAlarm = async () => {
    const picker = $("alarmTimePicker"), name = $("alarmName");
    const selected = document.querySelector("#tuneList .tune-row.selected");
    if (!picker?.value || !selected) { toast("Choose a time and tune first."); return; }
    const days = [...document.querySelectorAll("#alarmDays [data-day].on")].map(button => Number(button.dataset.day)).sort();
    const alarm = {
      id: "alarm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      time: picker.value, name: (name?.value || "").trim(), days,
      tune: [...document.querySelectorAll("#tuneList .tune-row")].indexOf(selected),
      nextAt: days.length ? null : nextOneTimeDate(picker.value).getTime(),
      enabled: true, scheduleIds: []
    };
    try {
      if (native) await scheduleAlarm(alarm);
      alarms.push(alarm); persistAndSync(); renderList();
      const state = $("savedAlarmState");
      if (state) state.textContent = "Alarm saved · " + alarm.time;
      toast(native ? "Alarm scheduled." : "Alarm saved on this device.");
    } catch (error) { console.error(error); toast(error.message || "Could not save alarm."); }
  };
  const restoreCloudAlarms = async () => {
    const cloud = window.taskoraCloud;
    if (!cloud?.getUser?.() || !cloud.loadAlarms) return;
    try {
      const remote = await cloud.loadAlarms();
      if (remote.length) {
        for (const old of alarms) { try { await cancelAlarm(old); } catch (_) {} }
        alarms = remote.filter(item => item && item.id && item.time).slice(0, 100);
        for (const alarm of alarms) if (alarm.enabled !== false && native) await scheduleAlarm(alarm);
        persist(); renderList();
      } else if (alarms.length) {
        await cloud.saveAlarms(alarms);
      }
    } catch (error) { console.warn("Could not restore cloud alarms:", error); }
  };
  window.addEventListener("taskora-auth-state", event => {
    if (event.detail?.signedIn) restoreCloudAlarms();
  });
  const init = async () => {
    addPermissionPanel(); ensureList(); renderList();
    const save = $("saveAlarm");
    if (save) save.onclick = saveNewAlarm;
    if (!native) {
      const note = document.createElement("p"); note.className = "muted small alarm-browser-note";
      note.textContent = "Browser alarms work only while this page remains open. Install the Android app for system-scheduled alerts.";
      $("alarmPanel")?.append(note); return;
    }
    try {
      // Remove notifications created by the previous single-alarm implementation.
      try { await LocalNotifications.cancel({ notifications: Array.from({ length: 8 }, (_, index) => ({ id: 61000 + index })) }); } catch (_) {}
      const status = await permissionState();
      if (status.notifications === "prompt" || status.notifications === "prompt-with-rationale") {
        await LocalNotifications.requestPermissions();
      }
      await updatePermissionUI();
      const now = Date.now();
      for (const alarm of alarms) {
        if (alarm.enabled === false) continue;
        if (!alarm.days?.length && alarm.nextAt && Number(alarm.nextAt) <= now) {
          alarms = alarms.filter(item => item.id !== alarm.id);
          continue;
        }
        await scheduleAlarm(alarm);
      }
      persist(); renderList();
    } catch (error) {
      console.warn("Taskora alarm initialization:", error);
      toast(error.message || "Alarm setup needs permission.");
    }
    document.addEventListener("visibilitychange", async () => {
      if (document.hidden) return;
      try {
        await updatePermissionUI();
        const status = await permissionState();
        if (status.notifications === "granted" && status.exact === "granted") {
          for (const alarm of alarms) if (alarm.enabled !== false) await scheduleAlarm(alarm);
          persist();
          renderList();
        }
      } catch (error) { console.warn("Alarm resume scheduling failed:", error); }
    });
  };
  const save = $("saveAlarm");
  if (save) save.onclick = saveNewAlarm;
  window.TaskoraAlarm = { isNative: native, schedule: scheduleAlarm, cancel: cancelAlarm };
  window.addEventListener("taskora-alarms-changed", async event => {
    const next = Array.isArray(event.detail?.alarms) ? event.detail.alarms.slice(0, 100) : [];
    for (const old of alarms) { if (!next.some(item => item.id === old.id)) { try { await cancelAlarm(old); } catch (_) {} } }
    alarms = next;
    if (native) { for (const alarm of alarms) { if (alarm.enabled !== false) { try { await scheduleAlarm(alarm); } catch (error) { console.warn("Alarm reschedule failed:", error); } } else { try { await cancelAlarm(alarm); } catch (_) {} } } }
    persist(); renderList();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();