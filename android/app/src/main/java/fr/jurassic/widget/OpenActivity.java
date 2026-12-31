package fr.jurassic.widget;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;

/** Ouvre Jurassic : l'appli installée depuis Chrome si elle est là, sinon le navigateur. */
public class OpenActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String path = getIntent().getStringExtra("path");
        Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse("https://jurassic-six.vercel.app" + (path == null ? "/agenda" : path)))
                .addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        for (ResolveInfo info : getPackageManager().queryIntentActivities(view, PackageManager.MATCH_ALL)) {
            if (info.activityInfo.packageName.startsWith("org.chromium.webapk")) view.setPackage(info.activityInfo.packageName);
        }
        try {
            startActivity(view);
        } catch (Exception e) {
            // Aucun navigateur : rien à ouvrir
        }
        finish();
    }
}
