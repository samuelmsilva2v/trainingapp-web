# TrainingApp — app Android de treino
[🇺🇸 Read in English](#trainingapp--android-workout-app)

App Android para montar planos de treino, registrar séries, repetições e cargas e acompanhar a evolução, com XP, níveis, sequência, conquistas e desafios semanais. Feito em Angular e empacotado com Capacitor; a API fica em [trainingapp-api](https://github.com/samuelmsilva2v/trainingapp-api).

**[Baixar o APK](https://github.com/samuelmsilva2v/trainingapp-web/releases/latest)** (na instalação, o Android pede para permitir apps desconhecidos)

| Hoje | Editor do plano | Treino em andamento |
| :---: | :---: | :---: |
| <img src="docs/prints/02-hoje.png" width="220" alt="Tela Hoje com o próximo treino da rotação"> | <img src="docs/prints/04-editor.png" width="220" alt="Editor do plano"> | <img src="docs/prints/06-treino.png" width="220" alt="Execução do treino com descanso"> |
| **Resultado** | **Histórico** | **Perfil** |
| <img src="docs/prints/08-resultado.png" width="220" alt="XP, nível e novos alvos do treino"> | <img src="docs/prints/09-historico.png" width="220" alt="Histórico de treinos"> | <img src="docs/prints/10-perfil.png" width="220" alt="Perfil com nível, sequência e peso"> |

## O que o app faz

- Planos com rotação de dias (A/B/C), drop-set e compartilhamento por link
- Treino com cronômetro de descanso, cargas do último treino já preenchidas e aumento automático da carga alvo
- Funciona sem internet durante o treino e sincroniza depois
- Histórico, volume e frequência por grupo muscular
- Lembretes e notificação do treino em andamento
- Login com e-mail e senha ou Google, temas escuro e claro

## Stack

Angular 21 (standalone, signals, SCSS), Angular Material, TypeScript, Capacitor 8, Vitest e GitHub Actions.

## Rodando localmente

Precisa de Node 22+, Android Studio com um emulador e a [API](https://github.com/samuelmsilva2v/trainingapp-api) rodando no PC.

```bash
npm install
npm run android:dev   # emulador, com a API local
npm run android       # com a API de produção
```

Para ver só a interface no navegador, use `npm start` e abra http://localhost:4200. Ali o login é só por senha e os recursos nativos (notificações, vibração) não funcionam.

## Testes

```bash
npx ng test --watch=false
```

## Estrutura

Cada tela tem a própria pasta em `src/app` (`hoje`, `planos`, `treino`, `historico`, `perfil`...). O que várias telas usam fica em `compartilhado` (visual) e `core` (API, login, Android e regras). O projeto nativo está em `android`.

## Nova versão

```bash
git tag -a vX.Y.Z -m "- Primeira novidade" -m "- Segunda novidade"
git push origin vX.Y.Z
```

A esteira testa, assina o APK e publica o release. A mensagem da tag é obrigatória: é a nota que o app mostra depois de atualizar. Quem já tem o app precisa atualizar para continuar usando.

## Mais detalhes

- [Guia de uso do app](docs/guia-de-uso.md)
- [Android: permissões, offline, links, assinatura do APK, login e ícones](docs/android.md)

## Licença

[MIT](LICENSE)

---

# TrainingApp — Android workout app
[🇧🇷 Leia em Português](#trainingapp--app-android-de-treino)

Android app to build workout plans, log sets, reps and weights, and track progress, with XP, levels, streaks, achievements and weekly challenges. Built with Angular and packaged with Capacitor; the API lives in [trainingapp-api](https://github.com/samuelmsilva2v/trainingapp-api). The interface is in Brazilian Portuguese only.

**[Download the APK](https://github.com/samuelmsilva2v/trainingapp-web/releases/latest)** (Android will ask you to allow unknown apps)

| Today | Plan editor | Workout in progress |
| :---: | :---: | :---: |
| <img src="docs/prints/02-hoje.png" width="220" alt="Today screen with the next workout in the rotation"> | <img src="docs/prints/04-editor.png" width="220" alt="Plan editor"> | <img src="docs/prints/06-treino.png" width="220" alt="Workout in progress with rest timer"> |
| **Result** | **History** | **Profile** |
| <img src="docs/prints/08-resultado.png" width="220" alt="XP, level and new targets after a workout"> | <img src="docs/prints/09-historico.png" width="220" alt="Workout history"> | <img src="docs/prints/10-perfil.png" width="220" alt="Profile with level, streak and weight"> |

## What it does

- Plans with rotating days (A/B/C), drop sets and sharing by link
- Workouts with a rest timer, weights prefilled from the last session and automatic target weight increases
- Works offline during a workout and syncs later
- History, volume and frequency per muscle group
- Reminders and an ongoing workout notification
- Sign-in with email and password or Google, dark and light themes

## Stack

Angular 21 (standalone, signals, SCSS), Angular Material, TypeScript, Capacitor 8, Vitest and GitHub Actions.

## Running locally

You need Node 22+, Android Studio with an emulator and the [API](https://github.com/samuelmsilva2v/trainingapp-api) running on your machine.

```bash
npm install
npm run android:dev   # emulator, against the local API
npm run android       # against the production API
```

To check only the interface in a browser, use `npm start` and open http://localhost:4200. There, sign-in is password only and native features (notifications, vibration) do not work.

## Tests

```bash
npx ng test --watch=false
```

## Structure

Each screen has its own folder in `src/app` (`hoje`, `planos`, `treino`, `historico`, `perfil`...). Code used by several screens lives in `compartilhado` (visual) and `core` (API, auth, Android and rules). The native project is in `android`.

## New version

```bash
git tag -a vX.Y.Z -m "- First change" -m "- Second change"
git push origin vX.Y.Z
```

The pipeline runs the tests, signs the APK and publishes the release. The tag message is required: it is the release note the app shows after updating (write it in Portuguese). People who already have the app must update to keep using it.

## More details (in Portuguese)

- [App user guide](docs/guia-de-uso.md)
- [Android: permissions, offline, links, APK signing, login and icons](docs/android.md)

## License

[MIT](LICENSE)
