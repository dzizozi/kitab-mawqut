package io.github.dzizozi.alkitab;

import android.os.Build;
import android.view.Display;
import android.view.Window;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Mosque display mode: keep the TV screen on, and choose the output resolution (1080p / 4K). */
@CapacitorPlugin(name = "Screen")
public class ScreenPlugin extends Plugin {
    /** Real TV / TV box (leanback or television UI mode): the first-run chooser highlights «في المسجد». */
    @PluginMethod
    public void isTv(PluginCall call) {
        android.app.UiModeManager um = (android.app.UiModeManager) getContext().getSystemService(android.content.Context.UI_MODE_SERVICE);
        boolean tv = (um != null && um.getCurrentModeType() == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION)
                || getContext().getPackageManager().hasSystemFeature(android.content.pm.PackageManager.FEATURE_LEANBACK);
        JSObject r = new JSObject(); r.put("tv", tv); call.resolve(r);
    }

    /** Mosque mode is always landscape (like a TV); phone mode follows the device again. */
    @PluginMethod
    public void landscape(PluginCall call) {
        final boolean on = call.getBoolean("on", true);
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(on ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                                                     : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            // mosque display: full screen (status / navigation bars hidden, a swipe shows them briefly)
            Window w = getActivity().getWindow();
            androidx.core.view.WindowInsetsControllerCompat c = androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView());
            if (on) {
                c.setSystemBarsBehavior(androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars());
            } else c.show(androidx.core.view.WindowInsetsCompat.Type.systemBars());
            JSObject r = new JSObject(); r.put("on", on); call.resolve(r);
        });
    }

    @PluginMethod
    public void keepOn(PluginCall call) {
        final boolean on = call.getBoolean("on", true);
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            JSObject r = new JSObject(); r.put("on", on); call.resolve(r);
        });
    }

    private Display display() {
        if (Build.VERSION.SDK_INT >= 30) return getActivity().getDisplay();
        return getActivity().getWindowManager().getDefaultDisplay();
    }

    /** Display modes supported by the TV / TV box: [{id, w, h, fps}], plus the current mode id. */
    @PluginMethod
    public void modes(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            JSObject r = new JSObject();
            JSArray list = new JSArray();
            Display d = display();
            if (d != null && Build.VERSION.SDK_INT >= 23) {
                for (Display.Mode m : d.getSupportedModes()) {
                    JSObject o = new JSObject();
                    o.put("id", m.getModeId()); o.put("w", m.getPhysicalWidth()); o.put("h", m.getPhysicalHeight());
                    o.put("fps", Math.round(m.getRefreshRate()));
                    list.put(o);
                }
                r.put("current", d.getMode().getModeId());
            }
            r.put("modes", list);
            call.resolve(r);
        });
    }

    /** Ask the system to switch the output to this mode while the app is shown (Android TV honours it when the TV supports it). */
    @PluginMethod
    public void setMode(PluginCall call) {
        final int id = call.getInt("id", 0);
        getActivity().runOnUiThread(() -> {
            Window w = getActivity().getWindow();
            WindowManager.LayoutParams lp = w.getAttributes();
            if (Build.VERSION.SDK_INT >= 23) lp.preferredDisplayModeId = id;
            w.setAttributes(lp);
            JSObject r = new JSObject(); r.put("id", id); call.resolve(r);
        });
    }
}
