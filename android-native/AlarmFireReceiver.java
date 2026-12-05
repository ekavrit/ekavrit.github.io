package com.hkd.taskora;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

public class AlarmFireReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        try {
            JSONObject alarm = new JSONObject(intent.getStringExtra("alarm_json"));
            int id = intent.getIntExtra("alarm_id", AlarmScheduler.BASE_ID + 7);
            int tune = Math.max(0, Math.min(4, alarm.optInt("tune", 0)));
            String[] channels = {
                "taskora_alarm_sunrise_v1",
                "taskora_alarm_soft_chime_v1",
                "taskora_alarm_lofi_beep_v1",
                "taskora_alarm_morning_birds_v1",
                "taskora_alarm_digital_pulse_v1"
            };
            String title = alarm.optString("name", "Taskora alarm");
            if (title.trim().isEmpty()) title = "Taskora alarm";
            Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, channels[tune])
                : new Notification.Builder(context);
            builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(title)
                .setContentText("Your alarm time is here. Open Taskora to manage it.")
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setVibrate(new long[]{0, 500, 250, 500});
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) manager.notify(id, builder.build());

            JSONArray days = alarm.optJSONArray("days");
            if (days != null && days.length() > 0) {
                int dayIndex = id - AlarmScheduler.BASE_ID;
                if (dayIndex >= 0 && dayIndex <= 6) AlarmScheduler.scheduleNextWeekday(context, dayIndex, alarm);
            }
        } catch (Exception ignored) { }
    }
}