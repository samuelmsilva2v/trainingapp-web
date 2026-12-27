import { guardar, lerJson } from './armazenamento';
import { contaAtual } from './auth/conta';

/** Um passo do tutorial: `alvo` é o valor de `data-tour` do elemento destacado; sem alvo, o balão fica no centro. */
export interface Passo {
  alvo?: string;
  titulo: string;
  texto: string;
}

/**
 * Tutorial de uma tela: começa quando a rota casa e o elemento `gatilho` aparece (a tela terminou de carregar).
 * Passos cujo alvo não está na tela (ex.: plano sem exercícios) são pulados.
 */
export interface Tutorial {
  id: string;
  rota: RegExp;
  gatilho: string;
  passos: Passo[];
}

export const TUTORIAIS: Tutorial[] = [
  {
    id: 'hoje',
    rota: /^\/hoje/,
    gatilho: 'hoje-acao',
    passos: [
      {
        titulo: 'Conheça o TrainingApp',
        texto: 'Monte seus planos, registre cada série e ganhe XP a cada treino. Vamos dar uma volta rápida pelo app.',
      },
      {
        alvo: 'hoje-status',
        titulo: 'Sequência e nível',
        texto: 'Cada série concluída vale XP, e o XP sobe seu nível. Treinar com frequência mantém a sequência acesa.',
      },
      {
        alvo: 'hoje-acao',
        titulo: 'O treino do dia',
        texto: 'Sem plano, comece criando um. Com um plano ativo, aqui aparece o próximo dia da rotação e o botão para começar. Quer outro treino hoje? Toque em Escolher outro dia.',
      },
      {
        alvo: 'abas',
        titulo: 'Navegação',
        texto: 'Planos para montar e trocar de plano, Histórico para ver seus treinos e o mapa do corpo, Perfil para seu progresso, desafios e conquistas.',
      },
    ],
  },
  {
    id: 'planos',
    rota: /^\/planos$/,
    gatilho: 'planos-cartao',
    passos: [
      {
        alvo: 'planos-cartao',
        titulo: 'Seus planos',
        texto: 'Um plano é uma rotação de dias (A, B, C…). Só um fica ativo por vez: é dele que sai o treino da Hoje.',
      },
      {
        alvo: 'planos-compartilhar',
        titulo: 'Compartilhar',
        texto: 'Gera um link com uma cópia do plano para outra pessoa salvar na conta dela.',
      },
      {
        alvo: 'planos-novo',
        titulo: 'Novo plano',
        texto: 'Crie quantos planos quiser e alterne entre eles com Ativar plano.',
      },
    ],
  },
  {
    id: 'editor',
    rota: /^\/planos\/.+/,
    gatilho: 'editor-nome',
    passos: [
      {
        alvo: 'editor-nome',
        titulo: 'Nome e objetivo',
        texto: 'Dê um nome ao plano e, se quiser, marque o objetivo principal.',
      },
      {
        alvo: 'editor-dias',
        titulo: 'Dias da rotação',
        texto: 'Cada aba é um dia. Toque em + Dia para criar outro e segure uma aba para arrastá-la. Os treinos seguem essa ordem e voltam ao começo; na Hoje dá para escolher outro dia.',
      },
      {
        alvo: 'editor-adicionar',
        titulo: 'Exercícios do dia',
        texto: 'Escolha no catálogo ou crie um exercício próprio. Cada um tem séries, repetições, carga alvo e descanso.',
      },
      {
        alvo: 'editor-salvar',
        titulo: 'Salvar',
        texto: 'Salve quando terminar. O primeiro plano criado já nasce ativo.',
      },
    ],
  },
  {
    id: 'editor-exercicio',
    rota: /^\/planos\/.+/,
    gatilho: 'editor-exercicio',
    passos: [
      {
        alvo: 'editor-exercicio',
        titulo: 'Metas do exercício',
        texto: 'A carga alvo é todo o peso, sem a barra: 20 kg de cada lado = 40 kg; dois halteres de 15 kg = 30 kg; um halter só, o peso dele. Ela sobe sozinha quando você faz todas as séries no topo da faixa.',
      },
      {
        alvo: 'editor-dropset',
        titulo: 'Drop-set',
        texto: 'Ligado, cada série ganha etapas logo em seguida, com menos carga e sem descanso.',
      },
      {
        alvo: 'editor-alca',
        titulo: 'Ordem',
        texto: 'Segure a alça e arraste para mudar a ordem dos exercícios.',
      },
    ],
  },
  {
    id: 'treino',
    rota: /^\/treino/,
    gatilho: 'treino-serie',
    passos: [
      {
        titulo: 'Seu treino começou',
        texto: 'O cronômetro já está correndo, e tudo é salvo sozinho, até sem internet.',
      },
      {
        alvo: 'treino-lista',
        titulo: 'Exercícios do treino',
        texto: 'Toque para ver a lista: ir para outro exercício, reordenar, remover ou adicionar.',
      },
      {
        alvo: 'treino-opcoes',
        titulo: 'Opções do exercício',
        texto: 'Trocar por outro (antes da primeira série), adicionar um depois deste ou remover do treino.',
      },
      {
        alvo: 'treino-metas',
        titulo: 'Meta e alvo',
        texto: 'A meta vem do plano. O alvo fica verde quando você bate a progressão, e a carga sobe no próximo treino.',
      },
      {
        alvo: 'treino-serie',
        titulo: 'Registre a série',
        texto: 'Reps e carga já vêm do último treino. A carga é todo o peso, sem a barra: 20 kg de cada lado = 40 kg; dois halteres de 15 kg = 30 kg. Toque no círculo para concluir e começar o descanso.',
      },
      {
        alvo: 'treino-finalizar',
        titulo: 'Finalizar',
        texto: 'Quando acabar, finalize para salvar o treino, ganhar o XP e avançar a rotação.',
      },
    ],
  },
  {
    id: 'historico',
    rota: /^\/historico/,
    gatilho: 'historico-visoes',
    passos: [
      {
        alvo: 'historico-visoes',
        titulo: 'Sessões e Corpo',
        texto: 'Sessões lista seus treinos. Corpo mostra no mapa quais grupos musculares você treinou e quais estão esquecidos.',
      },
      {
        alvo: 'historico-resumo',
        titulo: 'Resumo',
        texto: 'Treinos, tempo, séries e XP da semana ou do mês. Em cada treino, Detalhes mostra as séries.',
      },
    ],
  },
  {
    id: 'corpo',
    rota: /^\/historico/,
    gatilho: 'corpo-mapa',
    passos: [
      {
        alvo: 'corpo-mapa',
        titulo: 'Mapa do corpo',
        texto: 'Cada grupo muscular ganha cor pelos seus treinos. Toque num músculo para ver os detalhes dele.',
      },
      {
        alvo: 'corpo-modos',
        titulo: 'Frequência e Volume',
        texto: 'Frequência pinta pelos dias sem treinar. Volume, pelas séries por semana no período: entre 10 e 20 é a faixa usual para crescer.',
      },
      {
        alvo: 'corpo-periodo',
        titulo: 'Período',
        texto: 'Muda o período das séries, das cargas e do Volume. A Frequência usa sempre o histórico todo.',
      },
      {
        alvo: 'corpo-grupos',
        titulo: 'Grupos em lista',
        texto: 'Os mesmos grupos em lista, do mais recente ao mais parado (ou do maior volume ao menor). O botão ao lado do título inverte a ordem.',
      },
      {
        alvo: 'corpo-explica',
        titulo: 'Como contamos',
        texto: 'O alvo do exercício vale 1 série e os auxiliares, 0,5 ou 0,25. Toque aqui para os detalhes.',
      },
    ],
  },
  {
    id: 'perfil',
    rota: /^\/perfil/,
    gatilho: 'perfil-usuario',
    passos: [
      {
        alvo: 'perfil-usuario',
        titulo: 'Seu perfil',
        texto: 'Sequência, congelamentos (protegem a sequência quando você falta) e nível ficam aqui.',
      },
      {
        alvo: 'perfil-desafios',
        titulo: 'Desafios da semana',
        texto: 'Três desafios sorteados toda semana, um de cada dificuldade (★ a ★★★). Valem XP extra.',
      },
      {
        alvo: 'perfil-conquistas',
        titulo: 'Conquistas',
        texto: 'Desbloqueie treinando: cada conquista credita XP uma vez.',
      },
    ],
  },
  {
    // Separado do Perfil para aparecer também a quem já viu o dele.
    id: 'configuracoes',
    rota: /^\/perfil/,
    gatilho: 'perfil-config',
    passos: [
      {
        alvo: 'perfil-config',
        titulo: 'Configurações',
        texto: 'Tema, notificações, conta e tutorial agora ficam aqui.',
      },
    ],
  },
];

/** Cada conta tem o seu (conta nova num celular já usado também vê as dicas). */
const CHAVE_ANTIGA = 'trainingapp.tutoriaisVistos';

function chave(): string {
  return `${CHAVE_ANTIGA}:${contaAtual() ?? ''}`;
}

export function tutoriaisVistos(): Set<string> {
  const vistos = lerJson<string[]>(chave());
  if (vistos) return new Set(vistos);
  // A lista antiga, de antes de separar por conta, fica com a primeira conta que entrar depois da atualização.
  const antiga = lerJson<string[]>(CHAVE_ANTIGA);
  if (antiga && contaAtual()) {
    guardar(chave(), JSON.stringify(antiga));
    guardar(CHAVE_ANTIGA, null);
  }
  return new Set(antiga ?? []);
}

export function marcarVisto(id: string): void {
  guardar(chave(), JSON.stringify([...tutoriaisVistos(), id]));
}

/** "Rever tutorial" nas Configurações: as dicas voltam na próxima visita a cada tela. */
export function reverTutoriais(): void {
  guardar(chave(), JSON.stringify([]));
}

/** O tutorial a mostrar agora: o primeiro não visto da rota cujo gatilho já está na tela. */
export function tutorialPendente(url: string, vistos: Set<string>, existe: (alvo: string) => boolean): Tutorial | null {
  const caminho = url.split(/[?#]/)[0];
  return TUTORIAIS.find(t => !vistos.has(t.id) && t.rota.test(caminho) && existe(t.gatilho)) ?? null;
}

/** Só os passos que dá para mostrar: sem alvo (centro) ou com o alvo na tela. */
export function passosVisiveis(t: Tutorial, existe: (alvo: string) => boolean): Passo[] {
  return t.passos.filter(p => !p.alvo || existe(p.alvo));
}
