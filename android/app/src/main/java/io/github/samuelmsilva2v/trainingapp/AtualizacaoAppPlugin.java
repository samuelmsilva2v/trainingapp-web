package io.github.samuelmsilva2v.trainingapp;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Atualização sem passar pelo navegador: baixa o APK do GitHub Release para o cache do app e abre o instalador do
 * Android. A confirmação "Instalar" é do sistema e não dá para pular fora da Play Store. Na primeira vez, o Android
 * exige liberar "Instalar apps desconhecidos" para o TrainingApp: o plugin abre essa tela e segue se a pessoa liberar.
 */
@CapacitorPlugin(name = "AtualizacaoApp")
public class AtualizacaoAppPlugin extends Plugin {

    private static final String ARQUIVO = "atualizacao.apk";

    /** url do APK. Resolve quando o instalador abre; rejeita com SEM_PERMISSAO ou FALHA_DOWNLOAD. */
    @PluginMethod
    public void instalar(PluginCall call) {
        if (call.getString("url") == null) {
            call.reject("Falta a url do APK");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent pedir = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            startActivityForResult(call, pedir, "voltouDaPermissao");
            return;
        }
        baixarEInstalar(call);
    }

    @ActivityCallback
    private void voltouDaPermissao(PluginCall call, ActivityResult resultado) {
        if (call == null) return;
        if (getContext().getPackageManager().canRequestPackageInstalls()) baixarEInstalar(call);
        else call.reject("Instalar apps desconhecidos não foi permitido", "SEM_PERMISSAO");
    }

    private void baixarEInstalar(PluginCall call) {
        File apk = new File(getContext().getCacheDir(), ARQUIVO);
        new Thread(() -> {
            try {
                // O link do GitHub redireciona (https -> https) para o armazenamento dele; o HttpURLConnection segue.
                HttpURLConnection conexao = (HttpURLConnection) new URL(call.getString("url")).openConnection();
                conexao.setConnectTimeout(15000);
                conexao.setReadTimeout(30000);
                if (conexao.getResponseCode() != HttpURLConnection.HTTP_OK) throw new Exception("HTTP " + conexao.getResponseCode());
                try (InputStream entrada = conexao.getInputStream(); OutputStream saida = new FileOutputStream(apk)) {
                    byte[] buffer = new byte[64 * 1024];
                    for (int lidos; (lidos = entrada.read(buffer)) != -1; ) saida.write(buffer, 0, lidos);
                } finally {
                    conexao.disconnect();
                }
            } catch (Exception e) {
                apk.delete();
                call.reject("Não foi possível baixar a atualização", "FALHA_DOWNLOAD", e);
                return;
            }
            // cache-path "." do file_paths.xml cobre o cacheDir.
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent instalar = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(instalar);
            call.resolve();
        }).start();
    }
}
