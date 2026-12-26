package app.majournee;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Bundle;
import android.widget.FrameLayout;

/** Pose le vrai widget à la taille demandée (en dp), comme le ferait un écran d'accueil. */
public class EssaiWidget extends Activity {
    private AppWidgetHost hote;
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        int l = getIntent().getIntExtra("l", 370), h = getIntent().getIntExtra("h", 280);
        float k = getResources().getDisplayMetrics().density;
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(0xFF6E8F86);
        f.setPadding(0, (int) (80 * k), 0, 0);
        setContentView(f);
        hote = new AppWidgetHost(this, 7);
        hote.deleteHost();
        int id = hote.allocateAppWidgetId();
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        Bundle o = new Bundle();
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, l); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, l);
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, h); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, h);
        if (!m.bindAppWidgetIdIfAllowed(id, new ComponentName(this, Widget.class), o)) throw new IllegalStateException("grantbind manquant");
        AppWidgetHostView v = hote.createView(this, id, m.getAppWidgetInfo(id));
        v.setPadding(0, 0, 0, 0);
        f.addView(v, new FrameLayout.LayoutParams((int) (l * k), (int) (h * k), android.view.Gravity.CENTER_HORIZONTAL));
    }
    @Override protected void onStart() { super.onStart(); hote.startListening(); }
    @Override protected void onStop() { super.onStop(); hote.stopListening(); }
}
