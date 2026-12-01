package io.github.samuelmsilva2v.trainingapp;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin do próprio app (não vem de pacote npm): registrado antes de a ponte subir.
        registerPlugin(TreinoEmAndamentoPlugin.class);
        registerPlugin(AtualizacaoAppPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
