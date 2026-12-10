package de.novavanguard.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import org.json.JSONObject;

/** Ablage des letzten Snapshots in SharedPreferences (Format: src/game/widgetSnapshot.js, Version 1). */
final class WidgetData {
    private static final String PREFS = "nova_widget";
    private static final String KEY = "snapshot";

    private WidgetData() {}

    static void save(Context ctx, String json) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply();
    }

    /** Liefert den Snapshot oder null (noch nie gespielt / Format unbekannt). */
    static JSONObject load(Context ctx) {
        String s = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        if (s == null) return null;
        try {
            JSONObject o = new JSONObject(s);
            return o.optInt("v", 0) == 1 ? o : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Tippen auf das Widget öffnet die App. */
    static PendingIntent openApp(Context ctx) {
        Intent i = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        return PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
}
