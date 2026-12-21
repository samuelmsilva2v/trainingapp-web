import { Injector, effect, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { guardar, lerArmazenado } from '../armazenamento';
import { NO_APP } from '../auth/cofre-refresh';
import { SessaoLocal } from '../api/modelos';
import { seriesFeitas, totalSeries } from '../dominio/series';
import { TelaTreino, TreinoStore } from '../dominio/treino-store';

/** Plugin do próprio app (android/.../TreinoEmAndamentoPlugin.java): notificação fixa com o cronômetro do Android. */
interface TreinoEmAndamentoPlugin {
  mostrar(conteudo: ConteudoNotificacao): Promise<void>;
  ocultar(): Promise<void>;
  addListener(evento: 'toque', fn: () => void): Promise<unknown>;
}
const TreinoEmAndamento = registerPlugin<TreinoEmAndamentoPlugin>('TreinoEmAndamento');

/** O cronômetro fica colado ao título ("Treino em andamento • 08:33"); o texto é a linha de baixo (o nome do treino). */
export interface ConteudoNotificacao {
  titulo: string;
  texto: string;
  /** Início da sessão (epoch ms): o cronômetro conta a partir daqui. */
  inicio: number;
  /** No descanso: o cronômetro conta para trás até aqui, com este título, e depois volta ao tempo total. */
  fimDescanso?: number;
  tituloDescanso?: string;
}

const CHAVE = 'trainingapp.notificacaoTreino';
/** Preferência do aparelho (Configurações > Notificações), ligada por padrão. */
export const notificacaoTreinoLigada = signal(lerArmazenado(CHAVE) !== 'desligado');

export function salvarNotificacaoTreino(ligada: boolean): void {
  guardar(CHAVE, ligada ? null : 'desligado');
  notificacaoTreinoLigada.set(ligada);
}

/** O que a notificação mostra para a sessão e a posição da tela; null = sem notificação. */
export function conteudoNotificacao(sessao: SessaoLocal | null, tela: TelaTreino | null, agora: number): ConteudoNotificacao | null {
  if (!sessao || sessao.estado !== 'EM_ANDAMENTO') return null;
  const completo = sessao.exercicios.length > 0 && sessao.exercicios.every(e => seriesFeitas(e) === totalSeries(e));
  const conteudo: ConteudoNotificacao = {
    titulo: completo ? 'Treino completo · toque para finalizar' : 'Treino em andamento',
    texto: sessao.diaNome,
    inicio: Date.parse(sessao.iniciadoEm),
  };
  if (tela?.descanso && tela.descanso.fim > agora) {
    conteudo.fimDescanso = tela.descanso.fim;
    conteudo.tituloDescanso = 'Descanso';
  }
  return conteudo;
}

/**
 * Liga a notificação fixa do treino (só no app): aparece com a sessão em andamento, acompanha o descanso,
 * e some ao concluir ou abandonar. Cada mudança a publica de novo, o que a recria se a pessoa a tiver dispensado.
 * Tocar nela abre a tela do treino.
 */
export function ligarNotificacaoTreino(injector: Injector): void {
  if (!NO_APP) return;
  const store = injector.get(TreinoStore);
  const router = injector.get(Router);
  let pediuPermissao = false;
  effect(
    () => {
      const sessao = store.sessao();
      const atual = store.telaAtual();
      // App reaberto: antes de a tela do treino abrir, vale a posição guardada no aparelho.
      const tela = atual && atual.sessaoId === sessao?.id ? atual.tela : untracked(() => store.lerTela());
      const conteudo = notificacaoTreinoLigada() ? conteudoNotificacao(sessao, tela, Date.now()) : null;
      if (!conteudo) {
        void TreinoEmAndamento.ocultar().catch(() => undefined);
        return;
      }
      void (async () => {
        try {
          // Android 13+: sem a permissão nada aparece; pede uma vez por abertura, só se ainda não foi respondida.
          if (!pediuPermissao) {
            pediuPermissao = true;
            if ((await LocalNotifications.checkPermissions()).display.startsWith('prompt')) await LocalNotifications.requestPermissions();
          }
          await TreinoEmAndamento.mostrar(conteudo);
        } catch (e) {
          console.warn('Não foi possível mostrar a notificação do treino', e);
        }
      })();
    },
    { injector },
  );
  void TreinoEmAndamento.addListener('toque', () => {
    if (store.sessao()) void router.navigate(['/treino']);
  });
}
