'use strict';
/**
 * P5 (C3.11, `docs/DESIGN-iA.md`): a prontidão do dia D. Junta o que as outras ferramentas já medem num semáforo por item, com o que fazer
 * se não estiver verde, e num veredicto. Pura: recebe resultados já obtidos e não abre o site, não lê ficheiros nem corre nada.
 *
 * Estados: `verde`, `amarelo` (avisa, não impede), `vermelho` (impede) e `por-ver` (ninguém mediu: nunca conta como verde).
 * Veredicto: `no-go` com qualquer vermelho; senão `incompleto` com qualquer por-ver; senão `go` (com `avisos` amarelos, se os houver).
 * Os detalhes só levam estados e nomes de verificações, nunca valores de credenciais.
 *
 * @typedef {{ id: string, titulo: string, estado: 'verde' | 'amarelo' | 'vermelho' | 'por-ver', detalhe: string, fazer: string }} ItemDeProntidao
 */

const { contar } = require('./plural');
const LIMITE_AMARELO_MS = 1000;
const LIMITE_VERMELHO_MS = 5000;

/** @returns {ItemDeProntidao} */
const item = (/** @type {string} */ id, /** @type {string} */ titulo, /** @type {ItemDeProntidao['estado']} */ estado, /** @type {string} */ detalhe, /** @type {string} */ fazer = '') => ({ id, titulo, estado, detalhe, fazer });
const porVer = (/** @type {string} */ id, /** @type {string} */ titulo, /** @type {string} */ fazer) => item(id, titulo, 'por-ver', 'ainda não foi visto', fazer);

/** D275: a idade de uma medida, em palavras («menos de 1 hora», «5 horas», «3 dias»). */
function idadeEmPalavras(/** @type {number} */ ms) {
    const horas = Math.floor(ms / 3600e3);
    if (horas < 1) return 'menos de 1 hora';
    if (horas < 48) return `${horas} ${horas === 1 ? 'hora' : 'horas'}`;
    return `${Math.floor(horas / 24)} dias`;
}

/**
 * D273, D275: só a sessão, as cadeias, os alertas e a proposta vêm de medidas guardadas, e só essas levam data no detalhe. Uma medida recente diz
 * «medido há X»; uma que passou das 24 h continua por ver, mas diz há quanto tempo foi a última. A data nunca muda o estado.
 * @param {ItemDeProntidao[]} itens
 * @param {{ agora: Date, recentes?: Record<string, string>, antigas?: Record<string, string> } | undefined} datas
 */
function comDatas(itens, datas) {
    if (!datas?.agora) return itens;
    const idade = (/** @type {string} */ iso) => idadeEmPalavras(datas.agora.getTime() - Date.parse(iso));
    return itens.map(i => {
        const recente = datas.recentes?.[i.id], antiga = datas.antigas?.[i.id];
        if (recente && i.estado !== 'por-ver') return { ...i, detalhe: `${i.detalhe} (medido há ${idade(recente)})` };
        if (antiga && i.estado === 'por-ver') return { ...i, detalhe: `a última medida é de há ${idade(antiga)}, mais de 24 h` };
        return i;
    });
}

/**
 * @param {{ ambiente?: { utilizador: boolean, password: boolean }, host?: { ok: boolean, verificacoes: { nome: string, ok: boolean, detalhe: string }[] },
 *   relogio?: { sincronizado: boolean, offsetMs: number, motivo?: string }, sessao?: { valida: boolean }, cadeias?: { seguro: boolean, combinacoes: any[], contraInscritas: any[], semAulas: any[] },
 *   alertas?: { canal: string, ok: boolean }[], proposta?: { bate: boolean | null },
 *   datas?: { agora: Date, recentes?: Record<string, string>, antigas?: Record<string, string> } }} entradas
 */
function avaliarProntidao(entradas = {}) {
    const { ambiente, host, relogio, sessao, cadeias, alertas, proposta } = entradas;
    /** @type {ItemDeProntidao[]} */
    let itens = [];

    if (!ambiente) itens.push(porVer('ambiente', 'Credenciais', 'corre `npm run preflight`'));
    else {
        const falta = [!ambiente.utilizador && 'utilizador', !ambiente.password && 'palavra-passe'].filter(Boolean);
        itens.push(falta.length === 0 ? item('ambiente', 'Credenciais', 'verde', 'utilizador e palavra-passe definidos')
            : item('ambiente', 'Credenciais', 'vermelho', `falta: ${falta.join(', ')}`, 'preenche-as no `.env` (tecla `c` na CLI)'));
    }

    if (!host) itens.push(porVer('host', 'Computador', 'corre `npm run diagnostico-host`'));
    else {
        const mal = host.verificacoes.filter(v => !v.ok);
        itens.push(mal.length === 0 ? item('host', 'Computador', 'verde', 'corrente, rede, disco e sono em ordem')
            : item('host', 'Computador', 'vermelho', mal.map(v => `${v.nome}: ${v.detalhe}`).join('; '), 'resolve o que está em falta antes da abertura'));
    }

    if (!relogio) itens.push(porVer('relogio', 'Relógio', 'corre `npm run prontidao` com rede'));
    else if (!relogio.sincronizado) itens.push(item('relogio', 'Relógio', 'amarelo', `não foi possível comparar com o servidor${relogio.motivo ? ` (${relogio.motivo})` : ''}`, 'repete com rede; sem isto a hora H fica pelo relógio do computador'));
    else {
        const desvio = Math.abs(relogio.offsetMs);
        const estado = desvio >= LIMITE_VERMELHO_MS ? 'vermelho' : desvio >= LIMITE_AMARELO_MS ? 'amarelo' : 'verde';
        itens.push(item('relogio', 'Relógio', estado, `desvio de ${Math.round(relogio.offsetMs)} ms em relação ao servidor`, estado === 'verde' ? '' : 'sincroniza o relógio do sistema'));
    }

    if (!sessao) itens.push(porVer('sessao', 'Sessão', 'corre `npm run login-manual` ou o preflight com login'));
    else itens.push(sessao.valida ? item('sessao', 'Sessão', 'verde', 'a sessão da conta está válida') : item('sessao', 'Sessão', 'vermelho', 'a sessão expirou ou não existe', 'faz o login (`npm run login-manual`)'));

    if (!cadeias) itens.push(porVer('cadeias', 'Cadeias de recurso', 'corre `npm run verificar`'));
    else {
        const n = cadeias.combinacoes.length + cadeias.contraInscritas.length + cadeias.semAulas.length;
        itens.push(cadeias.seguro ? item('cadeias', 'Cadeias de recurso', 'verde', 'nenhuma combinação possível tem sobreposições')
            : item('cadeias', 'Cadeias de recurso', 'vermelho', `${contar(n, 'combinação', 'combinações')} com risco ou por verificar`, 'corre `npm run verificar` e reordena ou troca as opções'));
    }

    if (!alertas) itens.push(porVer('alertas', 'Alertas', 'testa o canal (`npm run preflight -- --ntfy` ou `--email`)'));
    else if (alertas.length === 0) itens.push(item('alertas', 'Alertas', 'amarelo', 'nenhum canal testado', 'testa um canal; sem ele não sabes se algo falhar'));
    else if (alertas.some(a => a.ok)) itens.push(item('alertas', 'Alertas', 'verde', `a funcionar: ${alertas.filter(a => a.ok).map(a => a.canal).join(', ')}`));
    else itens.push(item('alertas', 'Alertas', 'vermelho', `a falhar: ${alertas.map(a => a.canal).join(', ')}`, 'corrige o canal e testa de novo'));

    if (!proposta || proposta.bate === null || proposta.bate === undefined) itens.push(porVer('proposta', 'Proposta confirmada', 'corre `npm run ler-plataforma` e compara com a proposta'));
    else itens.push(proposta.bate ? item('proposta', 'Proposta confirmada', 'verde', 'bate com a leitura mais recente da plataforma')
        : item('proposta', 'Proposta confirmada', 'vermelho', 'a plataforma mudou desde que a proposta foi confirmada', 'corre o autopiloto outra vez'));

    itens = comDatas(itens, entradas.datas);
    const avisos = itens.filter(i => i.estado === 'amarelo').length;
    /** @type {'go' | 'no-go' | 'incompleto'} */
    const veredicto = itens.some(i => i.estado === 'vermelho') ? 'no-go' : itens.some(i => i.estado === 'por-ver') ? 'incompleto' : 'go';
    return { veredicto, avisos, itens };
}

module.exports = { avaliarProntidao, LIMITE_AMARELO_MS, LIMITE_VERMELHO_MS };
