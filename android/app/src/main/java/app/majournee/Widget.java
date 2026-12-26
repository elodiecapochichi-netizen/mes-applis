package app.majournee;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.widget.RemoteViews;
import java.time.ZoneId;

public class Widget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) dessiner(c, m, id);
        Synchro.programmer(c);
        Synchro.maintenant(c);
    }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { dessiner(c, m, id); }
    @Override public void onDisabled(Context c) { if (!pose(c)) Synchro.arreter(c); }

    static boolean pose(Context c) { return ids(c).length > 0; }
    private static int[] ids(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, Widget.class)); }
    static void actualiser(Context c) { for (int id : ids(c)) dessiner(c, AppWidgetManager.getInstance(c), id); }

    private static void dessiner(Context c, AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        // en portrait, Android donne la largeur minimale et la hauteur maximale
        float w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        if (w < 100 || h < 60) { w = 340; h = 270; }
        w = Math.min(w, 700); h = Math.min(h, 700);
        DisplayMetrics e = c.getResources().getDisplayMetrics();
        Stock s = new Stock(c);
        Donnees d = s.connecte() ? Donnees.calculer(s.etat(), System.currentTimeMillis(), ZoneId.systemDefault()) : null;
        boolean haut = h >= Dessin.HAUT;
        RemoteViews v = new RemoteViews(c.getPackageName(), haut ? R.layout.widget_haut : R.layout.widget_bas);
        v.setImageViewBitmap(R.id.image, Dessin.widget(c, d, w, h, Math.min(e.density, 3)));
        if (d == null) d = Donnees.calculer(new org.json.JSONObject(), System.currentTimeMillis(), ZoneId.systemDefault());
        zone(c, v, R.id.z_date, "journee/", "Ouvrir Ma journée");
        zone(c, v, R.id.z_taches, "journee/", d.total < 0 ? "To-do" : (d.total - d.faites) + " à faire");
        zone(c, v, R.id.z_budget, "journee/", "Budget");
        zone(c, v, R.id.z_alcool, "", d.alcoolConnu ? d.serie + " jours sans alcool" : "Suivi alcool");
        zone(c, v, R.id.z_cycle, "cycle/", d.cycleJour == 0 ? "Mon cycle" : "Cycle, jour " + d.cycleJour + ", " + d.phase + ", " + (d.cycleAvant >= 0 ? d.cycleAvant + " jours avant les règles" : -d.cycleAvant + " jours de retard"));
        if (haut) zone(c, v, R.id.z_liste, "journee/", d.priorites > 0 ? d.priorites + " priorités" : "À faire aujourd’hui");
        if (d.rdvTitre.isEmpty()) zone(c, v, R.id.z_rdv, "journee/", "Agenda");
        else {
            Uri u = Uri.parse("https://calendar.google.com/calendar/r/day/" + d.jour.getYear() + "/" + d.jour.getMonthValue() + "/" + d.jour.getDayOfMonth());
            v.setOnClickPendingIntent(R.id.z_rdv, PendingIntent.getActivity(c, 1, new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            v.setContentDescription(R.id.z_rdv, d.rdvHeure + ", " + d.rdvTitre);
        }
        m.updateAppWidget(id, v);
    }

    private static void zone(Context c, RemoteViews v, int zone, String page, String nom) {
        Intent i = new Intent(c, MainActivity.class).setAction("page:" + page).putExtra("page", page).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(zone, PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        v.setContentDescription(zone, nom);
    }
}
