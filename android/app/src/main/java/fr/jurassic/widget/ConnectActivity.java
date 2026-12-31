package fr.jurassic.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** Reçoit la connexion envoyée par Jurassic, puis propose de poser le widget. */
public class ConnectActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        show(receive(getIntent()));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        show(receive(intent));
    }

    /** null : simple ouverture ; sinon la connexion est-elle valable ? */
    private Boolean receive(Intent intent) {
        Uri data = intent.getData();
        if (data == null || !"jurassic-widget".equals(data.getScheme())) return null;
        try {
            byte[] raw = Base64.decode(data.getQueryParameter("d"), Base64.URL_SAFE);
            JSONObject config = new JSONObject(new String(raw, StandardCharsets.UTF_8));
            String host = Uri.parse(config.getString("url")).getHost();
            if (!config.getString("url").startsWith("https://") || host == null || !host.endsWith(".supabase.co")
                    || config.getString("key").isEmpty() || !config.getString("token").matches("[0-9a-f]{64}")) return false;
            Store.connect(this, config);
            AgendaWidget.updateAll(this);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void show(Boolean received) {
        boolean connected = Store.config(this) != null;
        AppWidgetManager manager = AppWidgetManager.getInstance(this);
        ComponentName widget = new ComponentName(this, AgendaWidget.class);
        boolean placed = manager.getAppWidgetIds(widget).length > 0;

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(28), dp(28), dp(28), dp(28));
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.icon);
        box.addView(icon, new LinearLayout.LayoutParams(dp(84), dp(84)));

        String title = Boolean.FALSE.equals(received) ? "Connexion impossible" : connected ? "Widget connecté" : "Widget Jurassic";
        String text = Boolean.FALSE.equals(received) ? "Le lien reçu n’est pas valable. Réessaie depuis Jurassic."
                : !connected ? getString(R.string.not_connected)
                : placed ? "Il est déjà sur ton écran d’accueil, et se met à jour tout seul." : "Il ne reste plus qu’à le poser sur ton écran d’accueil.";
        box.addView(text(title, 26, R.color.text, true));
        box.addView(text(text, 16, R.color.muted, false));

        if (connected && !placed && manager.isRequestPinAppWidgetSupported()) {
            box.addView(button("Ajouter le widget", () -> manager.requestPinAppWidget(widget, null, null)));
        } else {
            box.addView(button("Ouvrir Jurassic", () ->
                    startActivity(new Intent(this, OpenActivity.class).putExtra("path", connected ? "/agenda" : "/reglages"))));
        }
        setContentView(box);
    }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(s);
        view.setTextSize(sp);
        view.setTextColor(getColor(color));
        view.setGravity(Gravity.CENTER);
        view.setPadding(0, dp(bold ? 20 : 8), 0, 0);
        if (bold) view.setTypeface(view.getTypeface(), android.graphics.Typeface.BOLD);
        return view;
    }

    private Button button(String s, Runnable action) {
        Button view = new Button(this);
        view.setText(s);
        view.setAllCaps(false);
        view.setTextSize(17);
        view.setTextColor(getColor(R.color.amber_ink));
        view.setBackgroundResource(R.drawable.btn_pill);
        view.setPadding(dp(28), 0, dp(28), 0);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(56));
        params.topMargin = dp(28);
        view.setLayoutParams(params);
        return view;
    }

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }
}
