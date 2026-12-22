import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, shareReplay, tap } from 'rxjs';
import { PerfilApi } from '../api/api';
import { Genero, Perfil } from '../api/modelos';
import { aplicarTemaConta } from '../tema';
import { iniciais } from './iniciais';

/** Perfil da conta compartilhado pelo cabeçalho, Hoje, Perfil e Configurações. */
@Injectable({ providedIn: 'root' })
export class PerfilStore {
  private readonly api = inject(PerfilApi);

  readonly dados = signal<Perfil | null>(null);
  /** URL local (blob) da foto própria, buscada com o token. */
  private readonly fotoPropria = signal<string | null>(null);
  /** A URL não carregou (Google fora do ar, link vencido): ficam as iniciais. */
  readonly fotoQuebrada = signal(false);
  readonly fotoUrl = computed(() => {
    const perfil = this.dados();
    if (this.fotoQuebrada()) return null;
    return perfil?.tipoFoto === 'PROPRIA' ? this.fotoPropria() : perfil?.tipoFoto === 'GOOGLE' ? perfil.fotoGoogleUrl || null : null;
  });
  readonly iniciais = computed(() => iniciais(this.dados()?.nome ?? '', this.dados()?.email ?? ''));

  private emCurso: Observable<Perfil> | null = null;

  /** Na abertura, o cabeçalho e a Hoje pedem juntos: os dois esperam a mesma resposta. */
  carregar(): Observable<Perfil> {
    return (this.emCurso ??= this.api.obter().pipe(
      tap(perfil => {
        aplicarTemaConta(perfil.tema);
        this.fotoQuebrada.set(false);
        this.aplicar(perfil);
      }),
      finalize(() => (this.emCurso = null)),
      shareReplay(1),
    ));
  }

  aplicar(perfil: Perfil): void {
    this.dados.set(perfil);
    if (perfil.tipoFoto !== 'PROPRIA') this.trocarFoto(null);
    else if (!this.fotoPropria()) {
      // Sem a foto (apagada em outro aparelho, rede): ficam as iniciais.
      this.api.foto().subscribe({ next: blob => this.trocarFoto(blob), error: () => this.trocarFoto(null) });
    }
  }

  trocarFoto(blob: Blob | null): void {
    const antiga = this.fotoPropria();
    if (antiga) URL.revokeObjectURL(antiga);
    this.fotoPropria.set(blob ? URL.createObjectURL(blob) : null);
    if (blob) this.fotoQuebrada.set(false);
  }

  informarGenero(genero: Genero): Observable<Perfil> {
    return this.api.informarGenero(genero).pipe(tap(perfil => this.aplicar(perfil)));
  }
}
