import { Injectable } from '@angular/core';

/** Login com Google no app: o Credential Manager do Android, pelo plugin @capgo/capacitor-social-login. */
let nativoIniciadoCom: string | null = null;

/**
 * Abre o seletor de contas do Google do aparelho e devolve o ID token, cujo destinatário é o client id **web**; a API o valida.
 * Exige um client OAuth Android no mesmo projeto do Google Cloud, com o pacote e o SHA-1 da chave que assina o APK.
 */
export async function idTokenDoGoogle(webClientId: string): Promise<string | null> {
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  if (nativoIniciadoCom !== webClientId) {
    await SocialLogin.initialize({ google: { webClientId, mode: 'online' } });
    nativoIniciadoCom = webClientId;
  }
  // Sem 'scopes': o ID token já traz e-mail e nome, e escopos extras exigiriam mudar a MainActivity.
  const resposta = await SocialLogin.login({ provider: 'google', options: {} });
  return 'idToken' in resposta.result ? resposta.result.idToken : null;
}

/** O mesmo, injetável: as telas o recebem por injeção para os testes trocarem o Credential Manager por um falso. */
@Injectable({ providedIn: 'root' })
export class GoogleNativo {
  idToken(webClientId: string): Promise<string | null> {
    return idTokenDoGoogle(webClientId);
  }
}
