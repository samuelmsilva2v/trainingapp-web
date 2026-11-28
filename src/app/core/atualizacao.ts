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

/** Versão mais nova que a instalada, com o link do APK; null se já está na última, em build de dev ou sem rede. */
export async function buscarAtualizacao(instalada: string): Promise<Atualizacao | null> {
  if (instalada.includes('-dev')) return null;
  try {
    const resposta = await fetch(ULTIMO_RELEASE);
    if (!resposta.ok) return null;
    const release = (await resposta.json()) as { tag_name: string; html_url: string; assets: { name: string; browser_download_url: string }[] };
    if (!versaoMaior(release.tag_name, instalada)) return null;
    const apk = release.assets.find(a => a.name.endsWith('.apk'));
    return { versao: release.tag_name.replace(/^v/, ''), url: apk?.browser_download_url ?? release.html_url };
  } catch {
    return null;
  }
}
