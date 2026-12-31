package fr.jurassic.widget;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** Connexion (lien secret, couleurs, agendas masqués) et dernier agenda reçu, gardés sur le téléphone. */
final class Store {
    static final int DAYS = 21;
    private static final long FRESH_MS = 60_000;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("jurassic", Context.MODE_PRIVATE);
    }

    static JSONObject config(Context c) {
        return parse(prefs(c).getString("config", null));
    }

    static JSONObject agenda(Context c) {
        return parse(prefs(c).getString("agenda", null));
    }

    static JSONObject parse(String s) {
        if (s == null) return null;
        try {
            return new JSONObject(s);
        } catch (Exception e) {
            return null;
        }
    }

    /** Nouvelle connexion : on oublie l'agenda précédent. */
    static void connect(Context c, JSONObject config) {
        prefs(c).edit().putString("config", config.toString()).remove("agenda").remove("loaded").remove("error").commit();
    }

    static void expire(Context c) {
        prefs(c).edit().remove("loaded").commit();
    }

    /** Recharge l'agenda (hors du fil principal). En cas d'échec, le dernier agenda reste affiché. */
    static synchronized void load(Context c) {
        JSONObject config = config(c);
        String base = config == null ? "" : config.optString("url");
        if (!base.startsWith("https://")) return;
        long age = System.currentTimeMillis() - prefs(c).getLong("loaded", 0);
        if (age >= 0 && age < FRESH_MS) return;

        String error;
        HttpURLConnection http = null;
        try {
            http = (HttpURLConnection) new URL(base + "/rest/v1/rpc/widget_agenda").openConnection();
            http.setConnectTimeout(8000);
            http.setReadTimeout(8000);
            http.setRequestMethod("POST");
            http.setDoOutput(true);
            http.setRequestProperty("Content-Type", "application/json");
            http.setRequestProperty("apikey", config.getString("key"));
            http.setRequestProperty("Authorization", "Bearer " + config.getString("key"));
            JSONObject body = new JSONObject().put("p_token", config.getString("token")).put("p_days", DAYS);
            http.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));
            int status = http.getResponseCode();
            if (status == 200) {
                JSONObject agenda = new JSONObject(read(http.getInputStream()));
                agenda.getJSONArray("events");
                prefs(c).edit().putString("agenda", agenda.toString()).putLong("loaded", System.currentTimeMillis()).remove("error").commit();
                return;
            }
            error = status == 404 ? "Script Supabase à exécuter" : status == 400 ? "Lien expiré, à reconnecter" : "Erreur " + status;
        } catch (Exception e) {
            error = "Hors ligne";
        } finally {
            if (http != null) http.disconnect();
        }
        prefs(c).edit().putString("error", error).commit();
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        return out.toString("UTF-8");
    }
}
