package com.monstermatch.game;

import android.app.Activity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Shows the game that is packed inside the app. It needs no internet and asks for no access to it. */
public class MainActivity extends Activity {
    // A reserved address that is answered from the app's own files, so saved progress has a stable home.
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private int crashes = 0;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        open();
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(0xFF120D1F);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                ((ViewGroup) v.getParent()).removeView(v); v.destroy();
                if (++crashes < 3) open();   // start again instead of crashing, but not forever
                else { Toast.makeText(MainActivity.this, "Please update Android System WebView, then open the game again.", Toast.LENGTH_LONG).show(); finish(); }
                return true;
            }
        });
        setContentView(web);
        web.setFocusableInTouchMode(true);
        web.requestFocus();
        web.loadUrl("https://" + HOST + "/index.html?app=1");
        hideBars();
    }

    private WebResourceResponse serve(Uri u) {
        Map<String, String> head = new HashMap<>();
        if (HOST.equals(u.getHost()) && u.getPath() != null) {
            String path = u.getPath().substring(1);
            try { return new WebResourceResponse(type(path), path.matches(".*\\.(html|js)") ? "utf-8" : null, 200, "OK", head, getAssets().open("www/" + path)); }
            catch (IOException e) { /* not one of ours: 404 below */ }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", head, new ByteArrayInputStream(new byte[0]));
    }

    private static String type(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }

    // The OK button on TV remotes and A on game controllers act as Enter.
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_BUTTON_A)
            e = new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(), KeyEvent.KEYCODE_ENTER, e.getRepeatCount(), e.getMetaState());
        return super.dispatchKeyEvent(e);
    }

    // Back pauses the game or closes a menu; from the first screen it leaves the app.
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.appBack ? appBack() : false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override protected void onPause() { web.evaluateJavascript("window.appSleep && appSleep(true)", null); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.evaluateJavascript("window.appSleep && appSleep(false)", null); hideBars(); }
    @Override protected void onDestroy() { if (!isFinishing() || crashes < 3) web.destroy(); super.onDestroy(); }
}
