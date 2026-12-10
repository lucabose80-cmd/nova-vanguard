package de.novavanguard.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Nimmt den Spielstand-Snapshot (JSON) von der Web-App an und frischt die Widgets auf. */
@CapacitorPlugin(name = "NovaWidget")
public class NovaWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("json fehlt");
            return;
        }
        Context ctx = getContext();
        WidgetData.save(ctx, json);
        refresh(ctx);
        call.resolve(new JSObject());
    }

    static void refresh(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        RunWidget.update(ctx, mgr, mgr.getAppWidgetIds(new ComponentName(ctx, RunWidget.class)));
        WarWidget.update(ctx, mgr, mgr.getAppWidgetIds(new ComponentName(ctx, WarWidget.class)));
    }
}
