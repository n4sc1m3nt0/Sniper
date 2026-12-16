// R497 (D414): a única exceção ao «tudo local», pedida pelo dono para haver atualizações em condições. Ao abrir, a CLI pede o latest.json
// do site de onde o instalar.sh desta instalação descarrega (só leitura: não leva nada teu, só o pedido em si) e diz se há uma versão
// mais nova. Qualquer falha é «sem aviso». `SNIPER_SEM_VERIFICAR_VERSAO=1` desliga-o.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const requerer = createRequire(import.meta.url);
const { baseUrlDoInstalador, lerLatest, compararVersoes, versaoValida } = requerer('../../src/releases.js');

const TEMPO_MAXIMO_MS = 4000;

/** @param {string} url */
async function obterTexto(url) {
    const r = await fetch(url, { signal: AbortSignal.timeout(TEMPO_MAXIMO_MS) });
    if (!r.ok) throw new Error(String(r.status));
    return r.text();
}

/**
 * O canal de um beta tester (R514, D419), lido de ~/.config/sniper/acesso.json; só o canal, nunca a chave. Sem ficheiro, ou com um que
 * não se percebe, é a stable (`null`): o aviso nunca falha por isto.
 * @param {string} casa @returns {'beta' | 'nightly' | null}
 */
function canalDoTester(casa) {
    try {
        const { canal } = JSON.parse(readFileSync(join(casa, '.config', 'sniper', 'acesso.json'), 'utf8'));
        return canal === 'beta' || canal === 'nightly' ? canal : null;
    } catch {
        return null;
    }
}

/**
 * A versão mais nova que a `atual`, ou `null` (sem versão nova, desligado, ou qualquer falha). Nunca lança.
 * @param {{ atual: string, raiz: string, env?: Record<string, string | undefined>, obter?: (url: string) => Promise<string>, tempoMs?: number, casa?: string }} p
 * @returns {Promise<string | null>}
 */
export async function procurarVersaoNova({ atual, raiz, env = process.env, obter = obterTexto, tempoMs = TEMPO_MAXIMO_MS, casa = homedir() }) {
    if (env.SNIPER_SEM_VERIFICAR_VERSAO === '1' || !versaoValida(atual)) return null;
    try {
        const raizDoSite = baseUrlDoInstalador(readFileSync(join(raiz, 'instalar.sh'), 'utf8'));
        const canal = canalDoTester(casa);
        const base = canal ? `${raizDoSite}/${canal}` : raizDoSite;
        let limite;
        const esgotado = new Promise((_, rejeitar) => { limite = setTimeout(() => rejeitar(new Error('tempo esgotado')), tempoMs); });
        try {
            const { versao } = lerLatest(await Promise.race([obter(`${base}/latest.json`), esgotado]));
            return compararVersoes(versao, atual) > 0 ? versao : null;
        } finally {
            clearTimeout(limite);
        }
    } catch {
        return null;
    }
}
