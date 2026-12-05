import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

(() => {
  "use strict";

  const KEY = "taskora-screens-v1";
  const BASE_ID = 61000;
  const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const TUNES = [
    { name: "Sunrise", id: "taskora_alarm_sunrise_v1", sound: "sunrise" },
    { name: "Soft Chime", id: "taskora_alarm_soft_chime_v1", sound: "soft_chime" },
    { name: "Lo-fi Beep", id: "taskora_alarm_lofi_beep_v1", sound: "lofi_beep" },
    { name: "Morning Birds", id: "taskora_alarm_morning_birds_v1", sound: "morning_birds" },
    { name: "Digital Pulse", id: "taskora_alarm_digital_pulse_v1", sound: "digital_pulse" }
  ];
  const AlarmBridge = registerPlugin("AlarmBridge");
  const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  const $ = id => document.getElementById(id);
  const toast = message => {
    const el = $("toast");
    if (el) { el.textContent = message; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2600); }
  };
  const readData = () => {
    try { const value = JSON.parse(localStorage.getItem(KEY) || "{}"); return value && typeof value === "object" ? value : {}; }
    catch { return {}; }
  };
  const writeAlarm = alarm => {
    const data = readData();
    if (alarm) data.alarm = alarm; else delete data.alarm;
    localStorage.setItem(KEY, JSON.stringify(data));
  };
  const ids = () => Array.from({ length: 8 }, (_, index) => BASE_ID + index);
  const channelId = tune => TUNES[Math.max(0, Math.min(4, Number(tune) || 0))].id;
  const channelSetup = async () => {
    const existing = await LocalNotifications.listChannels();
    const known = new Set((existing.channels || []).map(channel => channel.id));
    for (let i = 0; i < TUNES.length; i++) {
      if (!known.has(TUNES[i].id)) {
        await LocalNotifications.createChannel({
          id: TUNES[i].id,
          name: TUNES[i].name + " alarm",
          description: "Taskora alarm sound: " + TUNES[i].name,
          sound: TUNES[i].sound,
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: "#D98AA7"
        });
      }
    }
  };
  const permissionState = async () => {
    const notifications = await LocalNotifications.checkPermissions();
    let exact = { exact_alarm: "granted" };
    try { exact = await LocalNotifications.checkExactNotificationSetting(); } catch (_) {}
    return { notifications: notifications.display, exact: exact.exact_alarm || "granted" };
  };
  const updatePermissionUI = async () => {
    const panel = $("alarmPermissionPanel");
    if (!panel || !native) return;
    const status = await permissionState();
    const notificationText = $("alarmNotificationPermissionText");
    const exactText = $("alarmExactPermissionText");
    const notificationButton = $("enableAlarmNotifications");
    const exactButton = $("openExactAlarmSettings");
    if (notificationText) notificationText.textContent = status.notifications === "granted" ? "Notifications: allowed ✓" : "Notifications are off. Allow them so your alarm can appear and play sound.";
    if (exactText) exactText.textContent = status.exact === "granted" ? "Exact alarms: allowed ✓" : "Exact alarms are off. Android may delay your alarm until this is enabled.";
    if (notificationButton) notificationButton.hidden = status.notifications === "granted";
    if (exactButton) exactButton.hidden = status.exact === "granted";
    panel.hidden = false;
  };
  const ensurePermissions = async () => {
    let status = await permissionState();
    if (status.notifications !== "granted") {
      const requested = await LocalNotifications.requestPermissions();
      status.notifications = requested.display;
    }
    await updatePermissionUI();
    if (status.notifications !== "granted") {
      toast("Please allow Taskora notifications first.");
      return false;
    }
    if (status.exact !== "granted") {
      toast("Please allow Alarms & reminders in Android settings.");
      return false;
    }
    return true;
  };
  const cancelSchedules = async () => {
    try { await LocalNotifications.cancel({ notifications: ids().map(id => ({ id })) }); } catch (_) {}
    if (native) {
      try { await AlarmBridge.clearBootAlarms(); } catch (error) { console.warn("Could not clear reboot alarms", error); }
    }
  };
  const nextOneTimeDate = time => {
    const [hour, minute] = time.split(":").map(Number);
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 1);
    return date;
  };
  const buildNotifications = alarm => {
    const tune = TUNES[Number(alarm.tune)] || TUNES[0];
    const common = {
      title: alarm.name || "Taskora alarm",
      body: "Your alarm time is here. Open Taskora to manage it.",
      channelId: tune.id,
      ongoing: false,
      autoCancel: true,
      smallIcon: "ic_launcher"
    };
    if (Array.isArray(alarm.days) && alarm.days.length) {
      return alarm.days.map(day => ({
        ...common,
        id: BASE_ID + Number(day),
        schedule: {
          on: {
            weekday: Number(day) === 6 ? 1 : Number(day) + 2,
            hour: Number(alarm.time.slice(0, 2)),
            minute: Number(alarm.time.slice(3, 5)),
            second: 0
          },
          allowWhileIdle: true
        }
      }));
    }
    const at = alarm.nextAt ? new Date(alarm.nextAt) : nextOneTimeDate(alarm.time);
    return [{ ...common, id: BASE_ID + 7, schedule: { at, allowWhileIdle: true } }];
  };
  const scheduleAlarm = async alarm => {
    if (!native) return;
    if (!(await ensurePermissions())) throw new Error("Alarm permissions are not ready.");
    await channelSetup();
    await cancelSchedules();
    const notifications = buildNotifications(alarm);
    await LocalNotifications.schedule({ notifications });
    try { await AlarmBridge.saveAlarm({ alarmJson: JSON.stringify(alarm) }); }
    catch (error) { console.warn("Reboot backup could not be saved", error); }
  };
  const addPermissionPanel = () => {
    const alarm = $("alarmPanel");
    if (!alarm || $("alarmPermissionPanel")) return;
    const panel = document.createElement("article");
    panel.id = "alarmPermissionPanel";
    panel.className = "surface-card alarm-permission-panel";
    panel.innerHTML = `
      <h2>Alarm permissions</h2>
      <p id="alarmNotificationPermissionText" class="muted small">Checking notification permission…</p>
      <button id="enableAlarmNotifications" class="save-alarm">Allow notifications</button>
      <p id="alarmExactPermissionText" class="muted small">Checking exact-alarm permission…</p>
      <button id="openExactAlarmSettings" class="save-alarm">Open Alarms & reminders settings</button>
      <button id="showBatteryGuide" class="text-btn">Battery Unrestricted guide</button>
      <div id="batteryGuide" class="battery-guide" hidden>
        <strong>Oppo / Android battery setting</strong>
        <ol>
          <li>Open phone Settings → Apps → App management → Taskora.</li>
          <li>Open Battery usage / Battery settings.</li>
          <li>Select Unrestricted (or Allow background activity).</li>
          <li>If available, enable Auto launch / Allow auto start for Taskora.</li>
          <li>Do not use Force stop if you need alarms.</li>
        </ol>
        <p class="muted small">Menu names differ by Android version. These settings improve reliability but cannot override every manufacturer restriction.</p>
      </div>`;
    const alarmCard = alarm.querySelector(".alarm-card");
    (alarmCard || alarm.firstElementChild)?.insertAdjacentElement("afterend", panel);
    $("enableAlarmNotifications").onclick = async () => {
      try { await LocalNotifications.requestPermissions(); await updatePermissionUI(); }
      catch (error) { toast("Could not request notification permission."); }
    };
    $("openExactAlarmSettings").onclick = async () => {
      try { await LocalNotifications.changeExactNotificationSetting(); }
      catch (error) { toast("Open Settings → Apps → Taskora → Alarms & reminders."); }
      setTimeout(updatePermissionUI, 900);
    };
    $("showBatteryGuide").onclick = () => { $("batteryGuide").hidden = !$("batteryGuide").hidden; };
    const browserNote = document.createElement("p");
    browserNote.className = "muted small alarm-browser-note";
    browserNote.textContent = "Browser mode: Web Audio alarm works only while this page remains open. For a dependable alarm when the app is closed or the screen is locked, install the Android Taskora app.";
    panel.hidden = !native;
    if (!native) alarm.append(browserNote);
  };
  const addDeleteButton = () => {
    const save = $("saveAlarm");
    if (!save || $("deleteAlarm")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.id = "deleteAlarm";
    button.className = "text-btn alarm-delete";
    button.textContent = "Delete alarm";
    save.insertAdjacentElement("afterend", button);
    button.onclick = async () => {
      if (native) await cancelSchedules();
      writeAlarm(null);
      const saved = $("savedAlarmState");
      if (saved) saved.textContent = "No alarm saved.";
      const picker = $("alarmTimePicker");
      const name = $("alarmName");
      if (picker) picker.value = "";
      if (name) name.value = "";
      document.querySelectorAll("#alarmDays [data-day]").forEach(day => { day.classList.remove("on"); day.setAttribute("aria-pressed", "false"); });
      document.querySelectorAll("#tuneList .tune-row").forEach(row => { row.classList.remove("selected"); const radio = row.querySelector(".tune-radio"); if (radio) { radio.textContent = "○"; radio.setAttribute("aria-pressed", "false"); } });
      if (save) save.disabled = true;
      toast("Alarm deleted.");
    };
  };
  const initNative = async () => {
    addPermissionPanel();
    addDeleteButton();
    try {
      const saved = readData().alarm;
      if (saved && !((saved.days || []).length) && saved.nextAt && Number(saved.nextAt) <= Date.now()) {
        writeAlarm(null);
      }
      let beforePrompt = await permissionState();
      if (beforePrompt.notifications === "prompt" || beforePrompt.notifications === "prompt-with-rationale") {
        try { await LocalNotifications.requestPermissions(); } catch (_) {}
      }
      await updatePermissionUI();
      const status = await permissionState();
      if (status.notifications === "granted" && status.exact === "granted") {
        await channelSetup();
        const current = readData().alarm;
        if (current) await scheduleAlarm(current);
      }
    } catch (error) {
      console.warn("Taskora alarm setup issue", error);
      toast("Alarm setup needs permissions. Check the Alarm permissions section.");
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) updatePermissionUI().catch(() => {}); });
  };
  const initBrowser = () => {
    addPermissionPanel();
    addDeleteButton();
    const note = document.querySelector(".alarm-browser-note");
    if (note) note.hidden = false;
  };

  const saveButton = $("saveAlarm");
  if (saveButton) {
    saveButton.onclick = async () => {
      const picker = $("alarmTimePicker");
      const name = $("alarmName");
      const selected = document.querySelector("#tuneList .tune-row.selected");
      if (!picker?.value || !selected) { toast("Choose a time and alarm tune."); return; }
      const days = [...document.querySelectorAll("#alarmDays [data-day].on")].map(button => Number(button.dataset.day)).sort();
      const alarm = {
        time: picker.value,
        name: (name?.value || "").trim(),
        days,
        tune: [...document.querySelectorAll("#tuneList .tune-row")].indexOf(selected),
        nextAt: days.length ? null : nextOneTimeDate(picker.value).getTime()
      };
      try {
        if (native) await scheduleAlarm(alarm);
        writeAlarm(alarm);
        const status = $("savedAlarmState");
        if (status) status.textContent = "Saved: " + (alarm.name || "Alarm") + " · " + alarm.time + (days.length ? " · " + days.map(day => DAY_NAMES[day]).join(", ") : " · One time");
        toast(native ? "Android alarm scheduled." : "Browser alarm saved.");
      } catch (error) {
        console.error(error);
        toast(error.message || "Could not save alarm.");
      }
    };
  }
  window.TaskoraAlarm = { isNative: native, schedule: scheduleAlarm, cancel: cancelSchedules };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => native ? initNative() : initBrowser(), { once: true });
  else (native ? initNative() : initBrowser());
})();