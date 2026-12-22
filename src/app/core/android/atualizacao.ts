import { registerPlugin } from '@capacitor/core';

/** Último release do app (APK no GitHub Release, ver README). Repositório público: a API responde sem token. */
const ULTIMO_RELEASE = 'https://api.github.com/repos/samuelmsilva2v/trainingapp-web/releases/latest';

export interface Release {
  versao: string;
  url: string;
  nota: string[];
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

/** Último release publicado; null em build de dev. Sem rede, rejeita. */
export async function buscarRelease(instalada: string): Promise<Release | null> {
  if (instalada.includes('-dev')) return null;
  const resposta = await fetch(ULTIMO_RELEASE);
  if (!resposta.ok) throw new Error(`GitHub respondeu ${resposta.status}`);
  const release = (await resposta.json()) as {
    tag_name: string;
    html_url: string;
    body: string | null;
    assets: { name: string; browser_download_url: string }[];
  };
  const apk = release.assets.find(a => a.name.endsWith('.apk'));
  return {
    versao: release.tag_name.replace(/^v/, ''),
    url: apk?.browser_download_url ?? release.html_url,
    nota: linhasNota(release.body ?? ''),
  };
}

/** Uma novidade por linha, sem o marcador de lista: o texto vem da mensagem da tag. */
export function linhasNota(texto: string): string[] {
  return texto.split(/\r?\n/).map(l => l.trim().replace(/^[-*]\s+/, '')).filter(Boolean);
}

/** Plugin do próprio app (android/.../AtualizacaoAppPlugin.java): baixa o APK e abre o instalador do Android. */
interface AtualizacaoAppPlugin {
  instalar(opcoes: { url: string }): Promise<void>;
}
const AtualizacaoApp = registerPlugin<AtualizacaoAppPlugin>('AtualizacaoApp');

/** Baixa dentro do app e abre o instalador; 'ok' é o instalador aberto, a pessoa ainda pode cancelar nele. */
export async function instalarAtualizacao(
  url: string,
  plugin: AtualizacaoAppPlugin = AtualizacaoApp,
): Promise<'ok' | 'sem-permissao' | 'falha'> {
  try {
    await plugin.instalar({ url });
    return 'ok';
  } catch (e) {
    return (e as { code?: string }).code === 'SEM_PERMISSAO' ? 'sem-permissao' : 'falha';
  }
}
