package app.majournee;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Met le widget à jour sans ouvrir l'appli : lit les résumés enregistrés, puis la passerelle Notion, agenda et mails. */
public class Synchro extends JobService {
    private static final int REGULIERE = 1, IMMEDIATE = 2;
    private volatile Thread fil;

    private static JobInfo.Builder tache(Context c, int id) {
        return new JobInfo.Builder(id, new ComponentName(c, Synchro.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
    }
    static void programmer(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (j.getPendingJob(REGULIERE) == null) j.schedule(tache(c, REGULIERE).setPeriodic(30 * 60_000L).setPersisted(true).build());
    }
    static void maintenant(Context c) { c.getSystemService(JobScheduler.class).schedule(tache(c, IMMEDIATE).build()); }
    static void arreter(Context c) { c.getSystemService(JobScheduler.class).cancelAll(); }

    @Override public boolean onStartJob(JobParameters p) {
        fil = new Thread(() -> {
            try { synchroniser(this); } catch (Exception e) { Log.w("MaJournee", "Synchronisation reportée : " + e.getMessage()); }
            Widget.actualiser(this); // même sans réseau, la date et le prochain rendez-vous avancent
            if (Widget.pose(this)) programmer(this); // la mise à jour régulière reprend même si le téléphone l'avait annulée
            jobFinished(p, false);
        });
        fil.start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { if (fil != null) fil.interrupt(); return false; }

    private static void synchroniser(Context c) throws IOException, JSONException {
        Stock stock = new Stock(c);
        JSONObject s = stock.session();
        String uid = s.optString("uid");
        if (uid.isEmpty()) return;
        JSONObject r = appel(BuildConfig.JETONS, "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(s.getString("refresh"), "UTF-8"), "application/x-www-form-urlencoded", null);
        String jeton = r.getString("id_token");
        String nouveau = r.optString("refresh_token");
        JSONObject e = stock.etat();
        String base = BuildConfig.BASE + "users/" + uid + "/";
        for (String nom : new String[] {"budget", "cycle"}) {
            try {
                JSONObject d = appel(base + "resume/" + nom, null, null, jeton);
                e.put(nom, d == null ? JSONObject.NULL : valeurs(d.optJSONObject("fields")));
            } catch (IOException x) { Log.w("MaJournee", nom + " : " + x.getMessage()); } // on garde la dernière version connue
        }
        try { e.put("alcool", alcool(base, jeton)); } catch (IOException x) { Log.w("MaJournee", "alcool : " + x.getMessage()); }
        String passerelle = s.optString("passerelle");
        if (passerelle.startsWith(BuildConfig.PASSERELLE)) {
            try {
                String jour = LocalDate.now().toString();
                JSONObject q = new JSONObject().put("action", "lire").put("jeton", jeton).put("dates", new JSONArray().put(jour).put(LocalDate.now().plusDays(1).toString()));
                JSONObject t = appel(passerelle, q.toString(), "text/plain;charset=utf-8", null);
                if (t != null && t.optBoolean("ok")) fusionner(e, t);
            } catch (IOException | JSONException x) { Log.w("MaJournee", "passerelle : " + x.getMessage()); }
        }
        // déconnexion ou changement de compte pendant la lecture : on n'écrit rien
        JSONObject apres = stock.session();
        if (!uid.equals(apres.optString("uid"))) return;
        if (!nouveau.isEmpty() && s.getString("refresh").equals(apres.optString("refresh"))) stock.session(apres.put("refresh", nouveau));
        stock.etat(e);
    }

    /** Une source en panne garde sa dernière version connue ; les jours passés sont oubliés. */
    private static void fusionner(JSONObject e, JSONObject t) throws JSONException {
        JSONObject avant = e.optJSONObject("jours"), apres = new JSONObject();
        JSONArray jours = t.getJSONArray("jours");
        for (int i = 0; i < jours.length(); i++) {
            JSONObject j = jours.getJSONObject(i), a = avant == null ? null : avant.optJSONObject(j.getString("date")), n = new JSONObject();
            for (String k : new String[] {"notion", "agenda"}) {
                Object v = !j.isNull(k) ? j.get(k) : a == null ? null : a.opt(k);
                if (v != null) n.put(k, v);
            }
            apres.put(j.getString("date"), n);
        }
        e.put("jours", apres);
        if (!t.isNull("mails")) e.put("mails", t.getJSONArray("mails").length());
    }

    private static JSONObject alcool(String base, String jeton) throws IOException, JSONException {
        JSONObject o = new JSONObject();
        String suite = "";
        do {
            JSONObject r = appel(base + "alcool?pageSize=300&mask.fieldPaths=drank" + (suite.isEmpty() ? "" : "&pageToken=" + URLEncoder.encode(suite, "UTF-8")), null, null, jeton);
            JSONArray l = r == null ? null : r.optJSONArray("documents");
            for (int i = 0; l != null && i < l.length(); i++) {
                JSONObject d = l.getJSONObject(i), f = d.optJSONObject("fields"), b = f == null ? null : f.optJSONObject("drank");
                if (b != null && b.has("booleanValue")) o.put(d.getString("name").replaceAll(".*/", ""), b.getBoolean("booleanValue"));
            }
            suite = r == null ? "" : r.optString("nextPageToken");
        } while (!suite.isEmpty());
        return o;
    }

    /** Champs simples d'un document Firestore ; les listes ne servent pas au widget. */
    private static JSONObject valeurs(JSONObject f) throws JSONException {
        JSONObject o = new JSONObject();
        if (f == null) return o;
        for (java.util.Iterator<String> k = f.keys(); k.hasNext(); ) {
            String nom = k.next();
            JSONObject v = f.getJSONObject(nom);
            if (v.has("stringValue")) o.put(nom, v.getString("stringValue"));
            else if (v.has("booleanValue")) o.put(nom, v.getBoolean("booleanValue"));
            else if (v.has("integerValue")) o.put(nom, v.getLong("integerValue"));
            else if (v.has("doubleValue")) o.put(nom, v.getDouble("doubleValue"));
        }
        return o;
    }

    /** Renvoie null si le document n'existe pas. */
    private static JSONObject appel(String url, String corps, String type, String jeton) throws IOException, JSONException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setConnectTimeout(15_000); h.setReadTimeout(45_000);
            if (jeton != null) h.setRequestProperty("Authorization", "Bearer " + jeton);
            if (corps != null) {
                h.setDoOutput(true); h.setRequestProperty("Content-Type", type);
                h.getOutputStream().write(corps.getBytes(StandardCharsets.UTF_8));
            }
            int code = h.getResponseCode();
            if (code == 404) return null;
            if (code != 200) throw new IOException("réponse " + code);
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            try (InputStream i = h.getInputStream()) { byte[] b = new byte[8192]; for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n); }
            return new JSONObject(new String(o.toByteArray(), StandardCharsets.UTF_8));
        } finally { h.disconnect(); }
    }
}
