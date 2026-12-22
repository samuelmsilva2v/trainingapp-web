export type Objetivo = 'HIPERTROFIA' | 'FORCA' | 'RESISTENCIA' | 'EMAGRECIMENTO' | 'SAUDE_GERAL';

export type GrupoMuscular =
  | 'PEITO' | 'COSTAS' | 'LOMBAR' | 'TRAPEZIO' | 'OMBROS' | 'BICEPS' | 'TRICEPS' | 'ANTEBRACO'
  | 'ABDOMEN' | 'QUADRICEPS' | 'POSTERIORES' | 'GLUTEOS' | 'ADUTORES' | 'ABDUTORES'
  | 'PANTURRILHA' | 'PESCOCO' | 'CORPO_INTEIRO' | 'CARDIO';

/** Desenho do mapa do corpo (preferência da conta, não gênero). */
export type ModeloCorpo = 'MASCULINO' | 'FEMININO';
export type Genero = 'MASCULINO' | 'FEMININO' | 'OUTRO';

export type Equipamento =
  | 'BARRA' | 'HALTERES' | 'MAQUINA' | 'CABO' | 'PESO_CORPORAL' | 'KETTLEBELL' | 'ELASTICO' | 'OUTRO';

/** Grupo que o exercício também trabalha (sinergista): a série vale o peso (0,5 ou 0,25) para ele na maestria. */
export interface Secundario {
  grupo: GrupoMuscular;
  fator: number;
}

export interface Exercicio {
  id: string;
  nome: string;
  grupoMuscular: GrupoMuscular;
  /** Até 2, do que mais trabalha ao que menos; ausente em respostas antigas. */
  secundarios?: Secundario[];
  equipamento: Equipamento;
  personalizado: boolean;
  /** Fotos da posição inicial e final; vazio nos exercícios do usuário. */
  imagens: string[];
  /** Demanda física, 1 a 3 estrelas: define o XP base da série. */
  tier: number;
}

/** Corpo do POST /api/exercicios (exercício próprio do usuário). */
export interface ExercicioRequest {
  nome: string;
  grupoMuscular: GrupoMuscular;
  equipamento: Equipamento;
  /** Até 2 grupos que ele também trabalha; cada série vale 0,5 para eles. */
  secundarios?: GrupoMuscular[];
}

export interface PlanoResumo {
  id: string;
  nome: string;
  objetivo: Objetivo | null;
  ativo: boolean;
  quantidadeDias: number;
}

export interface ItemPlano {
  id?: string;
  exercicioId: string;
  exercicioNome: string;
  grupoMuscular: GrupoMuscular;
  /** Só a API preenche (ou o seletor, ao adicionar um exercício). */
  secundarios?: Secundario[];
  equipamento: Equipamento;
  /** Só a API preenche (ou o seletor, ao adicionar um exercício). */
  imagens?: string[];
  /** Só a API preenche (1 a 3 estrelas). */
  tier?: number;
  series: number;
  repsMin: number;
  repsMax: number;
  cargaAlvo: number | null;
  descansoSegundos: number | null;
  /** Drops (0 a 3) depois de cada série (0 = séries normais); ausente vale 0. */
  drops?: number;
}

export interface DiaPlano {
  id?: string;
  nome: string;
  exercicios: ItemPlano[];
}

export interface Plano {
  id: string;
  nome: string;
  objetivo: Objetivo | null;
  ativo: boolean;
  dias: DiaPlano[];
}

export interface PlanoRequest {
  nome: string;
  objetivo: Objetivo | null;
  dias: {
    nome: string;
    exercicios: {
      exercicioId: string;
      series: number;
      repsMin: number;
      repsMax: number;
      cargaAlvo: number | null;
      descansoSegundos: number | null;
      drops: number;
    }[];
  }[];
}

/** Plano que chegou por link (prévia): sem ids nem carga alvo; `compartilhadoPor` é o primeiro nome de quem enviou. */
export interface PlanoCompartilhado {
  nome: string;
  objetivo: Objetivo | null;
  compartilhadoPor: string | null;
  /** Quem abriu é o próprio dono do link: a prévia não oferece salvar uma cópia. */
  seu: boolean;
  dias: { nome: string; exercicios: Omit<ItemPlano, 'id' | 'exercicioId' | 'cargaAlvo'>[] }[];
}

export type EstadoSessao = 'EM_ANDAMENTO' | 'CONCLUIDA' | 'ABANDONADA';

export interface DiaHoje {
  id: string;
  nome: string;
  ordem: number;
  exercicios: ItemPlano[];
}

export interface Hoje {
  planoId: string | null;
  planoNome: string | null;
  totalDias: number;
  proximoDia: DiaHoje | null;
  sessaoEmAndamento: SessaoLocal | null;
}

/** NORMAL abre um bloco; DROP é uma etapa do drop-set da série normal logo antes (o bloco é uma série só). */
export type TipoSerie = 'NORMAL' | 'DROP';

export interface SerieLocal {
  id: string;
  reps: number | null;
  carga: number | null;
  /** O concluído de um drop segue o da série normal do bloco. */
  concluida: boolean;
  /** Ausente vale NORMAL. */
  tipo?: TipoSerie;
}

export interface ExercicioLocal {
  id: string;
  exercicioId: string;
  nome: string;
  grupoMuscular: GrupoMuscular;
  /** Vem do plano ou do exercício escolhido; o resultado pondera a maestria com ele. */
  secundarios?: Secundario[];
  equipamento: Equipamento;
  /** Só a API preenche; o cliente apenas repassa. */
  imagens?: string[];
  /** Só a API preenche (1 a 3 estrelas); o cliente apenas repassa. */
  tier?: number;
  metaSeries: number;
  metaRepsMin: number;
  metaRepsMax: number;
  metaCarga: number | null;
  metaDescansoSegundos: number | null;
  /** Snapshot dos drops planejados em cada série. */
  metaDrops?: number;
  /** Item do dia do plano de onde veio (0, 1, 2...); null = adicionado no treino; ausente em sessão de antes do campo. */
  posicaoPlano?: number | null;
  series: SerieLocal[];
  /** Só a API preenche: XP das séries concluídas deste exercício. */
  xp?: number;
}

/** Sessão como o cliente a mantém: é o mesmo documento que a API aceita (PUT) e devolve. */
export interface SessaoLocal {
  id: string;
  planoId: string | null;
  planoNome: string;
  diaNome: string;
  diaOrdem: number;
  estado: EstadoSessao;
  iniciadoEm: string;
  finalizadoEm: string | null;
  atualizadoEm: string;
  exercicios: ExercicioLocal[];
  /** Só a API preenche, depois de concluir a sessão. */
  xpGanho?: number;
  xpSeries?: number;
  /** Bônus por superar o último treino de cada exercício (já somado em xpGanho). */
  xpProgresso?: number;
  xpRecordes?: number;
  /** Bônus da sequência de dias de treino (já somado em xpGanho). */
  xpStreak?: number;
  /** XP das conquistas creditadas ao concluir (já somado em xpGanho) e quais foram. */
  xpConquistas?: number;
  conquistas?: ConquistaGanha[];
  /** XP dos desafios da semana cumpridos ao concluir (já somado em xpGanho) e quais foram. */
  xpDesafios?: number;
  desafios?: ConquistaGanha[];
  recordes?: string[];
}

/** Séries concluídas de um exercício no último treino concluído em que ele apareceu. */
export interface Anterior {
  exercicioId: string;
  sessaoId: string;
  iniciadoEm: string;
  series: { ordem: number; reps: number | null; carga: number | null; tipo?: TipoSerie }[];
}

export interface SessaoResumo {
  id: string;
  planoNome: string;
  diaNome: string;
  estado: EstadoSessao;
  iniciadoEm: string;
  finalizadoEm: string | null;
  exercicios: number;
  seriesConcluidas: number;
  volumeKg: number;
  /** Reps em exercícios de peso corporal, fora do volume. */
  repsPesoCorporal?: number;
  xpGanho: number;
  /** Bônus da sequência (já somado em xpGanho). */
  xpStreak?: number;
  /** XP das conquistas creditadas neste treino (já somado em xpGanho). */
  xpConquistas?: number;
  /** XP dos desafios da semana cumpridos neste treino (já somado em xpGanho). */
  xpDesafios?: number;
  recordes: number;
}

export interface Perfil {
  nome: string;
  email: string;
  /** Falso em conta criada só pelo Google: não há senha para trocar. */
  temSenha: boolean;
  /** A cada quantos dias lembrar de se pesar (7, 15 ou 30); null = desligado. */
  lembretePesoDias: number | null;
  /** Falso quando a API não tem para onde mandar os relatos: o item "Reportar bug ou sugestão" some. */
  feedbackAtivo?: boolean;
  /** De onde vem a foto: PADRAO mostra as iniciais; PROPRIA vem de GET /perfil/foto. */
  tipoFoto?: TipoFoto;
  /** Foto da conta Google (só vale com o tipo GOOGLE); pode faltar ou quebrar, e aí ficam as iniciais. */
  fotoGoogleUrl?: string | null;
  /** Tema escolhido pela conta (vale em qualquer aparelho); null = nunca escolheu, fica o do aparelho. */
  tema?: string | null;
  /** Desenho do mapa do corpo, que segue o gênero; ausente em resposta antiga vale MASCULINO. */
  modeloCorpo?: ModeloCorpo;
  /** null = a pessoa ainda não respondeu; ausente em API antiga. */
  genero?: Genero | null;
}

export type TipoFoto = 'PADRAO' | 'GOOGLE' | 'PROPRIA';

export type CategoriaFeedback = 'BUG' | 'SUGESTAO' | 'EXERCICIO' | 'OUTRO';

/** Relato de bug ou sugestão; o contexto (plataforma em diante) vai sem a pessoa digitar. */
export interface FeedbackRequest {
  categoria: CategoriaFeedback;
  mensagem: string;
  plataforma: 'web' | 'android';
  versaoApp: string | null;
  tela: string | null;
  userAgent: string;
  /** Até 2, em base64 sem o prefixo do data URL. */
  imagens: string[];
}

export interface PerfilRequest {
  nome: string;
  lembretePesoDias: number | null;
}

/** Token de acesso (Bearer) e quantos segundos ele ainda vale. */
export interface Acesso {
  acesso: string;
  expiraEmSegundos: number;
  /** Vem no login; as renovações não o trocam. */
  refresh?: string;
}

/** Uma faixa de uma família de conquistas (ex.: Constância, faixa 3 = "Rotina de ferro", 50 treinos). */
export interface Conquista {
  codigo: string;
  nome: string;
  descricao: string;
  conquistada: boolean;
  familia: string;
  /** Começa em 1. */
  faixa: number;
  /** De 0 até a meta (a API já limita). */
  progresso: number;
  meta: number;
  /** Oculta (Madrugador, Coruja, Ano novo): só aparece depois de feita. */
  oculta?: boolean;
}

/** Desafio da semana (um sorteado de cada dificuldade): progresso de 0 até a meta; cumprido também se o XP já foi creditado. */
export interface Desafio {
  codigo: string;
  nome: string;
  /** 1 a 3; ausente em API antiga. */
  dificuldade?: number;
  /** "min" ou "t" quando a meta não é uma contagem. */
  unidade?: string | null;
  progresso: number;
  meta: number;
  xp: number;
  cumprido: boolean;
}

/** Conquista (ou desafio) creditado num treino, com o XP que rendeu. */
export interface ConquistaGanha {
  codigo: string;
  nome: string;
  xp: number;
}

export interface Gamificacao {
  xpTotal: number;
  nivel: number;
  /** Nome da faixa do nível (Iniciante, Dedicado, Atleta...); ausente em API antiga. */
  titulo?: string;
  xpInicioNivel: number;
  xpProximoNivel: number;
  streakAtual: number;
  melhorStreak: number;
  /** Congelamentos guardados (0 a 2) e se hoje a sequência está coberta por um; ausentes em API antiga. */
  congelamentos?: number;
  congelada?: boolean;
  treinos: number;
  recordes: number;
  treinouHoje: boolean;
  conquistas: Conquista[];
  /** Desafios da semana atual e o domingo (AAAA-MM-DD) em que ela termina; ausentes em API antiga. */
  desafios?: Desafio[];
  semanaTerminaEm?: string;
}

/** Uma pesagem por dia; `data` é o dia (AAAA-MM-DD). */
export interface Peso {
  data: string;
  pesoKg: number;
}
