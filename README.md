# trainingapp-web

App Android do **TrainingApp** (Angular empacotado pelo Capacitor), um app de treino para registrar séries, repetições e cargas, com elementos de gamificação (pontos, conquistas, streaks).

Gerado com [Angular CLI](https://github.com/angular/angular-cli) 21.2.6.

## Prints

Tirados no viewport de um celular (412 × 891), com uma conta de demonstração.

| Hoje | Editor do plano | Treino em andamento |
| :---: | :---: | :---: |
| <img src="docs/prints/02-hoje.png" width="220" alt="Tela Hoje com o próximo treino da rotação"> | <img src="docs/prints/04-editor.png" width="220" alt="Editor do plano"> | <img src="docs/prints/06-treino.png" width="220" alt="Execução do treino com descanso"> |
| **Resultado** | **Histórico** | **Perfil** |
| <img src="docs/prints/08-resultado.png" width="220" alt="XP, nível e novos alvos do treino"> | <img src="docs/prints/09-historico.png" width="220" alt="Histórico de treinos"> | <img src="docs/prints/10-perfil.png" width="220" alt="Perfil com nível, sequência e peso"> |

## Stack

- Angular 21 (standalone, routing, SCSS) e Angular Material
- TypeScript
- Vitest (testes unitários)
- Só pt-BR, mobile-first (design Iron Pulse, do Stitch)

## Desenvolvimento

O app Android é a única forma de uso (épico #56): não há versão web publicada. O desenvolvimento é pelo emulador, com a API `dev` rodando no PC (veja "Android" abaixo: `npm run android:dev`).

Para validar só a interface no navegador:

```bash
npm install
ng serve
```

Acesse `http://localhost:4200/`, com a API (`trainingapp-api`) rodando em `http://localhost:8080` (o `ng serve` encaminha `/api` para ela, `proxy.conf.json`). No navegador o login é só por senha (o Google usa o Credential Manager do Android), cada recarga pede um login novo (o refresh fica só na memória) e o que depende de plugin nativo (notificações, vibração, compartilhar) não acontece.

## Login

As telas `/entrar`, `/cadastrar` e `/esqueci-senha` ficam em `src/app/auth`; as demais rotas exigem login (`autenticadoGuard`). Os links dos e-mails (confirmar cadastro e redefinir senha) abrem páginas estáticas servidas pelo Caddy da API (`trainingapp-api/publico`), não o app. O access token (15 min) fica só em memória e o interceptor o renova sozinho; a sessão longa é o refresh token, que a API devolve no corpo do login e o app guarda no Keystore do Android (`core/auth/cofre-refresh.ts`), então fechar o app não desloga. Com o refresh recusado na abertura, o login avisa "Sua sessão expirou". O botão do Google só aparece no app e com `trainingapp.auth.google-client-id` configurado na API: o login é pelo Credential Manager (`core/auth/google-nativo.ts`, `POST /api/auth/google/token`).

## Telas

Rotas em `src/app/app.routes.ts`, todas carregadas sob demanda. As quatro primeiras ficam dentro da casca com a navegação por abas (`layout/casca`).

| Rota | Pasta | O que mostra |
| --- | --- | --- |
| `/hoje` | `hoje` | Próximo dia da rotação do plano ativo: iniciar, retomar o treino em andamento ou escolher outro dia |
| `/planos` | `planos/lista` | Seus planos; ativar um |
| `/historico` | `historico` | Treinos concluídos e abandonados, por período, com volume e recordes |
| `/perfil` | `perfil` | Nome, nível, XP e conquistas; trocar senha, excluir conta e sair |
| `/planos/novo`, `/planos/:id` | `planos/plano-editor` | Editor do plano (dias, exercícios, séries, reps e carga), com o seletor de exercícios do catálogo e o cadastro de exercício próprio |
| `/treino` | `treino` | Execução da sessão: registra as cargas e reps reais (passo de 2,5 kg; cada série começa com as reps e a carga do último treino do exercício no mesmo plano, ou de qualquer plano se nunca foi feito nele), com drop-set (ligado no plano, até 3 drops em cada série, sugeridos com 80% da carga anterior em múltiplo de 5; o bloco tem um check só e conta como uma série) e, ao concluir, mostra o XP ganho e os recordes |

Estado e acesso à API ficam em `src/app/core` (stores com signals, interceptor de autenticação, modelos). Os modelos são escritos à mão em `core/api/modelos.ts`; ainda não há cliente gerado do OpenAPI.

O treino em andamento fica só em memória, com o indicador Salvo/Salvando/Falha: uma mudança que ainda não foi enviada se perde ao fechar a aba. Persistir localmente e enviar em fila fica para a fase de PWA/offline.

## Fontes e ícones

Inter, Outfit e Material Symbols ficam em `public/fonts` (subconjunto latin), para o app funcionar sem internet. O arquivo de ícones traz só os usados: ao usar um ícone novo, baixe de novo o CSS `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&icon_names=<lista em ordem alfabética, separada por vírgula>` (com um User-Agent de navegador moderno), pegue o `.woff2` indicado no `src` e substitua `public/fonts/material-symbols.woff2`. Lista atual (2026-12-03): accessibility_new, add, add_circle, alternate_email, arrow_back, arrow_forward, assignment, bolt, bug_report, calendar_today, calendar_view_week, cancel, chat, check, check_circle, chevron_left, chevron_right, close, cloud_done, cloud_off, dark_mode, database, delete, download, drag_indicator, edit, edit_note, emoji_events, error, event_busy, expand_less, expand_more, favorite, find_replace, fitness_center, flag, format_list_bulleted, format_list_numbered, hexagon, history, hourglass_empty, hourglass_top, info, insights, light_mode, lightbulb, local_fire_department, lock, lock_reset, mail, memory, military_tech, monitor_weight, more_vert, notifications, password, person, photo_camera, photo_library, play_arrow, playlist_play, power_settings_new, progress_activity, radio_button_unchecked, read_more, remove, reorder, scale, search, search_off, send, settings, share, skip_next, swap_horiz, swap_vert, sync, sync_alt, temple_buddhist, timer, trending_down, trending_up, tune, verified, visibility, visibility_off, warning, wifi_off (na URL, sem espaços).

Ícones no arquivo atual (88, regerado em 2026-12-03): `accessibility_new,add,add_circle,alternate_email,arrow_back,arrow_forward,assignment,bolt,bug_report,calendar_today,calendar_view_week,cancel,chat,check,check_circle,chevron_left,chevron_right,close,cloud_done,cloud_off,dark_mode,database,delete,download,drag_indicator,edit,edit_note,emoji_events,error,event_busy,expand_less,expand_more,favorite,find_replace,fitness_center,flag,format_list_bulleted,format_list_numbered,hexagon,history,hourglass_empty,hourglass_top,info,insights,light_mode,lightbulb,local_fire_department,lock,lock_reset,mail,memory,military_tech,monitor_weight,more_vert,notifications,password,person,photo_camera,photo_library,play_arrow,playlist_play,power_settings_new,progress_activity,radio_button_unchecked,read_more,remove,reorder,scale,search,search_off,send,settings,share,skip_next,swap_horiz,swap_vert,sync,sync_alt,temple_buddhist,timer,trending_down,trending_up,tune,verified,visibility,visibility_off,warning,wifi_off`.

## Testes

```bash
ng test
```

Para rodar uma vez e sair (como na CI): `npx ng test --watch=false`.

## Build

```bash
npm run build
```

Os artefatos de build vão para `dist/trainingapp-web/browser`, que o `cap sync` copia para o APK. O build de produção tem orçamento de tamanho: um estilo grande demais quebra o build (e a esteira do APK).

## Android (Capacitor)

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
- **Link de plano compartilhado:** o link (`https://<domínio>/compartilhado/<token>`) abre uma página do Caddy da API (`publico/compartilhado.html`) com o botão "Abrir no TrainingApp": um link `intent://` que abre o app instalado no esquema `io.github.samuelmsilva2v.trainingapp://compartilhado/<token>` (intent-filter no `AndroidManifest.xml`) ou, sem o app, a página de download do APK. O app recebe o link por `App.getLaunchUrl()` (fechado) e pelo evento `appUrlOpen` (aberto), espera a abertura terminar (`AuthStore.iniciado`) e vai para a prévia (`core/android/integracao-android.ts`, `rotaDoLink`); sem login, o guard leva ao login e volta. O plano compartilhado ainda não usa App Links.
- **Links dos e-mails (App Links, web#71):** `https://<domínio>/confirmar-email?token=` e `/redefinir-senha?token=` abrem direto no app (intent-filter com `autoVerify` no `AndroidManifest.xml`, rota por `rotaDoLink`) quando o Android confirma o `/.well-known/assetlinks.json` do domínio (`publico/assetlinks.json` da API, com o SHA-256 da chave de release: `94:A8:0E:F0:66:6D:F0:CE:DB:3C:48:60:97:08:1F:2C:5C:20:F1:32:78:B3:58:86:85:B0:BB:32:77:E4:28:D3`). O APK de debug não passa na verificação e abre a página do navegador, como antes. Para conferir no aparelho: `adb shell pm get-app-links io.github.samuelmsilva2v.trainingapp`. O domínio está fixo no manifest: trocar de domínio exige mudar ali também.
- **Voltar do sistema** (`core/android/integracao-android.ts`): fecha o menu, o tutorial, a folha do próprio template (`core/android/voltar.ts`, ex.: o resumo do treino) ou o diálogo aberto; nas abas Planos, Histórico e Perfil vai para Hoje; em Hoje e na tela de login fecha o app; nas outras telas volta uma.

### Versão do app (APK)

Uma tag `v*` dispara `.github/workflows/release.yml`: testes, front de produção (`production,android`), `cap sync`, APK assinado e um GitHub Release com o arquivo. A versão sai da tag (`v1.2.3` vira `versionName` 1.2.3 e `versionCode` 10203).

```bash
git tag v0.1.0 && git push --tags
```

No celular, baixe o `.apk` do Release e instale (permita "instalar apps desconhecidos" para o navegador). Uma versão nova instala por cima e mantém o login.

- **Chave de assinatura:** `%USERPROFILE%.trainingapp-release	rainingapp-release.jks` (senha e alias no `LEIA-ME.txt` ao lado), também nos secrets `TRAININGAPP_KEYSTORE_BASE64`, `TRAININGAPP_KEYSTORE_SENHA`, `TRAININGAPP_KEY_ALIAS` e `TRAININGAPP_KEY_SENHA`. **Guarde uma cópia fora do PC:** sem ela, uma atualização exige desinstalar o app (e perde os dados locais).
- **Login com Google no APK de release:** cada chave que assina o APK precisa de um client OAuth Android no Google Cloud (mesmo projeto e pacote). SHA-1 da chave de release: `E0:CC:14:60:F4:5E:15:C5:20:BF:2C:4A:EB:1C:89:AB:1C:FE:15:6F`.
- **Build local de release:** `npx ng build --configuration production,android && npx cap sync android` e `./gradlew assembleRelease` em `android/` com as variáveis `TRAININGAPP_KEYSTORE` (caminho do `.jks`), `TRAININGAPP_KEYSTORE_SENHA`, `TRAININGAPP_KEY_ALIAS` e `TRAININGAPP_KEY_SENHA`. Sem elas, o release sai sem assinatura.

## CI

`.github/workflows/ci.yml` roda os testes e o build a cada push na `master`. Este repositório não entra no deploy da API: o app chega às pessoas pelo APK (tag `v*`, acima).

## Projeto irmão

Back-end em Spring Boot: [trainingapp-api](https://github.com/samuelmsilva2v/trainingapp-api).
