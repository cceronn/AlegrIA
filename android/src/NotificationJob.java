package co.noguia.alegria;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public final class NotificationJob extends JobService {
    private static final int JOB = 71;
    private static final String CHANNEL = "initiative";
    private static final long INTERVAL = 15 * 60 * 1000L;
    private Thread worker;

    private static SharedPreferences settings(Context context) {
        return context.getSharedPreferences("initiative_notifications", Context.MODE_PRIVATE);
    }

    static boolean allowed(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Mensajes de AlegrIA",
            NotificationManager.IMPORTANCE_DEFAULT));
        return manager.areNotificationsEnabled() &&
            manager.getNotificationChannel(CHANNEL).getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static boolean enable(Context context, String token) {
        if (!allowed(context)) return false;
        settings(context).edit().putString("token", token).remove("cursor").apply();
        JobInfo work = new JobInfo.Builder(JOB, new ComponentName(context, NotificationJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).setPeriodic(INTERVAL).build();
        if (context.getSystemService(JobScheduler.class).schedule(work) == JobScheduler.RESULT_SUCCESS) return true;
        disable(context);
        return false;
    }

    static void disable(Context context) {
        settings(context).edit().clear().apply();
        context.getSystemService(JobScheduler.class).cancel(JOB);
        context.getSystemService(NotificationManager.class).cancelAll();
    }

    @Override public boolean onStartJob(JobParameters params) {
        if (!allowed(this)) return false;
        worker = new Thread(() -> {
            final Thread thread = Thread.currentThread();
            try {
                poll(thread);
            } catch (Exception error) {
                android.util.Log.d("AlegrIA", "No se pudieron consultar los avisos.", error);
            } finally {
                new android.os.Handler(getMainLooper()).post(() -> {
                    if (thread != worker) return;
                    worker = null;
                    jobFinished(params, false);
                });
            }
        }, "AlegrIA notifications");
        worker.start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) {
        if (worker != null) worker.interrupt();
        worker = null;
        return settings(this).contains("token");
    }

    private void poll(Thread thread) throws Exception {
        SharedPreferences prefs = settings(this);
        String token = prefs.getString("token", "");
        if (token.isEmpty()) return;
        HttpURLConnection connection = (HttpURLConnection) new URL(MainActivity.SITE + "/api/initiative-android").openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(10000);
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Origin", MainActivity.SITE.toString());
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setDoOutput(true);
            JSONObject request = new JSONObject().put("token", token).put("after", prefs.getLong("cursor", 0));
            try (OutputStream output = connection.getOutputStream()) {
                output.write(request.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = connection.getResponseCode();
            if (status == 401 && token.equals(prefs.getString("token", ""))) {
                disable(this);
                return;
            }
            if (status != 200) return;
            JSONObject data;
            try (InputStream input = connection.getInputStream();
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[2048];
                int read;
                while ((read = input.read(buffer)) != -1) {
                    if (output.size() + read > 8192) throw new IOException("Aviso demasiado largo");
                    output.write(buffer, 0, read);
                }
                data = new JSONObject(new String(output.toByteArray(), StandardCharsets.UTF_8));
            }
            long id = data.optLong("id", 0);
            if (id <= 0 || thread.isInterrupted() || !token.equals(prefs.getString("token", ""))) return;
            display(id, data.getString("text"));
            prefs.edit().putLong("cursor", id).apply();
        } finally {
            connection.disconnect();
        }
    }

    private void display(long id, String text) {
        Intent intent = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra("initiative_notification", id);
        int code = Long.hashCode(id);
        PendingIntent open = PendingIntent.getActivity(this, code, intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notification = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("AlegrIA").setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text))
            .setAutoCancel(true).setContentIntent(open).build();
        getSystemService(NotificationManager.class).notify(code, notification);
    }
}
