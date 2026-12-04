package io.github.dzizozi.alkitab;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Log;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Prints the monthly sheet (HTML) through the Android print framework: any printer or "Save as PDF". */
@CapacitorPlugin(name = "SheetPrinter")
public class SheetPrinterPlugin extends Plugin {
    private static final String TAG = "SheetPrinter";
    private WebView printView;   // must stay referenced until the print job is created
    private boolean started;

    private void detach() {
        if (printView != null && printView.getParent() != null) ((android.view.ViewGroup) printView.getParent()).removeView(printView);
    }

    /** Polls document.fonts.status until "loaded" (max ~4 s), then runs go after a short settle. */
    private void waitFonts(WebView view, Handler main, Runnable go, int tries) {
        // a print WebView is never drawn, so the browser never fetches the sheet's fonts by itself: load every face
        // explicitly, otherwise Android prints with taller fallback fonts and the sheet spills onto a 2nd page
        if (tries == 0) view.evaluateJavascript("(function(){if(document.fonts)document.fonts.forEach(function(f){f.load().catch(function(){})})})()", null);
        view.evaluateJavascript("document.fonts?document.fonts.status:'loaded'", v -> {
            if ((v != null && v.contains("loaded")) || tries >= 40) { Log.d(TAG, "fonts " + v + " after " + tries); main.postDelayed(go, 300); }
            else main.postDelayed(() -> waitFonts(view, main, go, tries + 1), 200);
        });
    }

    @PluginMethod
    public void print(PluginCall call) {
        final String html = call.getString("html", "");
        final String name = call.getString("name", "Mawaqit");
        final Handler main = new Handler(Looper.getMainLooper());
        main.post(() -> {
            try {
                final Context ctx = getActivity();
                started = false;
                detach();
                printView = new WebView(ctx);
                // attach it (behind the app, transparent): a detached WebView runs no JS and never loads web fonts,
                // so Android printed the sheet with taller fallback fonts (2 pages)
                printView.setAlpha(0f); printView.setFocusable(false); printView.setClickable(false);
                ((android.view.ViewGroup) getActivity().getWindow().getDecorView()).addView(printView, 0,
                        new android.widget.FrameLayout.LayoutParams(android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT));
                printView.getSettings().setAllowFileAccess(true);
                printView.getSettings().setJavaScriptEnabled(true);   // only to wait for the fonts (the sheet has no scripts)
                printView.getSettings().setTextZoom(100); // A4 sheet has its own independent typography controls.
                final Runnable go = () -> {
                    if (started) return;
                    started = true;
                    Log.d(TAG, "creating print job");
                    PrintManager pm = (PrintManager) ctx.getSystemService(Context.PRINT_SERVICE);
                    final PrintDocumentAdapter inner = printView.createPrintDocumentAdapter(name);
                    PrintDocumentAdapter adapter = new PrintDocumentAdapter() {      // detach the helper view when done
                        @Override public void onStart() { inner.onStart(); }
                        @Override public void onLayout(PrintAttributes o, PrintAttributes n, android.os.CancellationSignal c, LayoutResultCallback cb, android.os.Bundle b) { inner.onLayout(o, n, c, cb, b); }
                        @Override public void onWrite(android.print.PageRange[] p, android.os.ParcelFileDescriptor d, android.os.CancellationSignal c, WriteResultCallback cb) { inner.onWrite(p, d, c, cb); }
                        @Override public void onFinish() { inner.onFinish(); main.post(SheetPrinterPlugin.this::detach); }
                    };
                    PrintAttributes attrs = new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                            .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                            .build();
                    pm.print(name, adapter, attrs);
                    call.resolve();
                };
                printView.setWebChromeClient(new android.webkit.WebChromeClient() {
                    @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage m) { Log.d(TAG, "js: " + m.message()); return true; }
                });
                printView.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        Log.d(TAG, "page finished");
                        waitFonts(view, main, go, 0);   // print only with the real fonts (fallback fonts are taller)
                    }
                });
                String page = html.replace("</style>",
                        "@media print{@page{size:A4;margin:0}html,body{width:794px}}</style>");
                printView.loadDataWithBaseURL("file:///android_asset/public/", page, "text/html", "utf-8", null);
                main.postDelayed(go, 9000);             // safety net
            } catch (Exception e) {
                Log.e(TAG, "print failed", e);
                call.reject(e.getMessage());
            }
        });
    }
}
