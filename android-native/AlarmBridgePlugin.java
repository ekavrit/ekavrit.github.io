package com.hkd.taskora;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.JSObject;

@CapacitorPlugin(name = "AlarmBridge")
public class AlarmBridgePlugin extends Plugin {
    private static final String PREFS = "taskora_alarm_prefs";
    private static final String ALARM_JSON = "alarm_json";

    @PluginMethod
    public void saveAlarm(PluginCall call) {
        String alarmJson = call.getString("alarmJson");
        if (alarmJson == null || alarmJson.trim().isEmpty()) {
            call.reject("Missing alarm data");
            return;
        }
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(ALARM_JSON, alarmJson).apply();
        JSObject result = new JSObject();
        result.put("saved", true);
        call.resolve(result);
    }

    @PluginMethod
    public void clearBootAlarms(PluginCall call) {
        AlarmScheduler.cancelAll(getContext());
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(ALARM_JSON).apply();
        JSObject result = new JSObject();
        result.put("cleared", true);
        call.resolve(result);
    }
}