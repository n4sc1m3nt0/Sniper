'use strict';
/**
 * P5b (C3.11): `npm run prontidao`. Mede na hora o que se mede sem a conta (credenciais, computador, relógio do servidor) e mostra a vista da P5a.
 * Não faz login, não abre a lista de inscrições e não grava nada. Só pede a hora ao servidor (HEAD), como o preflight.
 * P5c-1 (D270): sessão, cadeias de recurso, alertas e proposta vêm do último resultado guardado em `prontidao.estado.json` (`src/prontidaoEstado.js`);
 * o que ainda não foi medido, ou o ficheiro que não se lê, fica «por ver» com o comando que o mede. As medidas guardadas nunca substituem o que se mede na hora.
 */
const { contar } = require('./plural');
const { avaliarProntidao } = require('./prontidao');

/**
 * @param {{ env?: Record<string, string | undefined>, sincronizar?: () => Promise<{ sincronizado: boolean, offsetMs: number, motivo?: string }>,
 *   inspecionar?: (o: { redeOk: boolean }) => { ok: boolean, verificacoes: { nome: string, ok: boolean, detalhe: string }[] },
 *   lerMedidas?: () => Record<string, any>, raiz?: string, agora?: Date }} [dep]
 */
async function reunirEntradas({ env = process.env, sincronizar, inspecionar, lerMedidas, raiz, agora } = {}) {
    /** @type {{ ambiente?: any, host?: any, relogio?: any, sessao?: any, cadeias?: any, alertas?: any, proposta?: any, datas?: any }} */
    const entradas = {};
    entradas.ambiente = { utilizador: Boolean(env.INFORESTUDANTE_USER?.trim()), password: Boolean(env.INFORESTUDANTE_PASS?.trim()) };
    try {
        entradas.relogio = await (sincronizar ?? (() => require('./relogio').sincronizarRelogioServidor(`${env.MOCK_BASE_URL || 'https://inforestudante.uc.pt'}/nonio/`)))();
    } catch (err) {
        entradas.relogio = { sincronizado: false, offsetMs: 0, motivo: /** @type {Error} */ (err).message };
    }
    try {
        entradas.host = (inspecionar ?? (o => require('./hostGuard').inspecionarHost(o)))({ redeOk: entradas.relogio.sincronizado });
    } catch (_) { /* sem medida: fica por ver, nunca verde */ }
    try {
        const { lerMedidas: lerDoFicheiro, caminhoDasMedidas, medidasParaEntradas, datasDasMedidas } = require('./prontidaoEstado');
        // só sessão, cadeias, alertas e proposta; as quatro medidas da hora (ambiente, host, relógio) não se trocam por uma guardada
        const guardadas = (lerMedidas ?? (() => lerDoFicheiro(caminhoDasMedidas(raiz))))();
        Object.assign(entradas, medidasParaEntradas(guardadas, { agora }));
        const datas = datasDasMedidas(guardadas, { agora }); // D275: as datas só entram no detalhe
        if (Object.keys(datas.recentes).length + Object.keys(datas.antigas).length > 0) entradas.datas = datas;
    } catch (_) { /* ficheiro ilegível: essas medidas ficam por ver, nunca verdes */ }
    return entradas;
}

const SINAL = { verde: '✓', amarelo: '!', vermelho: '✗', 'por-ver': '?' };
const VEREDICTO = { go: 'GO', 'no-go': 'NO-GO', incompleto: 'INCOMPLETO' };

/** @param {{ veredicto: 'go' | 'no-go' | 'incompleto', avisos: number, itens: { titulo: string, estado: keyof typeof SINAL, detalhe: string, fazer: string }[] }} r */
function formatarProntidao(r) {
    const cab = r.veredicto === 'go' ? `${VEREDICTO.go}${r.avisos ? ` (${contar(r.avisos, 'aviso')})` : ''}`
        : r.veredicto === 'no-go' ? `${VEREDICTO['no-go']}: há itens a impedir a inscrição`
            : `${VEREDICTO.incompleto}: faltam itens por ver, não se pode dizer que está tudo pronto`;
    const linhas = [`Prontidão do dia D: ${cab}`, ''];
    for (const i of r.itens) {
        linhas.push(`${SINAL[i.estado]} ${i.titulo}: ${i.detalhe}`);
        if (i.estado !== 'verde' && i.fazer) linhas.push(`    → ${i.fazer}`);
    }
    return linhas.join('\n');
}

/**
 * R526 (item 8): a prontidão em linhas que a CLI do iA lê depois do «sim»: «PRONTIDAO veredicto avisos», «ITEM estado título: detalhe» e,
 * nos itens que não estão verdes, «FAZER passo». Uma linha por campo (o texto não traz quebras).
 * @param {{ veredicto: string, avisos: number, itens: { titulo: string, estado: string, detalhe: string, fazer: string }[] }} r
 */
function linhasDaProntidao(r) {
    const uma = (/** @type {string} */ t) => String(t ?? '').replace(/\s+/g, ' ').trim();
    return [`PRONTIDAO ${r.veredicto} ${r.avisos ?? 0}`, ...r.itens.flatMap(i => [`ITEM ${i.estado} ${uma(i.titulo)}: ${uma(i.detalhe)}`, ...(i.estado !== 'verde' && i.fazer ? [`FAZER ${uma(i.fazer)}`] : [])])];
}

const codigoDeSaida = (/** @type {'go' | 'no-go' | 'incompleto'} */ veredicto) => (veredicto === 'go' ? 0 : veredicto === 'no-go' ? 1 : 2);

/** @param {Parameters<typeof reunirEntradas>[0] & { escrever?: (linha: string) => void }} [dep] */
async function correr({ escrever = console.log, ...dep } = {}) {
    const r = avaliarProntidao(await reunirEntradas(dep));
    escrever(formatarProntidao(r));
    return codigoDeSaida(r.veredicto);
}

if (require.main === module) {
    require('dotenv').config();
    correr().then(c => process.exit(c), err => { console.error('Erro:', err.message); process.exit(1); });
}

module.exports = { reunirEntradas, formatarProntidao, linhasDaProntidao, codigoDeSaida, correr };
