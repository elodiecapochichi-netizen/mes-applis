package app.majournee;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONException;
import org.json.JSONObject;

/** Rangement privé de l'appli (jamais sauvegardé ailleurs) : la session et les dernières données du widget. */
final class Stock {
    private final SharedPreferences p;
    Stock(Context c) { p = c.getSharedPreferences("majournee", Context.MODE_PRIVATE); }

    private JSONObject lire(String cle) {
        try { return new JSONObject(p.getString(cle, "{}")); } catch (JSONException e) { return new JSONObject(); }
    }
    JSONObject session() { return lire("session"); }
    JSONObject etat() { return lire("etat"); }
    boolean connecte() { return !session().optString("uid").isEmpty(); }
    void session(JSONObject s) { p.edit().putString("session", s.toString()).apply(); }
    void etat(JSONObject e) { p.edit().putString("etat", e.toString()).apply(); }
    void vider() { p.edit().clear().apply(); }

    /** Numéro à usage unique : seul le retour de la connexion lancée par l'appli est accepté. */
    void attendre(String numero) { p.edit().putString("attente", numero).apply(); }
    boolean attendu(String numero) {
        String a = p.getString("attente", "");
        p.edit().remove("attente").apply();
        return !a.isEmpty() && a.equals(numero);
    }
}
