package app.majournee;

import java.nio.file.*;
import java.time.ZoneId;
import org.json.*;

/** Lit des cas (JSON) et écrit ce que le widget afficherait. Lancé par comparer.mjs. */
public class Comparer {
    public static void main(String[] a) throws Exception {
        JSONArray cas = new JSONArray(Files.readString(Path.of(a[0]))), sortie = new JSONArray();
        for (int i = 0; i < cas.length(); i++) {
            JSONObject c = cas.getJSONObject(i);
            Donnees d = Donnees.calculer(c.getJSONObject("etat"), c.getLong("maintenant"), ZoneId.of("Europe/Paris"));
            JSONArray l = new JSONArray();
            for (Donnees.Ligne x : d.aFaire) l.put(x.texte);
            sortie.put(new JSONObject().put("jour", d.jour.toString()).put("heure", d.rdvHeure).put("titre", d.rdvTitre).put("total", d.total).put("faites", d.faites).put("aFaire", l)
                .put("cycle", new JSONArray().put(d.cycleJour).put(d.cycleAvant).put(d.phase).put(d.bande == null ? "" : java.util.Arrays.toString(d.bande)).put(Math.round(d.position * 1e6)))
                .put("alcool", new JSONArray().put(d.alcoolConnu).put(d.serie).put(new JSONArray(d.sept)))
                .put("budget", new JSONArray().put(d.budgetConnu).put(d.depassement).put(Math.round(d.part * 1e6))));
        }
        Files.writeString(Path.of(a[1]), sortie.toString());
    }
}
