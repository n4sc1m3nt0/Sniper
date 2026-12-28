// R549 (D478): a opção «depois da hora H» do `config.json`: o que o sniper faz com as UCs que ficaram por inscrever. Do ficheiro só sai este valor
// (D173); ao gravar, tudo o resto fica como estava. A escrita é por temporário e `rename`, com releitura; os erros trazem só um código fixo.
import { readFileSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { escreverDuravel } from './escrita-duravel.js';

const { caminhoConfig, lerJson } = createRequire(import.meta.url)('../../src/config.js');

/** @typedef {'avisar' | 'inscrever' | 'nada'} Opcao */
export const VALORES = Object.freeze(/** @type {Opcao[]} */ (['avisar', 'inscrever', 'nada']));
const POR_OMISSAO = 'avisar';

export class ErroDaOpcao extends Error {
    /** @param {string} codigo */
    constructor(codigo) { super(`Erro ao gravar a opção: ${codigo}`); this.codigo = codigo; }
}
const CODIGOS = { ENOENT: 'sem-config', EACCES: 'sem-permissao', EPERM: 'sem-permissao', EROFS: 'sem-permissao', ENOSPC: 'sem-espaco' };

/** @param {string} texto */
function objeto(texto) {
    const config = lerJson(texto);
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('não é um objeto');
    return config;
}

/** O valor de agora, ou `null` sem configuração, com ela ilegível ou com um valor que não existe. @param {string} [caminho] @returns {Opcao | null} */
export function lerDepoisDaHoraH(caminho = caminhoConfig()) {
    try {
        const valor = objeto(readFileSync(caminho, 'utf8')).depoisDaHoraH ?? POR_OMISSAO;
        return VALORES.includes(valor) ? valor : null;
    } catch { return null; }
}

/** @param {Opcao} valor @param {{ caminho?: string, sistema?: Record<string, any> }} [opcoes] @returns {Opcao} o que ficou gravado, relido do disco */
export function gravarDepoisDaHoraH(valor, { caminho = caminhoConfig(), sistema = {} } = {}) {
    if (!VALORES.includes(valor)) throw new ErroDaOpcao('valor-invalido');
    let texto;
    try { texto = readFileSync(caminho, 'utf8'); } catch (err) { throw new ErroDaOpcao(CODIGOS[/** @type {any} */ (err).code] ?? 'config-ilegivel'); }
    let config;
    try { config = objeto(texto); } catch { throw new ErroDaOpcao('config-ilegivel'); }
    const temporario = join(dirname(caminho), `.config.tmp-${process.pid}-${Date.now()}`);
    try {
        escreverDuravel({ temporario, destino: caminho, texto: `${JSON.stringify({ ...config, depoisDaHoraH: valor }, null, 2)}\n`, modo: 0o600, sistema }); // 600: tem o tópico privado dos avisos (R543)
    } catch (err) {
        try { unlinkSync(temporario); } catch { /* nunca chegou a existir */ }
        throw new ErroDaOpcao(CODIGOS[/** @type {any} */ (err).code] ?? 'erro-de-escrita');
    }
    if (lerDepoisDaHoraH(caminho) !== valor) throw new ErroDaOpcao('nao-confirmado');
    return valor;
}
