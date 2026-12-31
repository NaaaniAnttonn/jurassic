package fr.jurassic.widget;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import org.json.JSONArray;
import org.json.JSONObject;

/** Version de test : affiche le vrai widget en 3 tailles avec de faux événements, pour les captures de GitHub Actions. */
public class PreviewActivity extends Activity {
    private AppWidgetHost host;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            seed();
        } catch (Exception e) {
            Log.e("Preview", "seed", e);
        }
        host = new AppWidgetHost(this, 7);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(0, dp(40), 0, 0);
        box.setBackgroundColor(0xFF6B7F92);
        add(box, 340, 360);
        add(box, 340, 200);
        add(box, 165, 180);
        setContentView(box);
        host.startListening();
    }

    private void add(LinearLayout box, int w, int h) {
        AppWidgetManager manager = AppWidgetManager.getInstance(this);
        int id = host.allocateAppWidgetId();
        Bundle size = new Bundle();
        size.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, w);
        size.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, w);
        size.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, h);
        size.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, h);
        Log.i("Preview", "bind=" + manager.bindAppWidgetIdIfAllowed(id, new ComponentName(this, AgendaWidget.class), size));
        AppWidgetHostView view = host.createView(this, id, manager.getAppWidgetInfo(id));
        view.setPadding(0, 0, 0, 0);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(dp(w), dp(h));
        params.bottomMargin = dp(12);
        FrameLayout frame = new FrameLayout(this);
        frame.addView(view, new FrameLayout.LayoutParams(-1, -1));
        box.addView(frame, params);
    }

    private void seed() throws Exception {
        long day = 86_400_000L;
        java.time.ZonedDateTime midnight = java.time.LocalDate.now().atStartOfDay(java.time.ZoneId.systemDefault());
        long t = midnight.toInstant().toEpochMilli();
        JSONArray events = new JSONArray()
                .put(event("Nouvel an chez Nico et Lulu", "partner", "ext:v", "Vacances", t, t + 3 * day - 1000, true, null))
                .put(event("Congés", "partner", "ext:v", "Vacances", t, t + day - 1000, true, null))
                .put(event("Hockey", "me", "jurassic:1", null, t + 23 * day / 24, t + day - 60_000, false, "Mériadeck"))
                .put(event("Agenda masqué", "me", "ext:h", "Caché", t + day, t + 2 * day, false, null))
                .put(event("Fort Boyard Aventures - Formule Exploration - Bordeaux", "both", "jurassic:both", null, t + day + 15 * day / 24, t + day + 17 * day / 24, false, null))
                .put(event("FU", "partner", "ext:p", "pharma", t + 4 * day + 8 * day / 24, t + 4 * day + 19 * day / 24, false, null))
                .put(event("Resto", "both", "jurassic:both", null, t + 5 * day + 20 * day / 24, t + 5 * day + 22 * day / 24, false, null));
        JSONObject agenda = new JSONObject()
                .put("me", new JSONObject().put("name", "Antton").put("color", "#0E7490"))
                .put("partner", new JSONObject().put("name", "Amélie").put("color", "#BE185D"))
                .put("events", events);
        JSONObject config = new JSONObject().put("url", "").put("together", "#3F8F5A")
                .put("hidden", new JSONArray().put("ext:h"))
                .put("names", new JSONObject().put("ext:p", "Pharmacie"))
                .put("colors", new JSONObject().put("ext:p", "#A16207"));
        Store.connect(this, config);
        Store.prefs(this).edit().putString("agenda", agenda.toString()).commit();
    }

    private static JSONObject event(String title, String who, String source, String calendar, long start, long end, boolean allDay, String place) throws Exception {
        return new JSONObject().put("title", title).put("who", who).put("source", source)
                .put("calendar", calendar == null ? JSONObject.NULL : calendar).put("location", place == null ? JSONObject.NULL : place)
                .put("start", start).put("end", end).put("allDay", allDay);
    }

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }
}
