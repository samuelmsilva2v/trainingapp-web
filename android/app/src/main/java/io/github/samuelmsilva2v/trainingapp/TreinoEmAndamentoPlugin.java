package io.github.samuelmsilva2v.trainingapp;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Notificação fixa enquanto o treino está em andamento: o nome do dia, o exercício atual e o cronômetro do próprio
 * Android (anda sozinho, sem nada rodando em segundo plano). No descanso, conta para trás e volta ao tempo total no fim.
 * O plugin de notificações do Capacitor não tem cronômetro, daí este. Tocar nela abre a tela do treino.
 */
@CapacitorPlugin(name = "TreinoEmAndamento")
public class TreinoEmAndamentoPlugin extends Plugin {

    private static final String CANAL = "treino";
    /** 1 é o aviso do descanso; 200+ os lembretes. */
    private static final int ID = 2;
    private static final String EXTRA_TOQUE = "trainingapp.treino";
    private static final String ACAO_DISPENSOU = "io.github.samuelmsilva2v.trainingapp.TREINO_DISPENSADO";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private String titulo;
    private String texto;
    private long inicio;
    /** O que está publicado agora; null = nada (oculta). */
    private String cabecalhoAtual;
    private long quandoAtual;
    private boolean regressivoAtual;

    /** Android 14+ deixa dispensar até notificação fixa: enquanto o treino segue, ela volta na hora. */
    private final BroadcastReceiver dispensou = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (cabecalhoAtual != null) publicar(cabecalhoAtual, quandoAtual, regressivoAtual);
        }
    };

    @Override
    public void load() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel canal = new NotificationChannel(CANAL, "Treino em andamento", NotificationManager.IMPORTANCE_LOW);
            canal.setShowBadge(false);
            canal.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            getContext().getSystemService(NotificationManager.class).createNotificationChannel(canal);
        }
        ContextCompat.registerReceiver(getContext(), dispensou, new IntentFilter(ACAO_DISPENSOU), ContextCompat.RECEIVER_NOT_EXPORTED);
        // App aberto do zero pelo toque: a tela ainda não ouve, o evento espera por ela.
        avisarToque(getActivity().getIntent());
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(dispensou);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        avisarToque(intent);
    }

    private void avisarToque(Intent intent) {
        if (intent == null || !intent.getBooleanExtra(EXTRA_TOQUE, false)) return;
        intent.removeExtra(EXTRA_TOQUE); // não repete ao recriar a activity
        notifyListeners("toque", new JSObject(), true);
    }

    /** titulo, texto, inicio (epoch ms) e, no descanso, fimDescanso (epoch ms) e tituloDescanso. */
    @PluginMethod
    public void mostrar(PluginCall call) {
        titulo = call.getString("titulo", "Treino");
        texto = call.getString("texto", "");
        inicio = call.getLong("inicio", System.currentTimeMillis());
        Long fim = call.getLong("fimDescanso");
        handler.removeCallbacksAndMessages(null);
        if (fim != null && fim > System.currentTimeMillis()) {
            publicar(call.getString("tituloDescanso", "Descanso"), fim, true);
            // O JS dorme com o app em segundo plano: o próprio plugin volta ao tempo total quando o descanso acaba.
            handler.postDelayed(() -> publicar(titulo, inicio, false), fim - System.currentTimeMillis());
        } else {
            publicar(titulo, inicio, false);
        }
        call.resolve();
    }

    @PluginMethod
    public void ocultar(PluginCall call) {
        handler.removeCallbacksAndMessages(null);
        cabecalhoAtual = null;
        NotificationManagerCompat.from(getContext()).cancel(ID);
        call.resolve();
    }

    /** O cronômetro fica colado ao título ("Treino em andamento • 08:33"); a linha de baixo é sempre o texto. */
    private void publicar(String cabecalho, long quando, boolean regressivo) {
        cabecalhoAtual = cabecalho;
        quandoAtual = quando;
        regressivoAtual = regressivo;
        NotificationManagerCompat gerente = NotificationManagerCompat.from(getContext());
        if (!gerente.areNotificationsEnabled()) return; // sem permissão: o cronômetro da tela segue valendo
        Intent abrir = getContext().getPackageManager().getLaunchIntentForPackage(getContext().getPackageName());
        abrir.putExtra(EXTRA_TOQUE, true);
        abrir.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent toque = PendingIntent.getActivity(
            getContext(), ID, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder n = new NotificationCompat.Builder(getContext(), CANAL)
            .setSmallIcon(R.drawable.ic_stat_treino)
            .setContentTitle(cabecalho)
            .setContentText(texto)
            .setContentIntent(toque)
            .setDeleteIntent(PendingIntent.getBroadcast(getContext(), ID,
                new Intent(ACAO_DISPENSOU).setPackage(getContext().getPackageName()), PendingIntent.FLAG_IMMUTABLE))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setShowWhen(true)
            .setWhen(quando)
            .setUsesChronometer(true)
            .setChronometerCountDown(regressivo);
        try {
            gerente.notify(ID, n.build());
        } catch (SecurityException e) {
            // Permissão retirada entre a checagem e o notify.
        }
    }
}
