package pro.skillup.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/** SkillUp Pro shell: the live web app in a WebView plus the native background-location bridge. */
public class MainActivity extends Activity {
    private static final String APP_URL = "https://hebanabilwd.github.io/skillup-pro/";
    private static final String SUPABASE_URL = "https://iwxtafkfgligjzrsxqjs.supabase.co";
    private static final String SUPABASE_KEY = "sb_publishable_pfy6gWdpjA4eJOx0hXwpiQ_YyZQR4SZ";
    private WebView web;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingMissionId, pendingTenantId, pendingToken;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        web.setBackgroundColor(0xFFFFFFFF);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " SkillUpProApp/1.1");

        web.addJavascriptInterface(new Bridge(), "SkillUpNative");

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                String host = req.getUrl().getHost();
                if (host != null && host.endsWith("hebanabilwd.github.io")) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, req.getUrl()));
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                askForegroundLocation();
                cb.invoke(origin, true, false);
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                filePathCallback = cb;
                try { startActivityForResult(params.createIntent(), 20); } catch (Exception e) { filePathCallback = null; return false; }
                return true;
            }
        });

        askNotifications();
        askForegroundLocation();
        web.loadUrl(APP_URL);
    }

    /** Called from the web page (see src/lib/native.ts) when a mission starts. */
    private class Bridge {
        @JavascriptInterface public void startMission(String missionId, String tenantId, String token) {
            pendingMissionId = missionId; pendingTenantId = tenantId; pendingToken = token;
            runOnUiThread(new Runnable() { public void run() {
                if (!hasBackgroundLocation()) { askBackgroundLocation(); return; }
                launchService();
            }});
        }
        @JavascriptInterface public void stopMission() {
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(MainActivity.this, MissionService.class).setAction(MissionService.ACTION_STOP);
                startService(i);
                toast("تم إيقاف تسجيل الموقع");
            }});
        }
        @JavascriptInterface public void requestPermissions() { runOnUiThread(new Runnable() { public void run() { askNotifications(); askForegroundLocation(); askBackgroundLocation(); } }); }
        @JavascriptInterface public String platform() { return "android"; }
    }

    private void launchService() {
        Intent i = new Intent(this, MissionService.class).setAction(MissionService.ACTION_START);
        i.putExtra("mission_id", pendingMissionId);
        i.putExtra("tenant_id", pendingTenantId);
        i.putExtra("token", pendingToken);
        i.putExtra("api_key", SUPABASE_KEY);
        i.putExtra("base_url", SUPABASE_URL);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(i); else startService(i);
        toast("تسجيل الموقع شغال في الخلفية");
    }

    private boolean granted(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
    private boolean hasBackgroundLocation() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION);
    }

    private void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 30);
    }
    private void askForegroundLocation() {
        if (!granted(Manifest.permission.ACCESS_FINE_LOCATION)) requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 10);
    }
    private void askBackgroundLocation() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION)) {
            toast("اختار «السماح دايماً» عشان التسجيل يكمّل والتطبيق مقفول");
            requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, 11);
        } else if (pendingMissionId != null) {
            launchService();
        }
    }
    private void toast(String m) { Toast.makeText(this, m, Toast.LENGTH_LONG).show(); }

    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == 11) {
            if (hasBackgroundLocation()) { launchService(); }
            else { openBatterySettingsHint(); }
        }
    }

    /** Xiaomi/Oppo often keep the "always" option behind an extra screen; send the user there. */
    private void openBatterySettingsHint() {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
            startActivity(i);
            toast("فعّل «الموقع دايماً» و«بدون قيود بطارية» من إعدادات التطبيق");
        } catch (Exception ignored) {}
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == 20 && filePathCallback != null) {
            Uri[] uris = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    uris = new Uri[n];
                    for (int i = 0; i < n; i++) uris[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) uris = new Uri[]{ data.getData() };
            }
            filePathCallback.onReceiveValue(uris);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
