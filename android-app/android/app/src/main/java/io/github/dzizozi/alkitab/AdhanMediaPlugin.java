package io.github.dzizozi.alkitab;

import android.os.StatFs;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Optional adhan background videos: the catalog and the clips live on GitHub releases (no CORS there, so the
 * WebView cannot fetch them itself). Files are kept in the app's private storage: files/adhan/<name>.
 */
@CapacitorPlugin(name = "AdhanMedia")
public class AdhanMediaPlugin extends Plugin {

    private File dir() { File d = new File(getContext().getFilesDir(), "adhan"); if (!d.exists()) d.mkdirs(); return d; }

    private static boolean safeName(String n) { return n != null && n.matches("[A-Za-z0-9._-]{1,80}") && !n.contains(".."); }

    private static final long MAX_BYTES = 128L * 1024 * 1024;
    private static final long SPACE_RESERVE = 50_000_000L;

    private HttpURLConnection open(String url) throws Exception {
        URL target = new URL(url);
        for (int hop = 0; hop < 6; hop++) {
            if (!"https".equals(target.getProtocol())) throw new IOException("bad redirect");
            HttpURLConnection c = (HttpURLConnection) target.openConnection();
            boolean handoff = false;
            try {
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false); // Never reuse an expired, signed GitHub asset redirect.
                c.setRequestProperty("Cache-Control", "no-cache");
                c.setRequestProperty("Accept-Encoding", "identity");
                c.setRequestProperty("User-Agent", "KitabMawqut-Media");
                c.setConnectTimeout(12000); c.setReadTimeout(20000);
                int code = c.getResponseCode();
                String location = c.getHeaderField("Location");
                if (code >= 300 && code < 400 && location != null) {
                    target = new URL(target, location);
                    continue;
                }
                if (code != 200) throw new HttpError(code);
                handoff = true;
                return c;
            } finally { if (!handoff) c.disconnect(); }
        }
        throw new IOException("too many redirects");
    }

    private static class HttpError extends IOException {
        final int code;
        HttpError(int code) { super("HTTP " + code); this.code = code; }
    }

    private boolean retryable(Exception e) {
        if (e instanceof HttpError) {
            int code = ((HttpError) e).code;
            return code == 403 || code == 408 || code == 429 || code >= 500;
        }
        return e instanceof java.net.SocketException || e instanceof java.net.SocketTimeoutException
                || e instanceof java.net.UnknownHostException || e instanceof java.io.EOFException;
    }

    private interface Fetch<T> { T read(HttpURLConnection c) throws Exception; }
    private <T> T fetch(String url, Fetch<T> action) throws Exception {
        for (int attempt = 0; ; attempt++) {
            HttpURLConnection c = null;
            try { c = open(url); return action.read(c); }
            catch (Exception e) { if (attempt != 0 || !retryable(e)) throw e; }
            finally { if (c != null) c.disconnect(); }
            Thread.sleep(700);
        }
    }

    @PluginMethod
    public void fetchText(PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) { call.reject("bad url"); return; }
        new Thread(() -> {
            try {
                String text = fetch(url, c -> {
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    try (InputStream in = c.getInputStream()) {
                        byte[] b = new byte[16384]; int n;
                        while ((n = in.read(b)) != -1) {
                            if (bo.size() + n > 2_000_000) throw new IOException("too big");
                            bo.write(b, 0, n);
                        }
                    }
                    return bo.toString("UTF-8");
                });
                JSObject r = new JSObject(); r.put("text", text); call.resolve(r);
            } catch (Exception e) { call.reject(e.getMessage() == null ? "fetch failed" : e.getMessage()); }
        }).start();
    }

    @PluginMethod
    public void download(PluginCall call) {
        final String url = call.getString("url"), name = call.getString("name");
        if (url == null || !url.startsWith("https://") || !safeName(name)) { call.reject("bad args"); return; }
        // Capacitor's getters are type-strict; normal JSON asset sizes arrive as Integer.
        final Integer intBytes = call.getInt("bytes");
        final Long expected = intBytes == null ? call.getLong("bytes") : Long.valueOf(intBytes.longValue());
        if (expected != null && (expected <= 0 || expected > MAX_BYTES)) { call.reject("bad size"); return; }
        new Thread(() -> {
            File tmp = null;
            try {
                File folder = dir(), out = new File(folder, name);
                tmp = File.createTempFile("adhan-", ".part", folder);
                final File part = tmp;
                long size = fetch(url, c -> {
                    long header = c.getContentLengthLong();
                    long total = expected != null ? expected : header;
                    if (total > MAX_BYTES || (header > 0 && expected != null && header != expected))
                        throw new java.io.EOFException("incomplete download");
                    long available = new StatFs(folder.getAbsolutePath()).getAvailableBytes() - SPACE_RESERVE;
                    if (available <= 0 || total > available) throw new IOException("no space");
                    long done = 0; int lastPct = -2;
                    try (BufferedInputStream in = new BufferedInputStream(c.getInputStream()); FileOutputStream fo = new FileOutputStream(part)) {
                        byte[] buf = new byte[64 * 1024];
                        in.mark(8);
                        for (int i = 0; i < 8; i++) {
                            int ch = in.read();
                            if (ch < 0) throw new java.io.EOFException("incomplete download");
                            if (i >= 4 && ch != "ftyp".charAt(i - 4)) throw new IOException("invalid video");
                        }
                        in.reset();
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            done += n;
                            if (done > available) throw new IOException("no space");
                            if (done > MAX_BYTES || (total > 0 && done > total)) throw new IOException("bad size");
                            fo.write(buf, 0, n);
                            int pct = total > 0 ? Math.min(99, (int) (done * 100 / total)) : -1;
                            if (pct != lastPct) { lastPct = pct; progress(name, pct); }
                        }
                    }
                    if (total > 0 && done != total) throw new java.io.EOFException("incomplete download");
                    return done;
                });
                // Same-directory rename on Android replaces atomically; never delete the old video first.
                if (!tmp.renameTo(out)) throw new IOException("rename failed");
                progress(name, 100);
                JSObject r = new JSObject(); r.put("path", out.getAbsolutePath()); r.put("size", size); call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "download failed" : e.getMessage());
            } finally { if (tmp != null) tmp.delete(); }
        }).start();
    }

    private void progress(String name, int pct) {
        JSObject p = new JSObject(); p.put("name", name); p.put("pct", pct); notifyListeners("progress", p);
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String name = call.getString("name");
        if (!safeName(name)) { call.reject("bad name"); return; }
        boolean ok = new File(dir(), name).delete();
        JSObject r = new JSObject(); r.put("removed", ok); call.resolve(r);
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSArray a = new JSArray(); long used = 0;
        File[] fs = dir().listFiles();
        if (fs != null) for (File f : fs) {
            if (!f.isFile() || !f.getName().endsWith(".mp4")) continue; // Read-only: downloads own their temporary files.
            JSObject o = new JSObject(); o.put("name", f.getName()); o.put("size", f.length()); o.put("path", f.getAbsolutePath()); a.put(o); used += f.length();
        }
        StatFs st = new StatFs(dir().getAbsolutePath());
        JSObject r = new JSObject(); r.put("files", a); r.put("used", used); r.put("free", st.getAvailableBytes()); r.put("total", st.getTotalBytes());
        call.resolve(r);
    }
}
