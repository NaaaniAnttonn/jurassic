package fr.jurassic.widget;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Les lignes du widget : un titre par jour, puis ses événements. */
public class RowsService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Rows(getApplicationContext(), intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0));
    }

    static final class Event {
        LocalDate day;
        boolean whole; // toute la journée, ou commencé avant
        long start;
        String title, meta, who;
        int color;
    }

    static final class Rows implements RemoteViewsFactory {
        private static final int MAX_EVENTS = 40;
        private static final DateTimeFormatter HOUR = DateTimeFormatter.ofPattern("HH:mm");
        private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE d MMMM", Locale.FRENCH);
        private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("EEE d MMM", Locale.FRENCH);

        private final Context c;
        private final int widgetId;
        private List<Object> rows = new ArrayList<>(); // String (jour) ou Event
        private JSONObject me, partner;

        Rows(Context c, int widgetId) {
            this.c = c;
            this.widgetId = widgetId;
        }

        /** Appelée hors du fil principal : le réseau y est permis. */
        @Override
        public void onDataSetChanged() {
            Store.load(c);
            rows = build(Store.agenda(c), Store.config(c));
            RemoteViews head = new RemoteViews(c.getPackageName(), R.layout.widget);
            AgendaWidget.head(c, head, widgetId);
            AppWidgetManager.getInstance(c).partiallyUpdateAppWidget(widgetId, head);
        }

        private List<Object> build(JSONObject agenda, JSONObject config) {
            List<Object> out = new ArrayList<>();
            if (agenda == null) return out;
            me = agenda.optJSONObject("me");
            partner = agenda.optJSONObject("partner");
            JSONObject colors = config == null ? null : config.optJSONObject("colors");
            JSONObject names = config == null ? null : config.optJSONObject("names");
            JSONArray hidden = config == null ? null : config.optJSONArray("hidden");
            String together = config == null ? "#3F8F5A" : config.optString("together", "#3F8F5A");

            ZoneId zone = ZoneId.systemDefault();
            LocalDate today = LocalDate.now();
            long now = System.currentTimeMillis();
            List<Event> events = new ArrayList<>();
            JSONArray list = agenda.optJSONArray("events");
            for (int i = 0; list != null && i < list.length(); i++) {
                JSONObject e = list.optJSONObject(i);
                if (e == null) continue;
                String source = e.optString("source");
                if (contains(hidden, source)) continue;
                boolean allDay = e.optBoolean("allDay");
                ZonedDateTime start = Instant.ofEpochMilli(e.optLong("start")).atZone(zone);
                ZonedDateTime end = Instant.ofEpochMilli(e.optLong("end")).atZone(zone);
                LocalDate first = start.toLocalDate();
                LocalDate last = end.isAfter(start) ? end.minusNanos(1).toLocalDate() : first;
                // Déjà fini : le widget regarde devant
                if (last.isBefore(today) || (!allDay && e.optLong("end") <= now)) continue;

                Event ev = new Event();
                ev.day = first.isBefore(today) ? today : first;
                ev.whole = allDay || first.isBefore(ev.day);
                ev.start = e.optLong("start");
                ev.title = e.optString("title");
                ev.who = e.optString("who");
                String when;
                if (last.equals(first)) when = allDay ? "Toute la journée" : HOUR.format(start) + " – " + HOUR.format(end);
                else if (last.equals(ev.day)) when = allDay ? "Dernier jour" : "Jusqu’à " + HOUR.format(end);
                else when = (allDay || first.isBefore(today) ? "Jusqu’au " : "Dès " + HOUR.format(start) + ", jusqu’au ") + SHORT.format(last);
                String calendar = e.isNull("calendar") ? "" : e.optString("calendar");
                if (names != null && !names.optString(source).trim().isEmpty() && !calendar.isEmpty()) calendar = names.optString(source).trim();
                String place = e.isNull("location") ? "" : e.optString("location").replace('\n', ' ');
                ev.meta = when + (calendar.isEmpty() ? "" : " · " + calendar) + (place.isEmpty() ? "" : " · " + place);
                String own = ev.who.equals("both") ? together : person(ev.who.equals("me") ? me : partner, "color", together);
                ev.color = color(colors == null ? own : colors.optString(source, own), together);
                events.add(ev);
            }
            events.sort((a, b) -> {
                int byDay = a.day.compareTo(b.day);
                if (byDay != 0) return byDay;
                return a.whole != b.whole ? (a.whole ? -1 : 1) : Long.compare(a.start, b.start);
            });
            LocalDate current = null;
            for (Event ev : events.subList(0, Math.min(MAX_EVENTS, events.size()))) {
                if (!ev.day.equals(current)) {
                    current = ev.day;
                    out.add(current.equals(today) ? "Aujourd’hui" : current.equals(today.plusDays(1)) ? "Demain" : AgendaWidget.capitalize(DAY.format(current)));
                }
                out.add(ev);
            }
            return out;
        }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= rows.size()) return null;
            Object row = rows.get(position);
            if (row instanceof String) {
                RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.row_day);
                v.setTextViewText(R.id.day, (String) row);
                return v;
            }
            Event ev = (Event) row;
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.row_event);
            v.setTextViewText(R.id.event, ev.title);
            v.setTextViewText(R.id.meta, ev.meta);
            // Mêmes mélanges que la classe .tint de l'appli (src/index.css)
            tint(v, R.id.card, "setColorFilter", mix(ev.color, 0xFFFFFFFF, .17f), mix(ev.color, 0xFF181E1B, .34f));
            tint(v, R.id.event, "setTextColor", mix(ev.color, 0xFF000000, .80f), mix(ev.color, 0xFFFFFFFF, .32f));
            tint(v, R.id.meta, "setTextColor", 0xFF4A554D, 0xFFC9D1CB);
            avatar(v, R.id.me, R.id.me_dot, R.id.me_name, me, !ev.who.equals("partner"));
            avatar(v, R.id.partner, R.id.partner_dot, R.id.partner_name, partner, !ev.who.equals("me"));
            v.setOnClickFillInIntent(R.id.row, new Intent());
            return v;
        }

        private void avatar(RemoteViews v, int box, int dot, int name, JSONObject who, boolean shown) {
            v.setViewVisibility(box, shown && who != null ? View.VISIBLE : View.GONE);
            if (!shown || who == null) return;
            String initial = person(who, "name", "?").trim();
            v.setTextViewText(name, initial.isEmpty() ? "?" : initial.substring(0, 1).toUpperCase(Locale.FRENCH));
            v.setInt(dot, "setColorFilter", color(person(who, "color", ""), "#3F8F5A"));
        }

        /** Clair ou sombre : suit le téléphone, tout de suite à partir d'Android 12. */
        private void tint(RemoteViews v, int id, String method, int light, int dark) {
            if (Build.VERSION.SDK_INT >= 31) {
                v.setColorInt(id, method, light, dark);
            } else {
                int mode = c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
                v.setInt(id, method, mode == Configuration.UI_MODE_NIGHT_YES ? dark : light);
            }
        }

        private static String person(JSONObject who, String key, String fallback) {
            return who == null || who.isNull(key) ? fallback : who.optString(key, fallback);
        }

        private static int color(String value, String fallback) {
            try {
                return Color.parseColor(value);
            } catch (Exception e) {
                return fallback.equals(value) ? 0xFF3F8F5A : color(fallback, fallback);
            }
        }

        private static int mix(int a, int b, float part) {
            return Color.rgb(
                    Math.round(Color.red(a) * part + Color.red(b) * (1 - part)),
                    Math.round(Color.green(a) * part + Color.green(b) * (1 - part)),
                    Math.round(Color.blue(a) * part + Color.blue(b) * (1 - part)));
        }

        private static boolean contains(JSONArray list, String value) {
            for (int i = 0; list != null && i < list.length(); i++) if (value.equals(list.optString(i))) return true;
            return false;
        }

        @Override public void onCreate() { }
        @Override public void onDestroy() { }
        @Override public int getCount() { return rows.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
    }
}
