import { Injectable, Injector, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom, take } from 'rxjs';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { alarmeExato, conferirAlarmeExato } from './alarme-exato';
import { Release, buscarRelease, versaoMaior } from './atualizacao';
import { NO_APP } from '../auth/cofre-refresh';
import { guardar, lerArmazenado } from '../armazenamento';
import { CANAL_LEMBRETE, reagendarLembretes } from './lembrete';
import { ligarNotificacaoTreino } from './notificacao-treino';
import { fecharAbertoAoVoltar } from './voltar';
import { AuthStore } from '../auth/auth-store';

/** Onde o voltar do sistema fecha o app: a tela inicial de quem está logado e a de quem não está. */
const SAIDAS = ['/hoje', '/entrar'];
/** As outras abas da barra de baixo: o voltar leva à tela Hoje, como nos apps Android. */
const ABAS = ['/planos', '/historico', '/perfil'];
/** Telas abertas a partir de outra: o voltar sobe um nível, como a seta do topo. */
const ACIMA: Record<string, string> = { '/configuracoes': '/perfil', '/configuracoes/conta': '/configuracoes', '/feedback': '/configuracoes' };

/** Última versão cuja nota já foi lida (ou a da instalação, que não tem novidade a contar). */
const CHAVE_NOVIDADES = 'trainingapp.novidadesVistas';

/** Integração com o Android que não é de uma tela só. Liga apenas no app (Capacitor). */
@Injectable({ providedIn: 'root' })
export class IntegracaoAndroid {
  private readonly router = inject(Router);
  private readonly dialogo = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly injector = inject(Injector);
  private readonly auth = inject(AuthStore);

  /** Versão mais nova que a instalada: com ela, o App troca o app inteiro pela tela de atualização. */
  readonly atualizacao = signal<Release | null>(null);
  /** A versão instalada, enquanto a nota dela não foi lida. */
  readonly novidades = signal<Release | null>(null);

  iniciar(): void {
    void App.addListener('backButton', ({ canGoBack }) => this.voltar(canGoBack));
    // Canal com prioridade alta: som, vibração e o aviso aparece por cima de outro app.
    void LocalNotifications.createChannel({ id: CANAL_DESCANSO, name: 'Fim do descanso', importance: 5, vibration: true, visibility: 1 })
      .catch(() => undefined);
    void LocalNotifications.createChannel({ id: CANAL_LEMBRETE, name: 'Lembrete de treino', importance: 4, visibility: 1 })
      .catch(() => undefined);
    // Os avisos são de 14 dias: abrir o app renova a janela. Antes, confere se o alarme exato está permitido.
    void conferirAlarmeExato().then(() => reagendarLembretes());
    // A pessoa pode ter mudado "Alarmes e lembretes" nas configurações enquanto o app estava em segundo plano.
    void App.addListener('resume', () => {
      const antes = alarmeExato();
      void conferirAlarmeExato().then(agora => {
        if (agora !== antes) void reagendarLembretes();
      });
    });
    ligarNotificacaoTreino(this.injector);
    // Link de plano compartilhado: com o app aberto chega pelo evento; aberto pelo link, pelo getLaunchUrl (e o evento
    // também, guardado pelo Capacitor). Antes do fim da abertura ele espera: navegar com o login ainda sendo restaurado
    // cairia no guard (login) e a navegação inicial levaria à Hoje por cima.
    void App.addListener('appUrlOpen', ({ url }) => this.abrirLink(url));
    void App.getLaunchUrl().then(inicial => inicial && this.abrirLink(inicial.url));
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd && this.auth.iniciado()), take(1))
      .subscribe(() => {
        this.aberto = true;
        if (this.linkPendente) this.abrirLink(this.linkPendente);
      });
    void this.verificarAtualizacao();
  }

  /**
   * APK mais novo no GitHub Release bloqueia o app até atualizar; já na última, mostra a nota dela uma vez. Roda uma vez
   * por abertura e, sem rede, deixa usar o app; no botão das Configurações (`manual`) avisa quando já está na última ou sem rede.
   */
  async verificarAtualizacao(manual = false): Promise<void> {
    const instalada = await this.versaoInstalada();
    // Antes da busca: a instalação nova precisa ficar registrada mesmo sem rede.
    const vista = this.novidadesVistas(instalada);
    let release;
    try {
      release = await buscarRelease(instalada);
    } catch {
      if (manual) this.aviso.open('Não foi possível buscar atualizações. Confira a internet.', 'OK', { duration: 5000 });
      return;
    }
    if (release && versaoMaior(release.versao, instalada)) {
      this.atualizacao.set(release);
      this.dialogo.closeAll();
      return;
    }
    if (manual) this.aviso.open('Você já está na versão mais recente.', 'OK', { duration: 4000 });
    else if (release?.versao === instalada && release.nota.length && !(await vista)) this.novidades.set(release);
  }

  /** À parte para os testes trocarem, como o fecharApp. */
  async versaoInstalada(): Promise<string> {
    return (await App.getInfo()).version;
  }

  marcarNovidadesVistas(versao: string): void {
    guardar(CHAVE_NOVIDADES, versao);
    this.novidades.set(null);
  }

  /** Sem registro e sem login é instalação nova: registra a versão e não mostra nada. Logado, veio de uma versão antiga. */
  private async novidadesVistas(instalada: string): Promise<boolean> {
    await firstValueFrom(toObservable(this.auth.iniciado, { injector: this.injector }).pipe(filter(Boolean)));
    const vista = lerArmazenado(CHAVE_NOVIDADES);
    if (vista === null && !this.auth.logado()) {
      guardar(CHAVE_NOVIDADES, instalada);
      return true;
    }
    return vista === instalada;
  }

  private aberto = false;
  private linkPendente: string | null = null;

  /** Vai para a tela do link (prévia do plano ou link do e-mail); o guard leva ao login antes, se preciso, e volta. */
  abrirLink(url: string): void {
    const rota = rotaLink(url);
    if (!rota) return;
    if (!this.aberto) {
      this.linkPendente = url; // getLaunchUrl e appUrlOpen trazem o mesmo link: guardar um basta
      return;
    }
    this.linkPendente = null;
    void this.router.navigateByUrl(rota);
  }

  /** À parte para os testes espiarem: mock de módulo do Capacitor falhava às vezes no CI (ordem dos arquivos). */
  fecharApp(): void {
    void App.exitApp();
  }

  /** Fecha o diálogo aberto; senão volta uma tela; só nas telas iniciais fecha o app. */
  voltar(podeVoltar: boolean): void {
    if (this.atualizacao()) {
      this.fecharApp();
      return;
    }
    // Menu do Material (ex.: o ⋮ do card no treino): fecha como o Esc faria.
    const menu = document.querySelector<HTMLElement>('.mat-mdc-menu-panel');
    if (menu) {
      menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
      return;
    }
    // Tutorial e folhas do próprio template (ex.: o resumo do treino) ficam por cima da tela, sem ser MatDialog.
    if (fecharAbertoAoVoltar()) return;
    const aberto = this.dialogo.openDialogs.at(-1);
    if (aberto) {
      // Diálogo com regra própria de fechar (ex.: seletor com exercícios marcados pede confirmação).
      const tela = aberto.componentInstance as { aoVoltar?: () => void } | null;
      if (tela?.aoVoltar) tela.aoVoltar();
      else aberto.close();
      return;
    }
    const url = this.router.url.split(/[?#]/)[0];
    if (SAIDAS.includes(url)) {
      this.fecharApp();
    } else if (ABAS.includes(url) || !podeVoltar) {
      void this.router.navigateByUrl('/hoje');
    } else if (ACIMA[url]) {
      void this.router.navigateByUrl(ACIMA[url]);
    } else {
      history.back();
    }
  }
}

/**
 * Vibração: leve nos controles do treino (steppers, série feita), forte no fim do descanso. No navegador só o fim do
 * descanso vibra (navigator.vibrate, onde existe).
 */
export function vibrar(tipo: 'leve' | 'forte'): void {
  if (!NO_APP) {
    if (tipo === 'forte') navigator.vibrate?.(200);
    return;
  }
  void (tipo === 'leve' ? Haptics.impact({ style: ImpactStyle.Light }) : Haptics.vibrate({ duration: 400 }));
}

/** Tela ligada durante o treino (só no app): ninguém quer desbloquear o celular entre uma série e outra. */
export function manterTelaLigada(ligada: boolean): void {
  if (NO_APP) void (ligada ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
}

/** Uma notificação de descanso por vez: agendar outra substitui a anterior. */
const DESCANSO = 1;
const CANAL_DESCANSO = 'descanso';
const CHAVE_AVISO_DESCANSO = 'trainingapp.avisoDescanso';

/** Preferência do aparelho (Configurações > Notificações): desligada, o fim do descanso fica só no cronômetro e na vibração da tela. */
export function avisoDescansoLigado(): boolean {
  return lerArmazenado(CHAVE_AVISO_DESCANSO) !== 'desligado';
}

export function salvarAvisoDescanso(ligado: boolean): void {
  guardar(CHAVE_AVISO_DESCANSO, ligado ? null : 'desligado');
  if (!ligado) cancelarFimDescanso();
}

/**
 * Avisa o fim do descanso por notificação local (só no app), para tocar com a tela bloqueada ou o app em segundo plano.
 * Exato quando "Alarmes e lembretes" está permitido (ver alarme-exato.ts); senão inexato, e o Android pode atrasar.
 * A permissão de notificação é pedida no primeiro agendamento; recusada, o cronômetro na tela segue valendo.
 */
export function agendarFimDescanso(fim: number, texto: string): Promise<void> {
  if (!NO_APP || !avisoDescansoLigado()) return Promise.resolve();
  return filaDescanso(async () => {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: DESCANSO }] });
      await LocalNotifications.schedule({
        notifications: [
          {
            id: DESCANSO,
            channelId: CANAL_DESCANSO,
            title: 'Descanso acabou',
            body: texto,
            // Só exato com a permissão: sem ela, o plugin abriria a tela de "Alarmes e lembretes" a cada descanso.
            isExactNotification: alarmeExato(),
            schedule: { at: new Date(fim), allowWhileIdle: true },
          },
        ],
      });
    } catch (e) {
      console.warn('Não foi possível agendar o aviso do descanso', e);
    }
  });
}

export function cancelarFimDescanso(): Promise<void> {
  if (!NO_APP) return Promise.resolve();
  return filaDescanso(() => LocalNotifications.cancel({ notifications: [{ id: DESCANSO }] }).catch(() => undefined));
}

/**
 * Agendar (cancelar + agendar) e cancelar passam por uma fila: sem ela, um cancelamento que chega enquanto o
 * agendamento espera (ex.: concluir a última série e encerrar o treino) rodava antes do schedule, e o aviso
 * "Descanso acabou" tocava com o treino já encerrado.
 */
const filaDescanso = criarFila();

/** Roda as operações uma de cada vez, na ordem em que chegam; uma que falha não trava as seguintes. */
export function criarFila(): (operacao: () => Promise<unknown>) => Promise<void> {
  let fila: Promise<void> = Promise.resolve();
  return operacao => {
    fila = fila.then(operacao).then(() => undefined, () => undefined);
    return fila;
  };
}

/**
 * Manda um link pela folha de compartilhamento do aparelho (o plugin no app, o Web Share no navegador do celular).
 * Sem ela, ou se falhar, copia o link: devolve 'copiado' para a tela avisar. Cancelar a folha não é erro.
 */
export async function compartilharLink(texto: string, url: string): Promise<'enviado' | 'copiado'> {
  try {
    if (NO_APP) await Share.share({ text: texto, url, dialogTitle: 'Compartilhar plano' });
    else if (typeof navigator.share === 'function') await navigator.share({ text: texto, url });
    else return await copiar(url);
    return 'enviado';
  } catch (e) {
    if (cancelado(e)) return 'enviado';
    return await copiar(url);
  }
}

async function copiar(url: string): Promise<'copiado'> {
  await navigator.clipboard.writeText(url);
  return 'copiado';
}

const cancelado = (e: unknown) =>
  (e instanceof DOMException && e.name === 'AbortError') || (e instanceof Error && /cancel/i.test(e.message));

/**
 * Rota do app para um link que o abriu: `io.github.samuelmsilva2v.trainingapp://compartilhado/<token>` (o que a página
 * do domínio manda), o endereço https do plano ou, por App Links, o dos e-mails (`/confirmar-email` e
 * `/redefinir-senha` com `?token=`). null se não for nenhum deles.
 */
export function rotaLink(url: string): string | null {
  const plano = /^[a-z][\w.+-]*:\/\/(?:[^/]+\/)?compartilhado\/([A-Za-z0-9_-]{1,64})\/?(?:[?#].*)?$/.exec(url);
  if (plano) return `/compartilhado/${plano[1]}`;
  const email = /^https:\/\/[^/]+\/(confirmar-email|redefinir-senha)\?(?:.*&)?token=([A-Za-z0-9_-]{1,128})(?:[&#].*)?$/.exec(url);
  return email ? `/${email[1]}?token=${email[2]}` : null;
}
