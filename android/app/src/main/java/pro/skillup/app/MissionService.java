package pro.skillup.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;

/**
 * Foreground location service for field missions.
 * Records the route with the platform LocationManager (no Play Services needed),
 * posts each point to Supabase with the signed-in user's token, and keeps the
 * points in SharedPreferences while the network is down, flushing them later.
 */
public class MissionService extends Service implements LocationListener {
    public static final String ACTION_START = "pro.skillup.app.MISSION_START";
    public static final String ACTION_STOP = "pro.skillup.app.MISSION_STOP";
    private static final String CHANNEL = "mission_tracking";
    private static final int NOTIF_ID = 4711;
    private static final String PREFS = "skillup_mission";
    private static final long MIN_TIME_MS = 15000L;
    private static final float MIN_DIST_M = 15f;

    private LocationManager lm;
    private String missionId, tenantId, token, apiKey, baseUrl;
    private int sent = 0;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences sp = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopTracking();
            return START_NOT_STICKY;
        }
        if (intent != null) {
            missionId = intent.getStringExtra("mission_id");
            tenantId = intent.getStringExtra("tenant_id");
            token = intent.getStringExtra("token");
            apiKey = intent.getStringExtra("api_key");
            baseUrl = intent.getStringExtra("base_url");
            sp.edit().putString("mission_id", missionId).putString("tenant_id", tenantId)
              .putString("token", token).putString("api_key", apiKey).putString("base_url", baseUrl).apply();
        } else {
            missionId = sp.getString("mission_id", null);
            tenantId = sp.getString("tenant_id", null);
            token = sp.getString("token", null);
            apiKey = sp.getString("api_key", null);
            baseUrl = sp.getString("base_url", null);
        }
        if (missionId == null || token == null) { stopSelf(); return START_NOT_STICKY; }

        startForegroundCompat();
        startTracking();
        flushQueue();
        return START_STICKY;
    }

    private void startForegroundCompat() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Mission tracking", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Keeps recording the mission route while the app is in the background");
            nm.createNotificationChannel(ch);
        }
        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        Notification n = b.setContentTitle("SkillUp Pro")
            .setContentText("Mission route is being recorded")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setOngoing(true)
            .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    private void startTracking() {
        lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        try {
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, MIN_TIME_MS, MIN_DIST_M, this);
            if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, MIN_TIME_MS * 2, MIN_DIST_M * 2, this);
        } catch (SecurityException e) {
            Log.w("SkillUp", "location permission missing", e);
            stopSelf();
        }
    }

    private void stopTracking() {
        if (lm != null) { try { lm.removeUpdates(this); } catch (Exception ignored) {} }
        stopForeground(true);
        stopSelf();
    }

    @Override public void onLocationChanged(Location loc) {
        if (loc == null) return;
        JSONObject o = new JSONObject();
        try {
            o.put("mission_id", missionId);
            o.put("tenant_id", tenantId);
            o.put("lat", loc.getLatitude());
            o.put("lon", loc.getLongitude());
            o.put("accuracy", loc.hasAccuracy() ? (double) loc.getAccuracy() : JSONObject.NULL);
        } catch (Exception ignored) { return; }
        queue(o);
        flushQueue();
    }

    @Override public void onStatusChanged(String p, int s, Bundle b) {}
    @Override public void onProviderEnabled(String p) {}
    @Override public void onProviderDisabled(String p) {}

    private void queue(JSONObject o) {
        SharedPreferences sp = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String raw = sp.getString("queue", "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            arr.put(o);
            sp.edit().putString("queue", arr.toString()).apply();
        } catch (Exception ignored) {}
    }

    /** Sends queued points; keeps whatever fails so nothing is lost offline. */
    private synchronized void flushQueue() {
        SharedPreferences sp = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONArray pending;
        try { pending = new JSONArray(sp.getString("queue", "[]")); } catch (Exception e) { return; }
        if (pending.length() == 0) return;
        JSONArray still = new JSONArray();
        for (int i = 0; i < pending.length(); i++) {
            JSONObject p = pending.optJSONObject(i);
            if (p == null) continue;
            if (!post(p)) still.put(p);
        }
        sp.edit().putString("queue", still.toString()).apply();
    }

    private boolean post(JSONObject point) {
        HttpURLConnection c = null;
        try {
            URL url = new URL(baseUrl + "/rest/v1/mission_points");
            c = (HttpURLConnection) url.openConnection();
            c.setRequestMethod("POST");
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("apikey", apiKey);
            c.setRequestProperty("Authorization", "Bearer " + token);
            c.setRequestProperty("Prefer", "return=minimal");
            JSONArray body = new JSONArray(); body.put(point);
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes("UTF-8"));
            os.close();
            int code = c.getResponseCode();
            return code >= 200 && code < 300;
        } catch (Exception e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
