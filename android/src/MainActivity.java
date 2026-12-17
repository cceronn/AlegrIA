package co.noguia.alegria;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final Uri SITE = Uri.parse("https://alegria.cceronn.workers.dev");
    private static final String APK_PATH = "/downloads/alegria-android.apk";
    private static final int PICK_FILE = 1;
    private static final int SAVE_FILE = 2;
    private WebView web;
    private View offline;
    private boolean pageFailed;
    private ValueCallback<Uri[]> filePicker;
    private WebMessagePort downloadPort;
    private byte[] pendingDownload;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout layout = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.alegria_paper));
        layout.addView(web);
        offline = buildOfflineView();
        layout.addView(offline);
        setContentView(layout);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isSite(uri) && !APK_PATH.equals(uri.getEncodedPath())) return false;
                if (request.isForMainFrame() && "https".equals(uri.getScheme()) && request.hasGesture()) {
                    openBrowser(uri);
                }
                return true;
            }

            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                pageFailed = false;
                closeDownloadPort();
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (pageFailed || !isSite(Uri.parse(url))) return;
                offline.setVisibility(View.GONE);
                web.setVisibility(View.VISIBLE);
                closeDownloadPort();
                WebMessagePort[] ports = web.createWebMessageChannel();
                downloadPort = ports[0];
                downloadPort.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort port, WebMessage message) {
                        if (port == downloadPort) saveDownload(message.getData());
                    }
                });
                web.postWebMessage(new WebMessage("alegria-file-download", new WebMessagePort[]{ports[1]}), SITE);
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showUnavailable();
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse error) {
                if (request.isForMainFrame()) showUnavailable();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                                        FileChooserParams params) {
                if (filePicker != null) filePicker.onReceiveValue(null);
                filePicker = result;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*")
                    .addCategory(Intent.CATEGORY_OPENABLE);
                try {
                    startActivityForResult(intent, PICK_FILE);
                } catch (ActivityNotFoundException error) {
                    filePicker = null;
                    result.onReceiveValue(null);
                }
                return true;
            }
        });
        web.setDownloadListener((url, agent, disposition, type, length) -> {
            Uri uri = Uri.parse(url);
            if (isSite(uri) && APK_PATH.equals(uri.getEncodedPath())) openBrowser(uri);
        });
        web.loadUrl(SITE + "/");
    }

    private static boolean isSite(Uri uri) {
        return "https".equals(uri.getScheme()) && SITE.getHost().equalsIgnoreCase(uri.getHost()) &&
            (uri.getPort() == -1 || uri.getPort() == 443) && uri.getUserInfo() == null;
    }

    private void openBrowser(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, "Abre AlegrIA en un navegador para descargar el APK.", Toast.LENGTH_LONG).show();
        }
    }

    private View buildOfflineView() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        int padding = (int) (24 * getResources().getDisplayMetrics().density);
        panel.setPadding(padding, padding, padding, padding);
        panel.setBackgroundColor(getColor(R.color.alegria_paper));
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.alegria_icon);
        LinearLayout.LayoutParams iconSize = new LinearLayout.LayoutParams(padding * 4, padding * 4);
        iconSize.bottomMargin = padding;
        panel.addView(icon, iconSize);
        TextView message = new TextView(this);
        message.setText("AlegrIA no se pudo abrir. Revisa tu conexión e inténtalo de nuevo.");
        message.setTextSize(18);
        message.setGravity(Gravity.CENTER);
        message.setTextColor(getColor(R.color.alegria_ink));
        Button retry = new Button(this);
        retry.setText("Volver a intentar");
        retry.setTextColor(getColor(R.color.alegria_ink));
        retry.setBackgroundTintList(ColorStateList.valueOf(getColor(R.color.alegria_sky)));
        retry.setOnClickListener(button -> web.loadUrl(SITE + "/"));
        panel.addView(message);
        panel.addView(retry);
        panel.setVisibility(View.GONE);
        return panel;
    }

    private void showUnavailable() {
        pageFailed = true;
        web.setVisibility(View.INVISIBLE);
        offline.setVisibility(View.VISIBLE);
    }

    private void saveDownload(String data) {
        if (pendingDownload != null || data == null || data.length() > 7_000_000) return;
        try {
            JSONObject file = new JSONObject(data);
            String name = file.getString("name");
            if (name.isEmpty() || name.length() > 240 || name.contains("/") || name.contains("\\") ||
                name.chars().anyMatch(Character::isISOControl)) return;
            pendingDownload = Base64.decode(file.getString("base64"), Base64.DEFAULT);
            Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(file.getString("type"))
                .putExtra(Intent.EXTRA_TITLE, name).addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(save, SAVE_FILE);
        } catch (Exception error) {
            pendingDownload = null;
            showSaveError();
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == PICK_FILE && filePicker != null) {
            ValueCallback<Uri[]> callback = filePicker;
            filePicker = null;
            callback.onReceiveValue(uri != null && "content".equals(uri.getScheme()) ? new Uri[]{uri} : null);
        }
        if (request == SAVE_FILE) {
            byte[] bytes = pendingDownload;
            pendingDownload = null;
            if (uri == null || bytes == null) return;
            new Thread(() -> {
                try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                    if (output == null) throw new IOException();
                    output.write(bytes);
                } catch (IOException | SecurityException error) {
                    runOnUiThread(this::showSaveError);
                }
            }, "AlegrIA file save").start();
        }
    }

    private void showSaveError() {
        Toast.makeText(this, "No se pudo guardar el archivo.", Toast.LENGTH_SHORT).show();
    }

    private void closeDownloadPort() {
        if (downloadPort != null) {
            downloadPort.close();
            downloadPort = null;
        }
    }

    @Override public void onBackPressed() {
        if (web.getVisibility() == View.VISIBLE && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        closeDownloadPort();
        if (filePicker != null) filePicker.onReceiveValue(null);
        if (web.getParent() instanceof FrameLayout) ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
