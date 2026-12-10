package de.novavanguard.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** Widget "Krieg": gehaltene Planeten und Gebiete im Galaxiekrieg. */
public class WarWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        update(ctx, mgr, ids);
    }

    static void update(Context ctx, AppWidgetManager mgr, int[] ids) {
        JSONObject snap = WidgetData.load(ctx);
        JSONObject war = snap == null ? null : snap.optJSONObject("war");
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_war);
            if (war == null) {
                v.setTextViewText(R.id.war_main, "Krieg noch nicht freigeschaltet");
                v.setTextViewText(R.id.war_sub, "");
                v.setProgressBar(R.id.war_bar, 100, 0, false);
            } else {
                int held = war.optInt("held"), planets = war.optInt("planets");
                int regions = war.optInt("regions"), total = Math.max(1, war.optInt("regionsTotal", 1));
                v.setTextViewText(R.id.war_main, "🌍 " + held + "/" + planets + " Planeten");
                v.setTextViewText(R.id.war_sub, regions + "/" + total + " Gebiete" + (war.optBoolean("overextended") ? " · überdehnt" : ""));
                v.setProgressBar(R.id.war_bar, total, Math.min(regions, total), false);
            }
            v.setOnClickPendingIntent(R.id.war_root, WidgetData.openApp(ctx));
            mgr.updateAppWidget(id, v);
        }
    }
}
