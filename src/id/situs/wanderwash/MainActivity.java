package id.situs.wanderwash;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Shows the page that is packed in the app (folder assets) and lets it buzz and share a picture. */
public class MainActivity extends Activity {
    private static final String HOST = "wanderwash.invalid"; // never a real site; every request is answered from the app
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.stage));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web.setWebViewClient(new PackedFiles());
        web.addJavascriptInterface(new Shell(), "WanderwashShell");
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        hideSystemBars();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onPause() { web.onPause(); super.onPause(); }

    @Override
    protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** Back closes the open menu first; without a menu it leaves the game. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !!d; })()", closed -> { if (!"true".equals(closed)) super.onBackPressed(); });
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.hide(WindowInsets.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN);
        }
    }

    private class Shell {
        @JavascriptInterface
        public void buzz(int ms, int strength) {
            Vibrator v = getSystemService(Vibrator.class);
            if (v == null || !v.hasVibrator()) return;
            VibrationEffect e = VibrationEffect.createOneShot(Math.max(1, Math.min(ms, 80)), Math.max(1, Math.min(strength, 255)));
            if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA));
            else v.vibrate(e);
        }

        /** Saves the picture in the gallery (Pictures/Wanderwash) and opens the share screen. */
        @JavascriptInterface
        public void share(String base64, String name) {
            Uri uri = null;
            try {
                ContentValues about = new ContentValues();
                about.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                about.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                about.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Wanderwash");
                uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, about);
                if (uri == null) throw new IOException("no place for the picture");
                try (OutputStream out = getContentResolver().openOutputStream(uri)) { out.write(Base64.decode(base64, Base64.DEFAULT)); }
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(android.content.ClipData.newRawUri(null, uri)); // lets the share screen show it
                runOnUiThread(() -> {
                    Toast.makeText(MainActivity.this, "Saved in your gallery", Toast.LENGTH_SHORT).show();
                    startActivity(Intent.createChooser(send, null));
                });
            } catch (IOException | RuntimeException e) {
                if (uri != null) getContentResolver().delete(uri, null, null);
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "The picture could not be saved", Toast.LENGTH_LONG).show());
            }
        }
    }

    private class PackedFiles extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String path = r.getUrl().getPath();
            try {
                if (!HOST.equals(r.getUrl().getHost()) || path == null) throw new IOException("not ours");
                return new WebResourceResponse(type(path), null, getAssets().open(path.substring(1)));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", null, 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
    }

    private static String type(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }
}
