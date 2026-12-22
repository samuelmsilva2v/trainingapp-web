import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { App } from '@capacitor/app';
import { IntegracaoAndroid } from '../core/android/integracao-android';
import { PerfilApi, mensagemErro } from '../core/api/api';
import { NO_APP } from '../core/auth/cofre-refresh';
import { PerfilStore } from '../core/dominio/perfil-store';
import { Tema, gravandoTema, lerTema, salvarTema } from '../core/tema';
import { reverTutoriais } from '../core/tutorial';
import { OpcoesTreino } from './opcoes-treino';

/** Aberta pela engrenagem do Perfil. As opções de treino ficam em OpcoesTreino (a folha do treino usa as mesmas). */
@Component({
  selector: 'app-configuracoes-tela',
  imports: [OpcoesTreino, RouterLink],
  templateUrl: './configuracoes-tela.html',
  styleUrls: ['../compartilhado/cartoes.scss', './configuracoes-tela.scss'],
})
export class ConfiguracoesTela implements OnInit {
  private readonly api = inject(PerfilApi);
  private readonly android = inject(IntegracaoAndroid);
  private readonly aviso = inject(MatSnackBar);
  private readonly perfil = inject(PerfilStore);
  private readonly roteador = inject(Router);

  /** A tela de onde a pessoa chegou ao Perfil (vem no state da navegação), para o contexto do relato. */
  private readonly telaAnterior: string | null = (history.state?.tela as string | undefined) ?? null;
  protected readonly temPerfil = computed(() => this.perfil.dados() !== null);
  protected readonly feedbackAtivo = computed(() => this.perfil.dados()?.feedbackAtivo ?? false);
  /** Só no app: o APK atualiza pelo GitHub Release. */
  protected readonly versaoApp = signal<string | null>(null);
  protected readonly lembretePeso = computed(() => this.perfil.dados()?.lembretePesoDias ?? null);
  protected readonly frequenciasPeso = [7, 15, 30];
  protected readonly tema = signal(lerTema());
  protected readonly temas: readonly { valor: Tema; rotulo: string; icone: string }[] = [
    { valor: 'escuro', rotulo: 'Escuro', icone: 'dark_mode' },
    { valor: 'claro', rotulo: 'Claro', icone: 'light_mode' },
  ];

  ngOnInit(): void {
    document.documentElement.scrollTop = 0; // a rolagem da tela anterior ficaria
    // Sem rede, o que depende da conta fica de fora e o resto da tela funciona.
    if (!this.perfil.dados()) {
      this.perfil.carregar().subscribe({ next: () => this.tema.set(lerTema()), error: () => undefined });
    }
    if (NO_APP) void App.getInfo().then(info => this.versaoApp.set(info.version));
  }

  protected voltar(): void {
    void this.roteador.navigate(['/perfil']);
  }

  protected mudarLembretePeso(dias: number | null): void {
    const salvo = this.perfil.dados();
    if (!salvo || salvo.lembretePesoDias === dias) return;
    this.perfil.dados.set({ ...salvo, lembretePesoDias: dias });
    this.api.atualizar({ nome: salvo.nome, lembretePesoDias: dias }).subscribe({
      next: perfil => this.perfil.dados.set(perfil),
      error: e => {
        this.perfil.dados.set(salvo);
        this.aviso.open(mensagemErro(e), 'OK', { duration: 6000 });
      },
    });
  }

  /** Aplica na hora e grava no aparelho e na conta. */
  protected escolherTema(tema: Tema): void {
    if (tema === this.tema()) return;
    salvarTema(tema);
    this.tema.set(tema);
    gravandoTema(true);
    this.api.escolherTema(tema).subscribe({
      next: () => gravandoTema(false),
      error: () => {
        gravandoTema(false);
        this.aviso.open('Não deu para salvar o tema na conta: ele ficou só neste aparelho.', 'OK', { duration: 5000 });
      },
    });
  }

  protected reverTutorial(): void {
    reverTutoriais();
    void this.roteador.navigate(['/hoje']);
  }

  protected abrirFeedback(): void {
    void this.roteador.navigate(['/feedback'], { state: { tela: this.telaAnterior } });
  }

  protected buscarAtualizacao(): void {
    void this.android.verificarAtualizacao(true);
  }
}
