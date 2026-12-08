package ca.eightseconds.maniarummy;

import android.app.Activity;
import android.app.ActivityOptions;
import android.app.Presentation;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

/**
 * Mania Rummy for Android.
 *
 * On a two-screen handheld such as the AYN Thor, the table and your opponents are on the top screen
 * and your hand is on the bottom screen. On a normal phone everything is on one screen.
 *
 * Both screens show the same game page (assets/index.html) in a WebView. The page on the top screen
 * runs the game; the two pages talk to each other through the ThorBridge object below.
 */
public class MainActivity extends Activity implements DisplayManager.DisplayListener {
    private static final String PAGE = "file:///android_asset/index.html";
    private static final int FELT = Color.rgb(0, 128, 0);

    private final Handler ui = new Handler(Looper.getMainLooper());
    private DisplayManager displays;
    private WebView top;
    private WebView bottom;
    private BottomScreen bottomScreen;
    private volatile String topMode = "app"; // "top" when the bottom screen is in use, "app" for one screen
    private boolean started;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // The game belongs on the main (top) screen. If Android opened it on the other screen, move it.
        if (Build.VERSION.SDK_INT >= 30 && !getIntent().getBooleanExtra("moved", false)) {
            Display here = getDisplay();
            if (here != null && here.getDisplayId() != Display.DEFAULT_DISPLAY) {
                try {
                    Intent again = new Intent(this, MainActivity.class)
                            .putExtra("moved", true)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ActivityOptions where = ActivityOptions.makeBasic();
                    where.setLaunchDisplayId(Display.DEFAULT_DISPLAY);
                    startActivity(again, where.toBundle());
                    finish();
                    return;
                } catch (RuntimeException e) {
                    // stay where we are
                }
            }
        }
        displays = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        topMode = otherDisplay() != null ? "top" : "app";
        top = makeWebView(this, "top");
        setContentView(top);
        fullscreen(getWindow());
        top.loadUrl(PAGE);
        displays.registerDisplayListener(this, ui);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        started = true;
        if (top == null) return;
        if (otherDisplay() != null) {
            setMode("top");
            showBottom();
        } else {
            setMode("app");
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (top == null) return;
        top.onResume();
        top.resumeTimers();
        fullscreen(getWindow());
    }

    @Override
    protected void onPause() {
        if (top != null) {
            top.onPause();
            top.pauseTimers();
        }
        super.onPause();
    }

    @Override
    protected void onStop() {
        started = false;
        // give the bottom screen back to the system while the game is in the background
        hideBottom();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (displays != null) displays.unregisterDisplayListener(this);
        hideBottom();
        if (top != null) {
            top.destroy();
            top = null;
        }
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) fullscreen(getWindow());
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        back();
    }

    /** Back closes whatever is open in the game; with nothing open, the game goes to the background. */
    private void back() {
        if (top == null) {
            finish();
            return;
        }
        top.evaluateJavascript("window.__mrBack ? window.__mrBack() : false", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }

    // ---------- the second screen ----------

    /** The other screen (the Thor's bottom screen), or null on a one-screen device. */
    private Display otherDisplay() {
        if (displays == null) return null;
        int mine = Display.DEFAULT_DISPLAY;
        if (Build.VERSION.SDK_INT >= 30 && getDisplay() != null) mine = getDisplay().getDisplayId();
        for (Display d : displays.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION)) {
            if (d.getDisplayId() != mine && d.isValid()) return d;
        }
        for (Display d : displays.getDisplays()) {
            if (d.getDisplayId() != mine && d.isValid()) return d;
        }
        return null;
    }

    private void showBottom() {
        if (bottomScreen != null) return;
        Display d = otherDisplay();
        if (d == null) return;
        try {
            BottomScreen s = new BottomScreen(this, d);
            s.setOnDismissListener(x -> {
                if (bottomScreen == s) bottomScreen = null;
                WebView b = s.web;
                if (bottom == b) bottom = null;
                if (b != null) b.destroy();
            });
            bottomScreen = s;
            s.show();
        } catch (RuntimeException e) {
            // the system wouldn't let us use that screen: play on one screen instead
            bottomScreen = null;
            setMode("app");
        }
    }

    private void hideBottom() {
        if (bottomScreen != null) bottomScreen.dismiss();
    }

    private void setMode(String mode) {
        if (mode.equals(topMode)) return;
        topMode = mode;
        if (top != null) top.evaluateJavascript("window.__mrSetMode && window.__mrSetMode('" + mode + "')", null);
    }

    @Override
    public void onDisplayAdded(int displayId) {
        if (started && bottomScreen == null && otherDisplay() != null) {
            setMode("top");
            showBottom();
        }
    }

    @Override
    public void onDisplayRemoved(int displayId) {
        if (bottomScreen != null && bottomScreen.getDisplay().getDisplayId() == displayId) hideBottom();
        if (otherDisplay() == null) setMode("app");
    }

    @Override
    public void onDisplayChanged(int displayId) {
    }

    /** The bottom screen: a full-screen window on the other display showing your hand. */
    private class BottomScreen extends Presentation {
        WebView web;

        BottomScreen(Context outer, Display display) {
            super(outer, display);
        }

        @Override
        protected void onCreate(Bundle state) {
            super.onCreate(state);
            web = makeWebView(getContext(), "bottom");
            bottom = web;
            setContentView(web);
            Window w = getWindow();
            if (w != null) {
                w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
                w.setBackgroundDrawable(new ColorDrawable(FELT));
            }
            fullscreen(w);
            web.loadUrl(PAGE);
        }

        @SuppressWarnings("deprecation")
        @Override
        public void onBackPressed() {
            back();
        }
    }

    // ---------- web pages ----------

    private WebView makeWebView(Context context, String screen) {
        WebView w = new WebView(context);
        w.setBackgroundColor(FELT);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // saved options and statistics
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false); // sound effects
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setVerticalScrollBarEnabled(false);
        w.setHorizontalScrollBarEnabled(false);
        w.setLongClickable(false);
        w.setOnLongClickListener(v -> true);
        w.setWebChromeClient(new WebChromeClient());
        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }
        });
        w.addJavascriptInterface(new Bridge(screen), "ThorBridge");
        return w;
    }

    /** What the game page sees as window.ThorBridge. Each screen gets its own. */
    private class Bridge {
        private final String screen;

        Bridge(String screen) {
            this.screen = screen;
        }

        /** Which screen this page is on: "top", "bottom", or "app" for a one-screen device. */
        @JavascriptInterface
        public String screen() {
            return "top".equals(screen) ? topMode : screen;
        }

        /** Passes a message to the page on the other screen. */
        @JavascriptInterface
        public void send(String json) {
            final String js = "window.__mrRecv && window.__mrRecv(" + JSONObject.quote(json) + ")";
            ui.post(() -> {
                WebView to = "bottom".equals(screen) ? top : bottom;
                if (to != null) to.evaluateJavascript(js, null);
            });
        }
    }

    // ---------- full screen ----------

    @SuppressWarnings("deprecation")
    static void fullscreen(Window w) {
        if (w == null) return;
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }
}
