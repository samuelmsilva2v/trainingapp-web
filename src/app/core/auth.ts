import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, catchError, finalize, firstValueFrom, map, of, share, tap, throwError } from 'rxjs';
import { AuthApi, ProvaDeIdentidade } from './api';
import { guardar, lerArmazenado } from './armazenamento';
import { CofreRefresh } from './cofre';
import { apagarTreinoLocal } from './treino-store';
import { Acesso } from './modelos';
import { definirConta } from './conta';

/**
 * Estado do login. O access token (15 min) fica só em memória; a sessão longa é o refresh token, guardado no
 * {@link CofreRefresh} (Keystore do Android). Por isso fechar o app não desloga. No navegador (`ng serve`, só para
 * validar a interface) o refresh fica só na memória: cada recarga pede um login novo.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(AuthApi);
  private readonly cofre = inject(CofreRefresh);
  private readonly router = inject(Router);

  private token: string | null = null;
  private renovando$: Observable<string | null> | null = null;

  readonly logado = signal(false);

  get acesso(): string | null {
    return this.token;
  }

  /** Aviso para a tela de login (ex.: a sessão deste aparelho expirou). */
  readonly avisoLogin = signal<string | null>(null);

  /** A abertura terminou (login restaurado ou não): antes disso o guard ainda não sabe se há sessão. */
  readonly iniciado = signal(false);

  /** Ao abrir o app: tenta restaurar o login pelo refresh guardado. Sem refresh válido, o guard manda para o login. */
  async iniciar(): Promise<void> {
    try {
      await this.restaurar();
    } finally {
      this.iniciado.set(true);
    }
  }

  private async restaurar(): Promise<void> {
    await this.cofre.carregar();
    if (!this.cofre.valor) return; // nunca entrou neste aparelho, ou saiu
    const acesso = await firstValueFrom(
      this.renovar().pipe(
        catchError(() => {
          // Sem rede: o refresh guardado vale até a API dizer o contrário (o 401 da primeira chamada com rede
          // renova o token). Assim o treino guardado no aparelho abre mesmo sem sinal.
          if (this.cofre.valor) this.logado.set(true);
          return of(undefined);
        }),
      ),
    );
    // null = a API recusou o refresh (revogado ou vencido): o login avisa por que pediu para entrar de novo.
    if (acesso === null) this.avisoLogin.set('Sua sessão expirou. Entre de novo.');
  }

  /** Pede um access token novo. Chamadas simultâneas (vários 401 juntos) dividem uma única requisição. */
  renovar(): Observable<string | null> {
    this.renovando$ ??= this.api.renovar().pipe(
      map(acesso => this.definir(acesso)),
      catchError((e: unknown) => {
        // Só 401/403 significam "sessão acabou"; falta de rede não derruba o login.
        if (e instanceof HttpErrorResponse && (e.status === 401 || e.status === 403)) {
          void this.limpar();
          return of(null);
        }
        return throwError(() => e);
      }),
      finalize(() => (this.renovando$ = null)),
      share(),
    );
    return this.renovando$;
  }

  entrar(email: string, senha: string): Observable<void> {
    return this.api.entrar(email, senha).pipe(map(a => void this.definir(a)));
  }

  entrarComGoogleIdToken(idToken: string): Observable<void> {
    return this.api.entrarComGoogleIdToken(idToken).pipe(map(a => void this.definir(a)));
  }

  sair(): Observable<void> {
    return this.api.sair().pipe(
      catchError(() => of(undefined)),
      tap(() => {
        apagarTreinoLocal();
        this.irParaEntrar();
      }),
    );
  }

  /** Depois de apagada, a conta não existe mais: volta ao login com tudo limpo. */
  excluirConta(prova: ProvaDeIdentidade): Observable<void> {
    return this.api.excluirConta(prova).pipe(
      tap(() => {
        apagarTreinoLocal();
        this.irParaEntrar('/entrar?conta=excluida');
      }),
    );
  }

  /** Recarrega o app na tela de login: nada da conta anterior (planos, treino em andamento) fica na memória. */
  irParaEntrar(destino = '/entrar'): void {
    // No app, espera apagar o refresh guardado: recarregar antes faria o app entrar de novo com ele.
    void this.limpar().finally(() => location.assign(destino));
  }

  private definir(acesso: Acesso): string {
    if (acesso.refresh) void this.cofre.gravar(acesso.refresh);
    this.token = acesso.acesso;
    definirConta(contaDoToken(acesso.acesso));
    this.logado.set(true);
    return acesso.acesso;
  }

  private limpar(): Promise<void> {
    this.token = null;
    this.logado.set(false);
    return this.cofre.apagar();
  }
}

export const autenticadoGuard: CanActivateFn = (_rota, estado) => {
  if (inject(AuthStore).logado()) return true;
  // Link de plano compartilhado aberto deslogado: volta a ele depois de entrar, mesmo passando pelo cadastro e pela
  // confirmação do e-mail (por isso no localStorage, e não na URL do login).
  if (estado?.url?.startsWith(PREFIXO_COMPARTILHADO)) guardar(DESTINO_APOS_LOGIN, estado.url); // sem storage: cai em /hoje
  return inject(Router).createUrlTree(['/entrar']);
};

const DESTINO_APOS_LOGIN = 'destino-apos-login';
const PREFIXO_COMPARTILHADO = '/compartilhado/';

/** Para onde ir ao entrar: o link compartilhado guardado pelo guard (uma vez só) ou /hoje. */
export function destinoAposLogin(): string {
  const destino = lerArmazenado(DESTINO_APOS_LOGIN);
  guardar(DESTINO_APOS_LOGIN, null);
  return destino?.startsWith(PREFIXO_COMPARTILHADO) ? destino : '/hoje';
}

/** O `sub` (id da conta) do access token, sem validar: só para separar o que cada conta guarda no aparelho. */
function contaDoToken(token: string): string | null {
  try {
    const carga = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(carga)) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}
