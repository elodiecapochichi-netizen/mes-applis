package app.majournee;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;

/** Dessine le widget : panneau bleu nuit et cases en relief, comme dans l'appli. Toutes les mesures sont en dp. */
final class Dessin {
    static final float MARGE = 6, ECART = 6, HAUT = 215; // au-delà de HAUT, on ajoute la liste
    private static final int BLANC = 0xFFFFFFFF, DOUX = 0xFFC3CAEE, PISTE = 0x2EFFFFFF, ROUGE = 0xFFFF7A8D, VERT = 0xFF3FE5B0;
    private static final int[] PHASES = {0xFFEE3358, 0xFFB9CBFF, 0xFF141C4D, 0xFFFFBF1F};
    private static Typeface figtree;

    private final Canvas c;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint t = new TextPaint(Paint.ANTI_ALIAS_FLAG);

    private Dessin(Context ctx, Canvas c) {
        this.c = c;
        if (figtree == null) figtree = Typeface.createFromAsset(ctx.getAssets(), "figtree.ttf");
        t.setTypeface(figtree);
    }

    static Bitmap widget(Context ctx, Donnees d, float w, float h, float densite) {
        Bitmap b = Bitmap.createBitmap(Math.round(w * densite), Math.round(h * densite), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.scale(densite, densite);
        new Dessin(ctx, c).tout(d, w, h);
        return b;
    }

    private void tout(Donnees d, float w, float h) {
        relief(new RectF(0, 0, w, h - 3), 26, 0xFF1B2148, 0xFF0F1330, 0xFF080A1E);
        float x = MARGE, y = MARGE, l = w - 2 * MARGE, total = h - 2 * MARGE;
        if (d == null) {
            RectF r = carte(x, y, l, total);
            texte("Ma journée", r.centerX(), r.centerY() - 6, 18, 800, BLANC, Paint.Align.CENTER, r.width() - 20);
            texte("Touche ici pour te connecter", r.centerX(), r.centerY() + 16, 14, 600, DOUX, Paint.Align.CENTER, r.width() - 20);
            return;
        }
        boolean haut = h >= HAUT;
        float bloc = haut ? total * 0.6f : total, g = l * 0.67f, m = bloc / 2;
        date(d, carte(x, y, g * 0.30f, m));
        rdv(d, carte(x + g * 0.30f, y, g * 0.70f, m));
        taches(d, carte(x, y + m, g * 0.30f, m));
        alcool(d, carte(x + g * 0.30f, y + m, g * 0.44f, m));
        budget(d, carte(x + g * 0.74f, y + m, g * 0.26f, m));
        cycle(d, carte(x + g, y, l - g, bloc));
        if (haut) liste(d, carte(x, y + bloc, l, total - bloc));
    }

    private void relief(RectF r, float rayon, int c1, int c2, int c3) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(c3);
        c.drawRoundRect(new RectF(r.left, r.top + 3, r.right, r.bottom + 3), rayon, rayon, p);
        p.setShader(new LinearGradient(0, r.top, r.width() * 0.2f, r.bottom, c1, c2, Shader.TileMode.CLAMP));
        c.drawRoundRect(r, rayon, rayon, p);
        p.setShader(null);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.2f);
        p.setShader(new LinearGradient(0, r.top, 0, r.top + rayon, 0x59FFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP));
        c.drawRoundRect(new RectF(r.left + .6f, r.top + .6f, r.right - .6f, r.bottom - .6f), rayon, rayon, p);
        p.setShader(null); p.setStyle(Paint.Style.FILL);
    }

    private RectF carte(float x, float y, float w, float h) {
        RectF r = new RectF(x + ECART / 2, y + ECART / 2, x + w - ECART / 2, y + h - ECART / 2 - 3);
        relief(r, 17, 0xFF4A5287, 0xFF2D3462, 0xFF161B3C);
        return r;
    }

    /** Écrit une ligne sans jamais dépasser : réduit un peu, puis coupe avec des points de suspension. */
    private void texte(String s, float x, float base, float taille, int graisse, int couleur, Paint.Align cote, float max) {
        t.setFontVariationSettings("'wght' " + graisse);
        t.setColor(couleur); t.setTextAlign(cote); t.setTextSize(taille);
        for (float k = taille; t.measureText(s) > max && k > taille * 0.82f; ) t.setTextSize(k -= 0.5f);
        c.drawText(TextUtils.ellipsize(s, t, max, TextUtils.TruncateAt.END).toString(), x, base, t);
    }

    private void arc(float cx, float cy, float r, float de, float etendue, float ep, int couleur, boolean rond) {
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(ep); p.setColor(couleur);
        p.setStrokeCap(rond ? Paint.Cap.ROUND : Paint.Cap.BUTT);
        c.drawArc(cx - r, cy - r, cx + r, cy + r, de - 90, etendue, false, p);
        p.setStyle(Paint.Style.FILL);
    }

    private static String majuscule(String s) { return s.substring(0, 1).toUpperCase(java.util.Locale.FRANCE) + s.substring(1); }

    private void date(Donnees d, RectF r) {
        float x = r.centerX(), y = r.centerY(), l = r.width() - 6;
        texte(majuscule(Donnees.JOURS[d.jour.getDayOfWeek().getValue() - 1]), x, y - 15, 11.5f, 600, DOUX, Paint.Align.CENTER, l);
        texte(String.valueOf(d.jour.getDayOfMonth()), x, y + 11, 29, 800, BLANC, Paint.Align.CENTER, l);
        texte(Donnees.MOIS[d.jour.getMonthValue() - 1], x, y + 25, 11.5f, 600, DOUX, Paint.Align.CENTER, l);
    }

    private void rdv(Donnees d, RectF r) {
        float x = r.left + 12, y = r.centerY(), l = r.width() - 22;
        if (d.rdvTitre.isEmpty()) {
            texte("Agenda", x, y - 5, 11.5f, 600, DOUX, Paint.Align.LEFT, l);
            texte(d.agendaConnu ? "Plus rien de prévu" : "Pas encore relié", x, y + 14, 15, 700, BLANC, Paint.Align.LEFT, l);
            return;
        }
        texte(d.rdvEnCours ? "En ce moment" : "Prochain rendez-vous", x, y - 15, 11.5f, 600, DOUX, Paint.Align.LEFT, l);
        texte(d.rdvHeure, x, y + 7, 21, 800, BLANC, Paint.Align.LEFT, l);
        texte(d.rdvTitre, x, y + 24, 13.5f, 600, BLANC, Paint.Align.LEFT, l);
    }

    private void taches(Donnees d, RectF r) {
        float cx = r.centerX(), rayon = Math.min(r.height() * 0.27f, r.width() * 0.32f), cy = r.centerY() - 7;
        arc(cx, cy, rayon, 0, 360, 5.5f, PISTE, false);
        if (d.faites > 0) arc(cx, cy, rayon, 0, 360f * d.faites / d.total, 5.5f, 0xFF7F9BFF, d.faites < d.total);
        texte(d.total < 0 ? "–" : String.valueOf(d.total - d.faites), cx, cy + 6, 16.5f, 800, BLANC, Paint.Align.CENTER, rayon * 1.7f);
        texte("à faire", cx, r.bottom - 7, 11.5f, 600, DOUX, Paint.Align.CENTER, r.width() - 6);
    }

    private void alcool(Donnees d, RectF r) {
        float x = r.left + 10, y = r.centerY(), l = r.width() - 20;
        if (!d.alcoolConnu) {
            texte("Alcool", x, y - 5, 11.5f, 600, DOUX, Paint.Align.LEFT, l);
            texte("Rien de noté", x, y + 13, 13.5f, 700, BLANC, Paint.Align.LEFT, l);
            return;
        }
        texte(d.serie + (d.serie > 1 ? " jours" : " jour"), x, y - 9, 18, 800, BLANC, Paint.Align.LEFT, l);
        texte("sans alcool", x, y + 5, 11.5f, 600, DOUX, Paint.Align.LEFT, l);
        float pas = l / 7, rayon = Math.min(5.5f, pas / 2 - 1);
        for (int i = 0; i < 7; i++) {
            float cx = x + pas * (i + .5f), cy = y + 18;
            if (d.sept[i] < 0) {
                p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.2f); p.setColor(0x99FFFFFF);
                p.setPathEffect(new DashPathEffect(new float[] {2.2f, 1.8f}, 0));
                c.drawCircle(cx, cy, rayon - .6f, p);
                p.setPathEffect(null); p.setStyle(Paint.Style.FILL);
            } else {
                p.setColor(d.sept[i] == 1 ? 0xFFF2495C : 0xFF1FBF86); c.drawCircle(cx, cy, rayon, p);
                p.setColor(0x8CFFFFFF); c.drawCircle(cx - rayon * .3f, cy - rayon * .35f, rayon * .3f, p);
            }
        }
    }

    /** Volontairement discret : une petite jauge, sans mot ni montant. */
    private void budget(Donnees d, RectF r) {
        float cx = r.centerX(), rayon = Math.min(r.width(), r.height()) * 0.27f, cy = r.centerY() + rayon * .22f;
        arc(cx, cy, rayon, -110, 220, 5.5f, PISTE, true);
        if (d.depassement) arc(cx, cy, rayon, -110, 220, 5.5f, ROUGE, true);
        else if (d.budgetConnu && d.part > 0) arc(cx, cy, rayon, -110, (float) (220 * d.part), 5.5f, VERT, true);
    }

    private void cycle(Donnees d, RectF r) {
        float cx = r.centerX();
        if (d.cycleJour == 0) {
            texte("Cycle", cx, r.centerY() - 5, 11.5f, 600, DOUX, Paint.Align.CENTER, r.width() - 10);
            texte("À compléter", cx, r.centerY() + 14, 14, 700, BLANC, Paint.Align.CENTER, r.width() - 10);
            return;
        }
        float rayon = Math.min(r.width() / 2 - 13, (r.height() - 48) / 2 - 5), cy = r.centerY() - 3;
        texte("Cycle, jour " + d.cycleJour, cx, r.top + 16, 11.5f, 600, DOUX, Paint.Align.CENTER, r.width() - 10);
        if (d.bande != null) {
            float t0 = 0, somme = 0;
            for (int n : d.bande) somme += n;
            for (int i = 0; i < 4; i++) {
                float e = 360 * d.bande[i] / somme;
                if (i == 2) { arc(cx, cy, rayon, t0 + 1.5f, e - 3, 10.5f, 0xFFAEBBFF, false); arc(cx, cy, rayon, t0 + 3.5f, e - 7, 7.5f, PHASES[2], false); }
                else arc(cx, cy, rayon, t0 + 2, e - 4, 9, PHASES[i], false);
                t0 += e;
            }
        } else { arc(cx, cy, rayon, 0, 360, 9, PISTE, false); arc(cx, cy, rayon, 0, (float) (360 * d.position), 9, PHASES[0], false); }
        double a = Math.PI * 2 * d.position;
        float bx = cx + rayon * (float) Math.sin(a), by = cy - rayon * (float) Math.cos(a);
        p.setColor(0x33000000); c.drawCircle(bx, by + 1, 7, p);
        p.setColor(BLANC); c.drawCircle(bx, by, 6.5f, p);
        texte(d.cycleAvant == 0 ? "Jour J" : Math.abs(d.cycleAvant) + " j", cx, cy + 4, 20, 800, BLANC, Paint.Align.CENTER, rayon * 1.7f);
        texte(d.cycleAvant > 0 ? "avant règles" : d.cycleAvant < 0 ? "de retard" : "règles", cx, cy + 17, 10.5f, 600, DOUX, Paint.Align.CENTER, rayon * 1.75f);
        texte(d.phase, cx, r.bottom - 9, 14, 800, BLANC, Paint.Align.CENTER, r.width() - 10);
    }

    private void liste(Donnees d, RectF r) {
        float x = r.left + 13, l = r.width() - 26;
        String titre = d.priorites > 1 ? d.priorites + " priorités" : d.priorites == 1 ? "1 priorité" : "À faire aujourd’hui";
        texte(titre, x, r.top + 19, 13, 800, d.priorites > 0 ? ROUGE : BLANC, Paint.Align.LEFT, l * .65f);
        if (d.mails > 0) texte(d.mails + (d.mails > 1 ? " mails" : " mail"), r.right - 13, r.top + 19, 12, 600, DOUX, Paint.Align.RIGHT, l * .3f);
        if (d.aFaire.isEmpty()) {
            texte(d.total < 0 ? "Notion n’est pas encore relié" : d.total == 0 ? "Rien de noté" : "Tout est fait", x, r.top + 39, 14, 600, DOUX, Paint.Align.LEFT, l);
            return;
        }
        int places = Math.max(1, (int) ((r.height() - 28) / 19)), n = d.aFaire.size();
        for (int i = 0; i < Math.min(places, n); i++) {
            float base = r.top + 39 + i * 19;
            if (i == places - 1 && n > places) { texte("et " + (n - i) + " autres", x + 15, base, 13, 600, DOUX, Paint.Align.LEFT, l - 15); break; }
            Donnees.Ligne g = d.aFaire.get(i);
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.6f); p.setColor(g.rouge ? ROUGE : DOUX);
            c.drawCircle(x + 4.5f, base - 4.5f, 4, p); p.setStyle(Paint.Style.FILL);
            texte(g.texte, x + 15, base, 14, g.rouge ? 700 : 500, BLANC, Paint.Align.LEFT, l - 15);
        }
    }
}
