package com.hkd.taskora;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

final class AlarmScheduler {
    static final int BASE_ID = 61000;
    private static final String PREFS = "taskora_alarm_prefs";
    private static final String ALARM_JSON = "alarm_json";

    private AlarmScheduler() {}

    static JSONObject readAlarm(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String json = prefs.getString(ALARM_JSON, null);
            return json == null ? null : new JSONObject(json);
        } catch (Exception error) {
            return null;
        }
    }

    static void cancelAll(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        for (int i = 0; i < 8; i++) {
            PendingIntent pending = pendingIntent(context, BASE_ID + i, null);
            if (pending != null) manager.cancel(pending);
        }
    }

    private static PendingIntent pendingIntent(Context context, int id, JSONObject alarm) {
        Intent intent = new Intent(context, AlarmFireReceiver.class);
        intent.setAction("com.hkd.taskora.ALARM_FIRE_" + id);
        if (alarm != null) {
            intent.putExtra("alarm_json", alarm.toString());
            intent.putExtra("alarm_id", id);
        }
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, id, intent, flags);
    }

    static void scheduleAll(Context context) {
        cancelAll(context);
        JSONObject alarm = readAlarm(context);
        if (alarm == null) return;
        try {
            String time = alarm.optString("time", "");
            if (time.length() != 5) return;
            String[] parts = time.split(":");
            int hour = Integer.parseInt(parts[0]);
            int minute = Integer.parseInt(parts[1]);
            JSONArray days = alarm.optJSONArray("days");
            AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (manager == null) return;
            if (days == null || days.length() == 0) {
                long at = alarm.optLong("nextAt", 0L);
                if (at > System.currentTimeMillis()) setExact(manager, context, BASE_ID + 7, at, alarm);
                return;
            }
            for (int i = 0; i < days.length(); i++) {
                int dayIndex = days.optInt(i, -1);
                if (dayIndex < 0 || dayIndex > 6) continue;
                int calendarDay = dayIndex == 6 ? Calendar.SUNDAY : Calendar.MONDAY + dayIndex;
                Calendar next = Calendar.getInstance();
                next.set(Calendar.HOUR_OF_DAY, hour);
                next.set(Calendar.MINUTE, minute);
                next.set(Calendar.SECOND, 0);
                next.set(Calendar.MILLISECOND, 0);
                int delta = (calendarDay - next.get(Calendar.DAY_OF_WEEK) + 7) % 7;
                if (delta == 0 && next.getTimeInMillis() <= System.currentTimeMillis()) delta = 7;
                next.add(Calendar.DAY_OF_YEAR, delta);
                setExact(manager, context, BASE_ID + dayIndex, next.getTimeInMillis(), alarm);
            }
        } catch (Exception ignored) { }
    }

    static void scheduleNextWeekday(Context context, int dayIndex, JSONObject alarm) {
        try {
            String[] parts = alarm.optString("time").split(":");
            int hour = Integer.parseInt(parts[0]);
            int minute = Integer.parseInt(parts[1]);
            int calendarDay = dayIndex == 6 ? Calendar.SUNDAY : Calendar.MONDAY + dayIndex;
            Calendar next = Calendar.getInstance();
            next.set(Calendar.HOUR_OF_DAY, hour);
            next.set(Calendar.MINUTE, minute);
            next.set(Calendar.SECOND, 0);
            next.set(Calendar.MILLISECOND, 0);
            int delta = (calendarDay - next.get(Calendar.DAY_OF_WEEK) + 7) % 7;
            if (delta == 0 && next.getTimeInMillis() <= System.currentTimeMillis()) delta = 7;
            next.add(Calendar.DAY_OF_YEAR, delta);
            AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (manager != null) setExact(manager, context, BASE_ID + dayIndex, next.getTimeInMillis(), alarm);
        } catch (Exception ignored) { }
    }

    private static void setExact(AlarmManager manager, Context context, int id, long at, JSONObject alarm) {
        try {
            PendingIntent pending = pendingIntent(context, id, alarm);
            if (Build.VERSION.SDK_INT >= 23) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
            else manager.setExact(AlarmManager.RTC_WAKEUP, at, pending);
        } catch (SecurityException ignored) {
            // The user has not granted Alarms & reminders. The app explains how to enable it.
        }
    }
}