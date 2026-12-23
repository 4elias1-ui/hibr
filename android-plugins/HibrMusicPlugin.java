package com.hibr.writer;

import android.Manifest;
import android.content.ContentUris;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;

/** Reads the device's music library (MediaStore) and keeps playback alive in the background. */
@CapacitorPlugin(
    name = "HibrMusic",
    permissions = {
        @Permission(alias = "audio", strings = { "android.permission.READ_MEDIA_AUDIO" }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class HibrMusicPlugin extends Plugin {

    private String alias() {
        return Build.VERSION.SDK_INT >= 33 ? "audio" : "storage";
    }

    @PluginMethod
    public void check(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", getPermissionState(alias()) == PermissionState.GRANTED);
        call.resolve(r);
    }

    @PluginMethod
    public void ask(PluginCall call) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) {
            check(call);
            return;
        }
        requestPermissionForAlias(alias(), call, "askDone");
    }

    @PermissionCallback
    private void askDone(PluginCall call) {
        check(call);
    }

    @PluginMethod
    public void scan(final PluginCall call) {
        if (getPermissionState(alias()) != PermissionState.GRANTED) {
            call.reject("no permission");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                Cursor c = null;
                try {
                    JSArray arr = new JSArray();
                    String[] proj = new String[] {
                        MediaStore.Audio.Media._ID,
                        MediaStore.Audio.Media.TITLE,
                        MediaStore.Audio.Media.ARTIST,
                        MediaStore.Audio.Media.ALBUM,
                        MediaStore.Audio.Media.DURATION,
                        MediaStore.Audio.Media.DATA,
                        MediaStore.Audio.Media.DATE_ADDED
                    };
                    String sel = MediaStore.Audio.Media.IS_MUSIC + " != 0 AND " + MediaStore.Audio.Media.DURATION + " >= 20000";
                    c = getContext().getContentResolver().query(
                        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, proj, sel, null,
                        MediaStore.Audio.Media.TITLE + " COLLATE NOCASE ASC");
                    if (c != null) {
                        while (c.moveToNext()) {
                            JSObject o = new JSObject();
                            o.put("id", c.getLong(0));
                            o.put("title", c.getString(1));
                            o.put("artist", c.getString(2));
                            o.put("album", c.getString(3));
                            o.put("dur", c.getLong(4) / 1000.0);
                            o.put("path", c.getString(5));
                            o.put("added", c.getLong(6) * 1000L);
                            arr.put(o);
                        }
                    }
                    JSObject r = new JSObject();
                    r.put("songs", arr);
                    call.resolve(r);
                } catch (Exception e) {
                    call.reject("scan failed: " + e.getMessage());
                } finally {
                    if (c != null) {
                        try { c.close(); } catch (Exception ignored) { }
                    }
                }
            }
        }).start();
    }

    @PluginMethod
    public void art(final PluginCall call) {
        final String idS = call.getString("id");
        final String path = call.getString("path");
        final int size = call.getInt("size", 300);
        new Thread(new Runnable() {
            @Override
            public void run() {
                Bitmap bm = null;
                try {
                    if (Build.VERSION.SDK_INT >= 29 && idS != null) {
                        Uri u = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, Long.parseLong(idS));
                        bm = getContext().getContentResolver().loadThumbnail(u, new Size(size, size), null);
                    }
                } catch (Exception e) {
                    bm = null;
                }
                if (bm == null && path != null) {
                    MediaMetadataRetriever r = new MediaMetadataRetriever();
                    try {
                        r.setDataSource(path);
                        byte[] p = r.getEmbeddedPicture();
                        if (p != null) {
                            BitmapFactory.Options o = new BitmapFactory.Options();
                            o.inSampleSize = 2;
                            bm = BitmapFactory.decodeByteArray(p, 0, p.length, o);
                        }
                    } catch (Exception e) {
                        bm = null;
                    } finally {
                        try { r.release(); } catch (Exception ignored) { }
                    }
                }
                JSObject out = new JSObject();
                if (bm != null) {
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    bm.compress(Bitmap.CompressFormat.JPEG, 82, bo);
                    out.put("data", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
                }
                call.resolve(out);
            }
        }).start();
    }

    @PluginMethod
    public void keep(PluginCall call) {
        Boolean on = call.getBoolean("on", false);
        String title = call.getString("title", "حبر");
        try {
            Intent i = new Intent(getContext(), MusicKeepService.class);
            i.putExtra("title", title);
            if (on != null && on) {
                if (Build.VERSION.SDK_INT >= 26) {
                    getContext().startForegroundService(i);
                } else {
                    getContext().startService(i);
                }
            } else {
                getContext().stopService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }
}
