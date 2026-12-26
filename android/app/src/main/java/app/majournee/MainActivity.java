package app.majournee;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.security.SecureRandom;
import org.json.JSONException;
import org.json.JSONObject;

/** Affiche Ma journée et les applis reliées en plein écran, sans navigateur, et alimente le widget. */
public class MainActivity extends Activity {
    private static final int FICHIER = 1;
    private WebView web;
    private String jeton; // connexion Google reçue, à transmettre une fois la page prête
    private boolean prete;
    private ValueCallback<Uri[]> choix;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fond));
        FrameLayout cadre = new FrameLayout(this);
        cadre.setBackgroundColor(getColor(R.color.fond));
        cadre.addView(web);
        cadre.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets x = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(x.left, x.top, x.right, x.bottom);
                return WindowInsets.CONSUMED;
            }
            return v.onApplyWindowInsets(i);
        });
        if (Build.VERSION.SDK_INT < 30) cadre.setFitsSystemWindows(true);
        setContentView(cadre);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        web.addJavascriptInterface(new Pont(), "MaJournee");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame() || r.getUrl().toString().startsWith(BuildConfig.SITE)) return false;
                ouvrir(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap i) { prete = false; }
            @Override public void onPageFinished(WebView v, String url) { prete = url.startsWith(BuildConfig.SITE + "journee/"); transmettre(); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#0f1330;color:#fff;font:18px sans-serif;display:grid;place-items:center;height:90vh;text-align:center'><p>Pas de connexion pour le moment.<br>Ferme l’appli puis rouvre-la quand le réseau est revenu.</p>", "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> r, FileChooserParams p) {
                if (choix != null) choix.onReceiveValue(null);
                choix = r;
                try { startActivityForResult(p.createIntent().setType("*/*"), FICHIER); } catch (ActivityNotFoundException e) { choix = null; return false; }
                return true;
            }
        });
        recevoir(getIntent(), true);
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); recevoir(i, false); }

    private void recevoir(Intent i, boolean debut) {
        Uri u = i.getData();
        if (u != null && "majournee".equals(u.getScheme()) && u.isHierarchical()) {
            if (new Stock(this).attendu(u.getQueryParameter("etat"))) jeton = u.getQueryParameter("jeton");
            i.setData(null);
            String ici = web.getUrl();
            if (debut || ici == null || !ici.startsWith(BuildConfig.SITE + "journee/")) web.loadUrl(BuildConfig.SITE + "journee/"); else transmettre();
            return;
        }
        String page = i.getStringExtra("page");
        if (page != null && !page.matches("|journee/|cycle/")) page = null;
        if (debut || page != null) web.loadUrl(BuildConfig.SITE + (page == null ? "journee/" : page));
    }

    private void transmettre() {
        if (jeton == null || !prete) return;
        web.evaluateJavascript("window.connexionAppli(" + JSONObject.quote(jeton) + ")", null);
        jeton = null;
    }

    private void ouvrir(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { /* aucune appli pour ce lien */ } }

    /** Appelé par le site affiché. Seul notre site peut s'ouvrir ici : les autres liens partent dans leur appli. */
    private final class Pont {
        @JavascriptInterface public void connexion() {
            byte[] b = new byte[24];
            new SecureRandom().nextBytes(b);
            String etat = Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            new Stock(MainActivity.this).attendre(etat);
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.SITE + "journee/?appli=" + etat + "&paquet=" + getPackageName()));
            try { getPackageManager().getPackageInfo("com.android.chrome", 0); i.setPackage("com.android.chrome"); } catch (PackageManager.NameNotFoundException e) { /* navigateur par défaut */ }
            Bundle x = new Bundle();
            x.putBinder("android.support.customtabs.extra.SESSION", null); // onglet simple, sans barre de navigateur
            i.putExtras(x);
            runOnUiThread(() -> ouvrir(i));
        }
        @JavascriptInterface public void donnees(String json) throws JSONException {
            JSONObject o = new JSONObject(json);
            Stock s = new Stock(MainActivity.this);
            s.session(o.getJSONObject("session"));
            JSONObject e = o.getJSONObject("etat");
            if (e.isNull("mails")) e.put("mails", s.etat().opt("mails")); // pas encore relus dans l'appli
            s.etat(e);
            Widget.actualiser(MainActivity.this);
            if (Widget.pose(MainActivity.this)) Synchro.programmer(MainActivity.this);
        }
        @JavascriptInterface public void deconnexion() { new Stock(MainActivity.this).vider(); Widget.actualiser(MainActivity.this); }
    }

    @Override protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (q != FICHIER || choix == null) return;
        choix.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r, d));
        choix = null;
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
