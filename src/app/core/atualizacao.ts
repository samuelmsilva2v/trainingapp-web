import { MatSnackBar } from '@angular/material/snack-bar';
import { registerPlugin } from '@capacitor/core';

/** Último release do app (APK no GitHub Release, ver README). Repositório público: a API responde sem token. */
const ULTIMO_RELEASE = 'https://api.github.com/repos/samuelmsilva2v/trainingapp-web/releases/latest';

export interface Atualizacao {
  versao: string;
  url: string;
}

/** `a` é mais nova que `b`? Compara número a número ("0.10.0" > "0.9.3"); um "v" na frente é ignorado. */
export function versaoMaior(a: string, b: string): boolean {
  const partes = (v: string) => v.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const [x, y] = [partes(a), partes(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

/** Versão mais nova que a instalada, com o link do APK; null se já está na última ou em build de dev. Sem rede, rejeita. */
export async function buscarAtualizacao(instalada: string): Promise<Atualizacao | null> {
  if (instalada.includes('-dev')) return null;
  const resposta = await fetch(ULTIMO_RELEASE);
  if (!resposta.ok) throw new Error(`GitHub respondeu ${resposta.status}`);
  const release = (await resposta.json()) as { tag_name: string; html_url: string; assets: { name: string; browser_download_url: string }[] };
  if (!versaoMaior(release.tag_name, instalada)) return null;
  const apk = release.assets.find(a => a.name.endsWith('.apk'));
  return { versao: release.tag_name.replace(/^v/, ''), url: apk?.browser_download_url ?? release.html_url };
}

/** Plugin do próprio app (android/.../AtualizacaoAppPlugin.java): baixa o APK e abre o instalador do Android. */
interface AtualizacaoAppPlugin {
  instalar(opcoes: { url: string }): Promise<void>;
}
const AtualizacaoApp = registerPlugin<AtualizacaoAppPlugin>('AtualizacaoApp');

/**
 * "Baixar" do aviso: baixa dentro do app e abre o instalador. Sem APK no release, ou se o download falhar, sobra o
 * navegador (como antes). Recusar "Instalar apps desconhecidos" só avisa: na próxima vez o Android pergunta de novo.
 */
export async function baixarAtualizacao(nova: Atualizacao, aviso: MatSnackBar, plugin: AtualizacaoAppPlugin = AtualizacaoApp): Promise<void> {
  // Fora do host do app, o Capacitor abre o link no navegador do sistema.
  const noNavegador = () => window.open(nova.url, '_blank');
  if (!nova.url.endsWith('.apk')) {
    noNavegador();
    return;
  }
  const baixando = aviso.open(`Baixando a versão ${nova.versao}…`);
  try {
    await plugin.instalar({ url: nova.url });
    baixando.dismiss();
  } catch (e) {
    if ((e as { code?: string }).code === 'SEM_PERMISSAO') {
      aviso.open('Para atualizar pelo app, permita instalar apps do TrainingApp.', 'OK', { duration: 6000 });
    } else {
      aviso.open('Não foi possível baixar a atualização.', 'Navegador', { duration: 8000 }).onAction().subscribe(noNavegador);
    }
  }
}
