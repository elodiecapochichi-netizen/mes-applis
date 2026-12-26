package app.majournee;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Ce que le widget affiche, calculé à partir des dernières données reçues.
 * Mêmes règles que journee/src/logic.js : android/test/ compare les deux.
 */
final class Donnees {
    static final String[] JOURS = {"lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"};
    static final String[] MOIS = {"janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"};

    static final class Ligne {
        final String texte; final boolean rouge;
        Ligne(String texte, boolean rouge) { this.texte = texte; this.rouge = rouge; }
    }

    LocalDate jour;
    // agenda : heure vide quand il n'y a rien à annoncer
    boolean agendaConnu; String rdvHeure = "", rdvTitre = ""; boolean rdvEnCours;
    // to-do : -1 tant que rien n'a été lu
    int total = -1, faites, priorites, mails = -1; final List<Ligne> aFaire = new ArrayList<>();
    // cycle : cycleJour vaut 0 si inconnu ; bande = durées règles, folliculaire, ovulation, lutéale
    int cycleJour, cycleAvant; String phase = ""; int[] bande; double position;
    // alcool : 1 bu, 0 pas bu, -1 non noté ; du plus ancien à aujourd'hui
    boolean alcoolConnu; int serie; final int[] sept = {-1, -1, -1, -1, -1, -1, -1};
    // budget : aucun montant ici, le widget reste discret
    boolean budgetConnu, depassement; double part;

    static Donnees calculer(JSONObject e, long maintenant, ZoneId zone) {
        Donnees d = new Donnees();
        d.jour = Instant.ofEpochMilli(maintenant).atZone(zone).toLocalDate();
        JSONObject jours = e.optJSONObject("jours"), j = jours == null ? null : jours.optJSONObject(d.jour.toString());
        if (j != null) { d.agenda(j.optJSONArray("agenda"), maintenant, zone); d.taches(j.optJSONObject("notion")); }
        d.mails = e.isNull("mails") ? -1 : e.optInt("mails", -1);
        d.cycle(e.optJSONObject("cycle"));
        d.alcool(e.optJSONObject("alcool"));
        d.budget(e.optJSONObject("budget"));
        return d;
    }

    private void agenda(JSONArray a, long maintenant, ZoneId zone) {
        if (a == null) return;
        agendaConnu = true;
        JSONObject suivant = null, enCours = null;
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i);
            if (x == null) continue;
            boolean journee = x.optBoolean("journee");
            if (suivant == null && !journee && x.optLong("debut") > maintenant) suivant = x;
            if (enCours == null && (journee || x.optLong("fin") > maintenant)) enCours = x;
        }
        JSONObject x = suivant != null ? suivant : enCours;
        if (x == null) return;
        rdvEnCours = suivant == null;
        rdvTitre = x.optString("titre");
        java.time.ZonedDateTime t = Instant.ofEpochMilli(x.optLong("debut")).atZone(zone);
        rdvHeure = x.optBoolean("journee") ? "Journée" : t.toLocalDate().isBefore(jour) ? "En cours" : String.format(java.util.Locale.FRANCE, "%02d:%02d", t.getHour(), t.getMinute());
    }

    private void taches(JSONObject n) {
        JSONArray l = n == null ? null : n.optJSONArray("lignes");
        if (l == null) return;
        total = 0;
        List<Ligne> autres = new ArrayList<>();
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.optJSONObject(i);
            if (x == null || x.optString("texte").isEmpty()) continue;
            boolean tache = "tache".equals(x.optString("type")), faite = x.optBoolean("faite"), rouge = x.optBoolean("rouge");
            if (tache) { total++; if (faite) faites++; }
            if (faite || !(tache || rouge)) continue;
            if (rouge) { priorites++; aFaire.add(new Ligne(x.optString("texte"), true)); }
            else autres.add(new Ligne(x.optString("texte"), false));
        }
        aFaire.addAll(autres);
    }

    private static LocalDate date(JSONObject o, String cle) {
        try { return o.isNull(cle) ? null : LocalDate.parse(o.optString(cle)); } catch (java.time.DateTimeException e) { return null; }
    }

    private void cycle(JSONObject r) {
        LocalDate debut = r == null ? null : date(r, "dernierDebut"), prochain = r == null ? null : date(r, "prochainDebut");
        if (debut == null || prochain == null || debut.isAfter(jour)) return;
        int n = (int) ChronoUnit.DAYS.between(debut, jour) + 1, duree = r.optInt("dureeRegles");
        if (n > 60) return; // saisie trop ancienne pour être parlante
        cycleJour = n;
        cycleAvant = (int) ChronoUnit.DAYS.between(jour, prochain);
        LocalDate dernier = date(r, "dernierJourRegles");
        boolean hormonal = r.optBoolean("hormonal"), connu = r.opt("hormonal") instanceof Boolean;
        int o = 14 - cycleAvant;
        if ((dernier != null && !dernier.isBefore(jour)) || (r.optBoolean("reglesEnCours") && n <= duree)) phase = "Règles";
        else if (connu) phase = hormonal ? "Hors règles" : o < -1 ? "Folliculaire" : o <= 1 ? "Ovulation" : "Lutéale";
        int long_ = (int) ChronoUnit.DAYS.between(debut, prochain), ovu = long_ - 14;
        if (connu && !hormonal && ovu - 1 > duree) bande = new int[] {duree, ovu - 1 - duree, 3, long_ - ovu - 2};
        position = Math.min(1, (n - 0.5) / long_);
    }

    private static int bu(JSONObject jours, LocalDate k) {
        Object x = jours.opt(k.toString());
        return x instanceof Boolean ? ((Boolean) x ? 1 : 0) : -1;
    }

    /** « alcool » est réduit à date → bu ou non : les quantités ne quittent pas l'appli. */
    private void alcool(JSONObject jours) {
        if (jours == null || jours.length() == 0) return;
        alcoolConnu = true;
        LocalDate k = bu(jours, jour) >= 0 ? jour : jour.minusDays(1);
        for (; bu(jours, k) == 0; k = k.minusDays(1)) serie++;
        for (int i = 0; i < 7; i++) sept[i] = bu(jours, jour.minusDays(6 - i));
    }

    private void budget(JSONObject r) {
        if (r == null || !(r.opt("reste") instanceof Number) || !jour.toString().startsWith(r.optString("mois", "?"))) return;
        budgetConnu = true;
        double reste = r.optDouble("reste"), depense = r.optDouble("depenseMois", 0);
        depassement = reste < 0;
        part = depense <= 0 ? 0 : reste > 0 ? depense / (depense + reste) : 1;
    }
}
