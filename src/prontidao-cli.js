'use strict';
/**
 * P5b (C3.11): `npm run prontidao`. Recolhe só o que se mede sem a conta (credenciais, computador, relógio do servidor) e mostra a vista da P5a.
 * Não faz login, não abre a lista de inscrições e não grava nada. Sessão, cadeias de recurso, alertas e proposta ficam «por ver» com o
 * comando que os mede (guardar esses resultados para esta vista é trabalho seguinte). Só pede a hora ao servidor (HEAD), como o preflight.
 */
const { avaliarProntidao } = require('./prontidao');

/**
 * @param {{ env?: Record<string, string | undefined>, sincronizar?: () => Promise<{ sincronizado: boolean, offsetMs: number, motivo?: string }>,
 *   inspecionar?: (o: { redeOk: boolean }) => { ok: boolean, verificacoes: { nome: string, ok: boolean, detalhe: string }[] } }} [dep]
 */
async function reunirEntradas({ env = process.env, sincronizar, inspecionar } = {}) {
    /** @type {{ ambiente?: any, host?: any, relogio?: any }} */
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
    return entradas;
}

const SINAL = { verde: '✓', amarelo: '!', vermelho: '✗', 'por-ver': '?' };
const VEREDICTO = { go: 'GO', 'no-go': 'NO-GO', incompleto: 'INCOMPLETO' };

/** @param {{ veredicto: 'go' | 'no-go' | 'incompleto', avisos: number, itens: { titulo: string, estado: keyof typeof SINAL, detalhe: string, fazer: string }[] }} r */
function formatarProntidao(r) {
    const cab = r.veredicto === 'go' ? `${VEREDICTO.go}${r.avisos ? ` (${r.avisos} aviso(s))` : ''}`
        : r.veredicto === 'no-go' ? `${VEREDICTO['no-go']}: há itens a impedir a inscrição`
            : `${VEREDICTO.incompleto}: faltam itens por ver, não se pode dizer que está tudo pronto`;
    const linhas = [`Prontidão do dia D: ${cab}`, ''];
    for (const i of r.itens) {
        linhas.push(`${SINAL[i.estado]} ${i.titulo}: ${i.detalhe}`);
        if (i.estado !== 'verde' && i.fazer) linhas.push(`    → ${i.fazer}`);
    }
    return linhas.join('\n');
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

module.exports = { reunirEntradas, formatarProntidao, codigoDeSaida, correr };
