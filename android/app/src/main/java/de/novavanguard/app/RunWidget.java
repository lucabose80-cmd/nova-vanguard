package de.novavanguard.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget "Lauf": Gebiet, Zonenbalken, Kader-Icons. */
public class RunWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        update(ctx, mgr, ids);
    }

    static void update(Context ctx, AppWidgetManager mgr, int[] ids) {
        JSONObject snap = WidgetData.load(ctx);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_run);
            if (snap == null) {
                v.setTextViewText(R.id.run_title, "Nova Vanguard");
                v.setTextViewText(R.id.run_zone, "App öffnen, um zu starten");
                v.setProgressBar(R.id.run_bar, 100, 0, false);
                v.setTextViewText(R.id.run_crew, "");
            } else {
                JSONObject run = snap.optJSONObject("run");
                int zone = run.optInt("zone", 1);
                int zones = Math.max(1, run.optInt("zones", 20));
                boolean boss = run.optBoolean("boss", false);
                v.setTextViewText(R.id.run_title, run.optString("planet") + " · " + run.optString("region"));
                v.setTextViewText(R.id.run_zone, (boss ? "Boss · " : "") + "Zone " + zone + "/" + zones);
                v.setProgressBar(R.id.run_bar, zones, Math.min(zone, zones), false);
                StringBuilder crew = new StringBuilder();
                JSONArray arr = run.optJSONArray("crew");
                if (arr != null) for (int i = 0; i < arr.length(); i++) crew.append(arr.optJSONObject(i).optString("icon")).append(' ');
                v.setTextViewText(R.id.run_crew, crew.toString().trim());
            }
            v.setOnClickPendingIntent(R.id.run_root, WidgetData.openApp(ctx));
            mgr.updateAppWidget(id, v);
        }
    }
}
