package fr.jurassic.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Le widget : la date, deux boutons, et la liste remplie par RowsService. */
public class AgendaWidget extends AppWidgetProvider {
    static final String REFRESH = "fr.jurassic.widget.REFRESH";

    @Override
    public void onReceive(Context c, Intent intent) {
        if (REFRESH.equals(intent.getAction())) {
            Store.expire(c);
            updateAll(c);
        } else {
            super.onReceive(c, intent);
        }
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            manager.updateAppWidget(id, frame(c, id));
            manager.notifyAppWidgetViewDataChanged(id, R.id.list);
        }
    }

    /** Redimensionné : l'en-tête s'adapte à la largeur. */
    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager manager, int id, Bundle options) {
        manager.updateAppWidget(id, frame(c, id));
    }

    static void updateAll(Context c) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        new AgendaWidget().onUpdate(c, manager, manager.getAppWidgetIds(new ComponentName(c, AgendaWidget.class)));
    }

    static RemoteViews frame(Context c, int id) {
        RemoteViews views = new RemoteViews(c.getPackageName(), R.layout.widget);
        head(c, views, id);

        Intent rows = new Intent(c, RowsService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        rows.setData(Uri.parse(rows.toUri(Intent.URI_INTENT_SCHEME))); // une liste par widget posé
        views.setRemoteAdapter(R.id.list, rows);
        views.setEmptyView(R.id.list, R.id.empty);

        int mutable = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        views.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 1, open(c, "/agenda"), PendingIntent.FLAG_UPDATE_CURRENT | mutable));
        views.setOnClickPendingIntent(R.id.head, tap(c, 2, "/agenda"));
        views.setOnClickPendingIntent(R.id.add, tap(c, 3, "/agenda?nouveau=1"));
        views.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, 4,
                new Intent(c, AgendaWidget.class).setAction(REFRESH), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return views;
    }

    /** Date du jour, et ce qui ne va pas s'il y a lieu. */
    static void head(Context c, RemoteViews views, int id) {
        int width = AppWidgetManager.getInstance(c).getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        boolean narrow = width > 0 && width < 230;
        views.setViewVisibility(R.id.refresh, narrow ? View.GONE : View.VISIBLE);
        LocalDate today = LocalDate.now();
        String day = today.format(DateTimeFormatter.ofPattern(narrow ? "EEE d" : "EEEE d", Locale.FRENCH));
        String month = today.format(DateTimeFormatter.ofPattern("MMMM", Locale.FRENCH));
        String error = Store.prefs(c).getString("error", null);
        views.setTextViewText(R.id.title, capitalize(day));
        views.setTextViewText(R.id.subtitle, error == null ? capitalize(month) : error);
        boolean connected = Store.config(c) != null;
        views.setTextViewText(R.id.empty, !connected ? c.getString(R.string.not_connected)
                : Store.agenda(c) != null ? "Rien de prévu." : error == null ? "Chargement…" : error);
    }

    static String capitalize(String s) {
        return s.isEmpty() ? s : s.substring(0, 1).toUpperCase(Locale.FRENCH) + s.substring(1);
    }

    private static Intent open(Context c, String path) {
        return new Intent(c, OpenActivity.class).putExtra("path", path);
    }

    private static PendingIntent tap(Context c, int code, String path) {
        return PendingIntent.getActivity(c, code, open(c, path), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
