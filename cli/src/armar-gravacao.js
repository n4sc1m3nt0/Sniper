// A6-2a (D209, D318, D328 a D332): o núcleo puro da fase em que o iA pede o «sim» para gravar a sério. Sem ecrã e sem ligar a nada: quando a fase existe, as linhas do pedido,
// uma frase fixa por código de erro e o leitor da conta. Quem escreve `DRY_RUN=false` continua a ser só `escreverModoGravacaoReal` (`escrever-env.js`); isto não escreve nada.
// D331 (exceção à D106): o `lerConta` devolve o utilizador do `.env`, só para o ecrã o mostrar no pedido; a palavra-passe lê-se aqui dentro e nunca sai.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { automacaoLigada } from './automacao.js';

const preenchida = valor => typeof valor === 'string' && valor.trim().length > 0;
const MAXIMO_DA_LINHA = 80;
const MAXIMO_DE_UCS = 5;
/** O texto que vem do `.env` ou do site: sem caracteres de controlo e cortado, para caber numa linha. */
const limpo = (texto, maximo) => String(texto).replace(/[\u0000-\u001F\u007F-\u009F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maximo);

/** D332: a automação está resolvida quando não há automação neste computador, quando já está ligada ou quando acabou de se instalar bem. Por instalar, a instalar ou falhada, não. */
const automacaoResolvida = auto => {
    if (!auto?.dados?.plano?.ok) return true;
    if (auto.aCorrer) return false;
    if (auto.resultado) return auto.resultado.ok === true;
    return automacaoLigada(auto.dados.estado);
};

/**
 * Quando a fase de armar existe (D329, D332): no ecrã «feito», com o config escrito, a simulação (`DRY_RUN=true`) escrita no `.env` (à chegada ou nesta sessão), a automação resolvida,
 * a hora H e a conta à vista e nada armado ainda (um resultado, bom ou mau, fecha a fase). Um modo por resolver ou já a gravar a sério não a abre.
 * @param {{ fase?: string, aplicado?: { escrito?: boolean } | null, modoEnv?: string | null, modoFeito?: { mudou?: boolean, erro?: string } | null, auto?: any, proposta?: { horaH?: string | null } | null, conta?: { utilizador?: string | null } | null, armado?: unknown }} f
 */
export function armarPorPedir(f) {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return false;
    const simulacaoEscrita = f.modoEnv === 'simulacao-escrita' || (Boolean(f.modoEnv) && f.modoEnv !== 'gravacao' && Boolean(f.modoFeito) && !f.modoFeito.erro);
    return f.fase === 'feito' && Boolean(f.aplicado?.escrito) && simulacaoEscrita && automacaoResolvida(f.auto)
        && preenchida(f.proposta?.horaH) && preenchida(f.conta?.utilizador) && !f.armado;
}

/**
 * As linhas do pedido, por ordem: o modo, a hora H (e as horas por UC, poucas), a conta, o que o bot passa a fazer e o pedido do «sim». Só texto fixo e valores já limpos.
 * @param {{ horaH: string, horasPorUc?: { nome: string, hora: string }[], conta: { utilizador: string | null }, automacao: boolean }} p
 * @returns {{ chave: string, texto: string }[]}
 */
export function linhasDoPedido({ horaH, horasPorUc = [], conta, automacao }) {
    const porUc = (Array.isArray(horasPorUc) ? horasPorUc : []).slice(0, MAXIMO_DE_UCS)
        .map((uc, i) => ({ chave: `uc-${i}`, texto: limpo(`  ${limpo(uc?.nome, 50)}: ${limpo(uc?.hora, 20)}`, MAXIMO_DA_LINHA) }));
    return [
        { chave: 'modo', texto: 'Modo: GRAVAÇÃO REAL. O .env passa de DRY_RUN=true (simulação) a DRY_RUN=false.' },
        { chave: 'horaH', texto: limpo(`Hora H: ${limpo(horaH, 30)}`, MAXIMO_DA_LINHA) },
        ...porUc,
        { chave: 'conta', texto: limpo(`Conta: ${limpo(conta?.utilizador, 60)}`, MAXIMO_DA_LINHA) },
        { chave: 'sozinho', texto: automacao
            ? 'O bot grava sozinho na hora H, com o Mac ligado à corrente.'
            : 'A automação do computador não está ligada: o bot só grava a sério se o agendador correr à hora H.' },
        { chave: 'pedido', texto: 'Escreve sim e carrega em Enter para armar. Qualquer outra resposta deixa em simulação.' }
    ];
}

const FRASES_DA_FALHA = {
    'sem-confirmacao': 'Não escrevi nada: faltou o «sim». O .env ficou como estava, em simulação.',
    'sem-env': 'Não encontrei o .env, por isso não armei. Não existe ficheiro para mudar: continua em simulação.',
    'sem-credenciais': 'O .env não tem a conta completa, por isso não armei. O .env ficou como estava, em simulação.',
    'sem-permissao': 'Não tenho permissão para escrever o .env. O .env ficou como estava.',
    'sem-espaco': 'Não há espaço para escrever o .env. O .env ficou como estava.',
    'erro-de-leitura': 'Não consegui ler o .env. O .env ficou como estava.',
    'erro-de-escrita': 'Não consegui escrever o .env. O .env ficou como estava.'
};

/** Uma frase fixa por código; qualquer outra coisa (um código estranho, um motivo bruto, lixo) cai na frase da escrita, nunca entra no texto. */
export function fraseDaFalhaAoArmar(codigo) {
    return Object.hasOwn(FRASES_DA_FALHA, /** @type {any} */ (codigo)) ? FRASES_DA_FALHA[/** @type {keyof typeof FRASES_DA_FALHA} */ (codigo)] : FRASES_DA_FALHA['erro-de-escrita'];
}

/** @param {string} texto o conteúdo do `.env` @returns {{ utilizador: string | null }} só o utilizador; sem palavra-passe preenchida não há conta (a A6-1 recusaria) */
export function contaDoTexto(texto) {
    let ficheiro;
    try { ficheiro = parseEnv(String(texto ?? '')); } catch { return { utilizador: null }; }
    return { utilizador: preenchida(ficheiro.INFORESTUDANTE_USER) && preenchida(ficheiro.INFORESTUDANTE_PASS) ? ficheiro.INFORESTUDANTE_USER.trim() : null };
}

/** Só lê. Sem ficheiro ou ilegível: sem conta, e nunca lança. @param {string} [caminho] */
export function lerConta(caminho = '.env') {
    try { return contaDoTexto(readFileSync(caminho, 'utf8')); } catch { return { utilizador: null }; }
}

/**
 * A6-2b: corre a escrita que arma a gravação real (`armar`, que vem de `entrada.js`) e devolve só o que o ecrã precisa: `{ mudou }` ou `{ erro }` com o código (cortado).
 * Nunca lança e nunca deixa passar a mensagem do erro, que pode trazer o caminho ou o que está no ficheiro.
 * @param {() => { mudou?: boolean }} armar
 * @returns {{ mudou: boolean } | { erro: string }}
 */
export function armarEResultado(armar) {
    try { return { mudou: Boolean(armar()?.mudou) }; } catch (err) { return { erro: String(/** @type {any} */ (err)?.codigo ?? 'erro-de-escrita').slice(0, 40) }; }
}
