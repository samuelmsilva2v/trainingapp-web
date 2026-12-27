# Android

O app é este front empacotado no APK pelo Capacitor 8 (pasta `android/`, `capacitor.config.ts`). Precisa de:

- **Node 22+** (o Capacitor 8 não roda no 20). Com o nvm-windows: `nvm use 22.23.3`.
- **Android Studio 2025.2.1+** com o Android SDK e um emulador (AVD) criado no Device Manager.

```bash
npm run android:dev   # emulador, contra a API local (perfil dev rodando no PC)
npm run android       # API de produção (https://apptraining.duckdns.org/api)
```

Os dois scripts (`scripts/android.mjs`) geram o front, rodam `cap sync` e `cap run android`, que pergunta em qual aparelho ou emulador instalar.

- **`android:dev`:** usa `environment.android-dev.ts` (`http://10.0.2.2:8080/api`; no emulador, `10.0.2.2` é o `127.0.0.1` do PC) e libera HTTP sem TLS e conteúdo misto, porque a página do app é `https://localhost`. Essa liberação só existe no dev.
- **`android`:** usa `environment.android.ts`. A API aceita a origem `https://localhost` no CORS.

- **Ícone e splash:** gerados de `assets/logo.svg` (o raio do logo) com `npx @capacitor/assets generate --android --iconBackgroundColor '#121416' --iconBackgroundColorDark '#121416' --splashBackgroundColor '#121416' --splashBackgroundColorDark '#121416'`. O fundo do splash do sistema (Android 12+) é o `windowSplashScreenBackground` em `android/app/src/main/res/values/styles.xml`.
- **Barras do sistema e áreas seguras:** o `SystemBars` do Capacitor deixa os ícones claros e injeta as variáveis `--safe-area-inset-*` (o `env()` falha em WebViews antigos); os estilos usam `var(--safe-area-inset-top, env(safe-area-inset-top, 0px))`.
- **Avisos na hora certa** (`core/android/alarme-exato.ts`): o aviso do fim do descanso e o lembrete de treino usam alarme exato quando "Alarmes e lembretes" está permitido (sem ele, o Android adia um aviso inexato em até 75% do tempo que falta). No primeiro descanso o app explica e abre essa configuração, uma vez só; recusada, segue inexato. A permissão é conferida ao abrir e ao voltar para o app. Na Play Store, `SCHEDULE_EXACT_ALARM` exige declarar o uso (cronômetro de descanso).
- **Treino offline** (`core/dominio/treino-store.ts`): cada mudança do treino em andamento fica no `localStorage` (`trainingapp.treino.v2`). Sem rede, o status vira "Offline: salvo no aparelho" e o último estado vai para a API quando a conexão volta (`@capacitor/network`; o evento `online` do navegador não dispara no WebView) ou quando o app abre. Concluir sem rede guarda o treino encerrado e o envia depois. Um 409 da API (outro aparelho escreveu depois) adota a versão dela. No app, abrir sem rede mantém o login se há refresh guardado, e a tela Hoje oferece o treino salvo no aparelho. Sair da conta apaga o treino guardado.
- **Link de plano compartilhado:** o link (`https://<domínio>/compartilhado/<token>`) abre uma página do Caddy da API (`public/compartilhado.html`) com o botão "Abrir no TrainingApp": um link `intent://` que abre o app instalado no esquema `io.github.samuelmsilva2v.trainingapp://compartilhado/<token>` (intent-filter no `AndroidManifest.xml`) ou, sem o app, a página de download do APK. O app recebe o link por `App.getLaunchUrl()` (fechado) e pelo evento `appUrlOpen` (aberto), espera a abertura terminar (`AuthStore.iniciado`) e vai para a prévia (`core/android/integracao-android.ts`, `rotaDoLink`); sem login, o guard leva ao login e volta. O plano compartilhado ainda não usa App Links.
- **Links dos e-mails (App Links):** `https://<domínio>/confirmar-email?token=` e `/redefinir-senha?token=` abrem direto no app (intent-filter com `autoVerify` no `AndroidManifest.xml`, rota por `rotaDoLink`) quando o Android confirma o `/.well-known/assetlinks.json` do domínio (`public/assetlinks.json` da API, com o SHA-256 da chave de release: `94:A8:0E:F0:66:6D:F0:CE:DB:3C:48:60:97:08:1F:2C:5C:20:F1:32:78:B3:58:86:85:B0:BB:32:77:E4:28:D3`). O APK de debug não passa na verificação e abre a página do navegador, como antes. Para conferir no aparelho: `adb shell pm get-app-links io.github.samuelmsilva2v.trainingapp`. O domínio está fixo no manifest: trocar de domínio exige mudar ali também.
- **Voltar do sistema** (`core/android/integracao-android.ts`): fecha o menu, o tutorial, a folha do próprio template (`core/android/voltar.ts`, ex.: o resumo do treino) ou o diálogo aberto; nas abas Planos, Histórico e Perfil vai para Hoje; em Hoje e na tela de login fecha o app; em Conta, Configurações e relatos sobe um nível (`ACIMA`), como a seta do topo; nas outras telas volta uma.

## Versão do app (APK)

Uma tag `v*` dispara `.github/workflows/release.yml`: testes, front de produção (`production,android`), `cap sync`, APK assinado e um GitHub Release com o arquivo. A versão sai da tag (`v1.2.3` vira `versionName` 1.2.3 e `versionCode` 10203).

```bash
git tag -a vX.Y.Z -m "- Primeira novidade" -m "- Segunda novidade"
git push origin vX.Y.Z
```

A mensagem da tag é a **nota da versão**, obrigatória: vira o texto do Release e o app a mostra em "O que há de novo", na tela que pede a atualização e, uma vez, depois de atualizar. Tag sem mensagem (`git tag vX.Y.Z`) faz a esteira falhar antes de gerar o APK. Para corrigir o texto, edite o Release no GitHub.

### Padrão das versões

Cada versão trava o app até a pessoa atualizar, então o ritmo pesa tanto quanto o número.

**Número** (`vMAIOR.MENOR.CORREÇÃO`; com mais de um tipo de mudança, vale o maior):

| Sobe | Quando |
|---|---|
| Correção (1.0.1) | Conserto, ajuste visual ou de texto |
| Menor (1.1.0) | A pessoa passa a poder fazer algo novo, ou algo muda de comportamento |
| Maior (2.0.0) | O app muda de cara ou exige recomeçar |

Sem sufixo (`-beta`): a esteira publicaria como versão normal, para todo mundo.

**Quando lançar:**

- Só com mudança que a pessoa percebe. Refatoração, testes e documentos esperam a próxima.
- Mudanças juntas, no máximo uma versão por dia. A exceção é erro grave: login, perda de treino ou app que não abre.
- Se depende da API, publique a API antes.

**Nota:**

- De 1 a 5 linhas, uma frase curta por linha, sem ponto final, na linguagem de quem usa.
- Novidades primeiro, correções depois.
- Diga o efeito, não a causa: "A lista não rola mais para uma tela vazia", e não "Corrigido o CSS da lista".

**Regras fixas:**

- Tag só na `master`, já enviada e com o CI passando.
- Tag publicada não se apaga nem se move: erro vira a próxima correção.
- Só o app tem tag. A API é publicada a cada push na `master`.

### Atualização, instalação e assinatura

**Atualização obrigatória** (`core/android/integracao-android.ts`, `verificarAtualizacao`): ao abrir, o app consulta o último Release; se for mais novo que o instalado, uma tela cheia bloqueia o uso até atualizar, inclusive com treino em andamento (que fica salvo no aparelho). Sem internet ou sem resposta do GitHub, o app abre normalmente. Build de dev (`0.0.0-dev`) não consulta: para testar, gere o APK com `-PversionName` menor que o último Release (bloqueio) ou igual a ele (nota).

No celular, baixe o `.apk` do Release e instale (permita "instalar apps desconhecidos" para o navegador). Uma versão nova instala por cima e mantém o login.

- **Chave de assinatura:** `%USERPROFILE%\.trainingapp-release\trainingapp-release.jks` (senha e alias no `LEIA-ME.txt` ao lado), também nos secrets `TRAININGAPP_KEYSTORE_BASE64`, `TRAININGAPP_KEYSTORE_SENHA`, `TRAININGAPP_KEY_ALIAS` e `TRAININGAPP_KEY_SENHA`. **Guarde uma cópia fora do PC:** sem ela, uma atualização exige desinstalar o app (e perde os dados locais).
- **Login com Google no APK de release:** cada chave que assina o APK precisa de um client OAuth Android no Google Cloud (mesmo projeto e pacote). SHA-1 da chave de release: `E0:CC:14:60:F4:5E:15:C5:20:BF:2C:4A:EB:1C:89:AB:1C:FE:15:6F`.
- **Build local de release:** `npx ng build --configuration production,android && npx cap sync android` e `./gradlew assembleRelease` em `android/` com as variáveis `TRAININGAPP_KEYSTORE` (caminho do `.jks`), `TRAININGAPP_KEYSTORE_SENHA`, `TRAININGAPP_KEY_ALIAS` e `TRAININGAPP_KEY_SENHA`. Sem elas, o release sai sem assinatura.

## Login

As telas `/entrar`, `/cadastrar` e `/esqueci-senha` ficam em `src/app/auth`; as demais rotas exigem login (`autenticadoGuard`). Os links dos e-mails (confirmar cadastro e redefinir senha) abrem direto no app (App Links, acima) ou, sem ele, páginas estáticas do Caddy da API (`trainingapp-api/public`). O access token (15 min) fica só em memória e o interceptor o renova sozinho; a sessão longa é o refresh token, que a API devolve no corpo do login e o app guarda no Keystore do Android (`core/auth/cofre-refresh.ts`), então fechar o app não desloga. Com o refresh recusado na abertura, o login avisa "Sua sessão expirou". O botão do Google só aparece no app e com `trainingapp.auth.google-client-id` configurado na API: o login é pelo Credential Manager (`core/auth/google-nativo.ts`, `POST /api/auth/google/token`).

## Fontes e ícones

Inter, Outfit e Material Symbols ficam em `public/fonts` (subconjunto latin), para o app funcionar sem internet. O arquivo de ícones traz só os usados: ao usar um ícone novo, baixe de novo o CSS `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&icon_names=<lista em ordem alfabética, separada por vírgula>` (com um User-Agent de navegador moderno), pegue o `.woff2` indicado no `src` e substitua `public/fonts/material-symbols.woff2`.

Ícones no arquivo atual: `accessibility_new,add,add_circle,alternate_email,arrow_back,arrow_forward,assignment,bolt,bug_report,calendar_today,calendar_view_week,cancel,chat,check,check_circle,chevron_left,chevron_right,close,cloud_done,cloud_off,dark_mode,database,delete,download,drag_indicator,edit,edit_note,emoji_events,error,event_busy,expand_less,expand_more,favorite,find_replace,fitness_center,flag,format_list_bulleted,format_list_numbered,hexagon,history,hourglass_empty,hourglass_top,info,insights,light_mode,lightbulb,local_fire_department,lock,lock_reset,mail,memory,military_tech,monitor_weight,more_vert,notifications,password,person,photo_camera,photo_library,play_arrow,playlist_play,power_settings_new,progress_activity,radio_button_unchecked,read_more,remove,reorder,scale,search,search_off,send,settings,share,skip_next,swap_horiz,swap_vert,sync,sync_alt,temple_buddhist,timer,trending_down,trending_up,tune,verified,visibility,visibility_off,warning,wifi_off`.
