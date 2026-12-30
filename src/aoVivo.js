'use strict';
/**
 * R567 (D500): o canal ao vivo. O processo que fala com o site (a inscrição, a procura de vagas, as leituras) escreve em `ao-vivo.json` o que está a ver:
 * o tempo de cada resposta, os pedidos e as recusas, o ritmo, as vagas de cada turma, a etapa de cada cadeira e os últimos acontecimentos. A CLI só o lê.
 *
 * Três regras. Nunca pede nada ao site: ouve as páginas que já se abriram. Nunca atrasa a gravação: as mudanças juntam-se em memória e o ficheiro
 * escreve-se fora do caminho, poucas vezes por segundo. E nunca lança: um disco cheio perde o desenho, não a inscrição.
 * Só saem campos conhecidos: nem endereços, nem texto das páginas, nem nada da conta.
 */
const fs = require('node:fs');
const path = require('node:path');
const { caminhoDoPerfil } = require('./config');

const SITE = 'inforestudante.uc.pt';

const VERSAO = 1;
/** R578 (D512): cada escrita leva cerca de 0,1 ms, e o ecrã mostra a resposta logo a seguir. */
const INTERVALO_MS = 50;
/** Com a corrida calada, o ficheiro volta a escrever-se a este ritmo, para se ver que continua viva. */
const PULSO_MS = 1000;
const MAX_AMOSTRAS = 120, MAX_ACONTECIMENTOS = 80, MAX_CADEIRAS = 40, MAX_TURMAS = 60, MAX_TEXTO = 160;
/** As vagas leem-se da página um pouco depois: à hora H, primeiro grava-se. */
const VAGAS_DEPOIS_DE_GRAVAR_MS = 250;
const HERDAR_ATE_MS = 24 * 60 * 60_000;
const DESISTIR_DEPOIS_DE = 5;
const ETAPAS = Object.freeze(['fila', 'lista', 'abrir', 'fechada', 'marcar', 'gravar', 'confirmar', 'confirmada', 'simulada', 'incerta', 'falhada', 'sem-vaga']);
const RECUSAS = new Set([429, 502, 503, 504]);
/** R594 (D532): o que se mede em cada corrida: da abertura à primeira página, cada etapa, e o intervalo entre duas cadeiras. */
const PASSOS = Object.freeze(['inicio', 'abrir', 'marcar', 'gravar', 'confirmar', 'entre']), ACABOU = new Set(['confirmada', 'simulada']);
/** O ensaio abre as páginas como a inscrição, mas marca as caixas de outra maneira: só a abertura serve de medida. */
const PASSOS_DO_ENSAIO = Object.freeze(['abrir']);
/** Um intervalo maior do que isto não é trabalho: é uma espera (a página por abrir, o servidor a pedir calma). */
const PASSO_MAXIMO_MS = 60_000;
const COM_TEMPO = new Set(['document', 'xhr', 'fetch']);

/** @param {Record<string, string | undefined>} [env] */
function caminhoAoVivo(env = process.env) {
    return path.resolve(env.AO_VIVO_PATH || caminhoDoPerfil('ao-vivo.json', env) || 'ao-vivo.json');
}

/** @param {unknown} v */
const texto = v => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ').trim().slice(0, MAX_TEXTO) : undefined);
/** @param {unknown} v */
const numero = v => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
/** @param {Record<string, any>} o */
const semVazios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/**
 * @typedef {{ em: string, ms: number, estado: number }} Amostra
 * @typedef {{ nome: string, etapa: string, desde: string, turma?: string, motivo?: string, tempos: Record<string, string> }} CadeiraAoVivo
 * @typedef {{ em: string, tipo: string, cadeira?: string, turma?: string, texto?: string }} Acontecimento
 * @typedef {{ nome: string, em: string, turmas: Record<string, { vagas: number | null, estado: string }> }} VagasDaCadeira
 * @typedef {{ pedidos: number, recusados: number, falhados: number, ultimaMs?: number, ultimoEstado?: number, medianaMs?: number, minimaMs?: number, maximaMs?: number,
 *   ritmo: 'maximo' | 'abrandado' | 'pausa', pausaMs: number, paginas: number, amostras: Amostra[] }} Ligacao
 * @typedef {{ em: string, cadeiras: number, ensaio: boolean, medianaMs?: number, etapas: Record<string, { ms: number, respostas: number }> }} Passos a duração média de cada etapa na última corrida que a mediu; `respostas`: a parte passada à espera do site
 * @typedef {{ versao: number, pid: number | null, origem: string, modo?: string, ensaio: boolean, emCurso: boolean, inicioEm?: string, atualizadoEm?: string, ronda: number, alvoEm?: string, proximaEm?: string,
 *   ligacao: Ligacao, cadeiras: CadeiraAoVivo[], vagas: Record<string, VagasDaCadeira>, acontecimentos: Acontecimento[], passos?: Passos, passosAntes?: Passos, medianaNaAbertura?: number }} AoVivo `passosAntes`: as medidas que havia antes desta corrida; `medianaNaAbertura`: a resposta do site quando a primeira cadeira começou
 */

/** @param {string} destino @param {string} conteudo @param {number} pid */
function escreverFicheiro(destino, conteudo, pid) {
    const temporario = `${destino}.${pid}.tmp`;
    try {
        fs.writeFileSync(temporario, conteudo, { mode: 0o600 });
        fs.renameSync(temporario, destino);
    } catch (erro) {
        try { fs.rmSync(temporario, { force: true }); } catch { /* fica o primeiro erro */ }
        throw erro;
    }
}

/** As medidas das etapas, só com o que se conhece; sem nenhuma, nada. @param {any} p @returns {Passos | undefined} */
function passosLimpos(p) {
    const etapas = Object.fromEntries(PASSOS.flatMap(nome => {
        const ms = numero(p?.etapas?.[nome]?.ms);
        return ms === undefined || ms < 0 || ms > PASSO_MAXIMO_MS ? [] : [[nome, { ms, respostas: Math.min(ms, Math.max(0, numero(p.etapas[nome].respostas) ?? 0)) }]];
    }));
    return Object.keys(etapas).length ? { em: texto(p.em) ?? '', cadeiras: numero(p.cadeiras) ?? 0, ensaio: p.ensaio === true, medianaMs: numero(p.medianaMs), etapas } : undefined;
}

/** @param {{ ms: number }[]} amostras @returns {number | undefined} */
const medianaDe = amostras => amostras.map(a => a.ms).sort((a, b) => a - b)[Math.floor(amostras.length / 2)];
/**
 * Quanto demorou, em média, cada etapa das cadeiras que chegaram ao fim. @param {{ nome: string, etapa: string, em: number, esperou: number }[]} marcas as mudanças de etapa, por ordem; `esperou`: a soma das respostas do site até aí
 * @param {number | undefined} alvoMs @param {readonly string[]} passos os que esta corrida mede @returns {{ cadeiras: number, etapas: Passos['etapas'] }}
 */
function medirPassos(marcas, alvoMs, passos) {
    const feitas = new Set(marcas.filter(m => ACABOU.has(m.etapa)).map(m => m.nome));
    /** @type {Record<string, { ms: number, respostas: number, vezes: number }>} */
    const somas = {};
    const juntar = (/** @type {string} */ passo, /** @type {number} */ ms, /** @type {number} */ respostas) => {
        if (ms < 0 || ms > PASSO_MAXIMO_MS) return;
        const s = somas[passo] ??= { ms: 0, respostas: 0, vezes: 0 };
        s.ms += ms; s.respostas += Math.min(ms, respostas); s.vezes++;
    };
    marcas.forEach((m, i) => {
        const seguinte = marcas.slice(i + 1).find(x => x.nome === m.nome), depois = marcas[i + 1];
        if (feitas.has(m.nome) && seguinte && PASSOS.includes(m.etapa)) juntar(m.etapa, seguinte.em - m.em, seguinte.esperou - m.esperou);
        if (ACABOU.has(m.etapa) && depois?.etapa === 'abrir') juntar('entre', depois.em - m.em, depois.esperou - m.esperou);
    });
    const primeira = marcas.find(m => m.etapa === 'abrir' && feitas.has(m.nome));
    if (primeira && alvoMs) juntar('inicio', primeira.em - alvoMs, 0); // antes da abertura já se esperou por muitas respostas: não se sabe quais são deste intervalo
    return { cadeiras: feitas.size, etapas: Object.fromEntries(passos.filter(p => somas[p]).map(p => [p, { ms: Math.round(somas[p].ms / somas[p].vezes), respostas: Math.round(somas[p].respostas / somas[p].vezes) }])) };
}

/** O que está no ficheiro, com a forma certa, ou `null`. Nunca lança. @param {string} [caminho] @returns {AoVivo | null} */
function lerAoVivo(caminho = caminhoAoVivo()) {
    /** @type {any} */
    let a;
    try { a = JSON.parse(fs.readFileSync(caminho, 'utf8')); } catch { return null; }
    if (!a || typeof a !== 'object' || a.versao !== VERSAO) return null;
    const lista = (/** @type {unknown} */ v) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
    const l = a.ligacao && typeof a.ligacao === 'object' ? a.ligacao : {};
    /** @type {Record<string, VagasDaCadeira>} */
    const vagas = {};
    for (const [codigo, v] of Object.entries(a.vagas && typeof a.vagas === 'object' ? a.vagas : {})) {
        if (!v || typeof v !== 'object' || !texto(v.nome) || !v.turmas || typeof v.turmas !== 'object') continue;
        vagas[codigo] = {
            nome: String(texto(v.nome)), em: String(texto(v.em) ?? ''),
            turmas: Object.fromEntries(Object.entries(v.turmas).slice(0, MAX_TURMAS).map(([t, d]) => [t, { vagas: numero(d?.vagas) ?? null, estado: texto(d?.estado) ?? '' }]))
        };
    }
    return {
        versao: VERSAO, pid: Number.isInteger(a.pid) ? a.pid : null, origem: texto(a.origem) ?? '', modo: a.modo === 'simulacao' || a.modo === 'gravacao' ? a.modo : undefined,
        ensaio: a.ensaio === true, emCurso: a.emCurso === true, inicioEm: texto(a.inicioEm), atualizadoEm: texto(a.atualizadoEm), ronda: numero(a.ronda) ?? 0, alvoEm: texto(a.alvoEm), proximaEm: texto(a.proximaEm),
        ligacao: {
            pedidos: numero(l.pedidos) ?? 0, recusados: numero(l.recusados) ?? 0, falhados: numero(l.falhados) ?? 0, paginas: numero(l.paginas) ?? 0,
            ultimaMs: numero(l.ultimaMs), ultimoEstado: numero(l.ultimoEstado), medianaMs: numero(l.medianaMs), minimaMs: numero(l.minimaMs), maximaMs: numero(l.maximaMs),
            ritmo: ['maximo', 'abrandado', 'pausa'].includes(l.ritmo) ? l.ritmo : 'maximo', pausaMs: numero(l.pausaMs) ?? 0,
            amostras: lista(l.amostras).filter(x => numero(x.ms) !== undefined).slice(-MAX_AMOSTRAS).map(x => ({ em: String(texto(x.em) ?? ''), ms: x.ms, estado: numero(x.estado) ?? 0 }))
        },
        cadeiras: lista(a.cadeiras).filter(c => texto(c.nome) && ETAPAS.includes(c.etapa)).slice(0, MAX_CADEIRAS).map(c => /** @type {CadeiraAoVivo} */ (semVazios({
            nome: texto(c.nome), etapa: c.etapa, desde: texto(c.desde) ?? '', turma: texto(c.turma), motivo: texto(c.motivo),
            tempos: Object.fromEntries(Object.entries(c.tempos && typeof c.tempos === 'object' ? c.tempos : {}).filter(([e]) => ETAPAS.includes(e)).map(([e, em]) => [e, texto(em) ?? '']))
        }))),
        vagas, passos: passosLimpos(a.passos), passosAntes: passosLimpos(a.passosAntes), medianaNaAbertura: numero(a.medianaNaAbertura),
        acontecimentos: lista(a.acontecimentos).filter(x => texto(x.tipo)).slice(-MAX_ACONTECIMENTOS).map(x => /** @type {Acontecimento} */ (semVazios({ em: texto(x.em) ?? '', tipo: texto(x.tipo), cadeira: texto(x.cadeira), turma: texto(x.turma), texto: texto(x.texto) })))
    };
}

/**
 * @param {{ caminho?: string, agora?: () => number, intervaloMs?: number, pid?: number, escrever?: (destino: string, conteudo: string, pid: number) => void }} [opcoes]
 */
function criarAoVivo({ caminho, agora = Date.now, intervaloMs = INTERVALO_MS, pid = process.pid, escrever = escreverFicheiro } = {}) {
    /** @type {AoVivo | null} */
    let dados = null;
    let destino = '';
    let casa = '';
    let falhas = 0;
    let vagasDepoisMs = 0;
    /** @type {NodeJS.Timeout | null} */
    let marcada = null;
    /** @type {NodeJS.Timeout | undefined} */
    let pulso;
    /** @type {{ faltaMs: () => number, pausaMs: () => number } | null} */
    let ritmo = null;
    /** As mudanças de etapa desta corrida, e quanto tempo já se esperou pelo site (R594). @type {{ nome: string, etapa: string, em: number, esperou: number }[]} */
    let marcas = [];
    let esperou = 0;
    /** @type {WeakMap<object, number>} */
    const inicios = new WeakMap();
    const hora = () => new Date(agora()).toISOString();

    /** Nada daqui pode chegar a quem inscreve. @template {any[]} A @param {(...a: A) => void} fazer @returns {(...a: A) => void} */
    const semLancar = fazer => (...a) => { try { if (dados) fazer(...a); } catch { /* perde-se o desenho, não a inscrição */ } };

    const guardar = () => {
        marcada = null;
        if (!dados || falhas >= DESISTIR_DEPOIS_DE) return;
        const { ligacao } = dados;
        const tempos = ligacao.amostras.map(a => a.ms).sort((a, b) => a - b);
        if (tempos.length) Object.assign(ligacao, { ultimaMs: ligacao.amostras.at(-1)?.ms, medianaMs: tempos[Math.floor(tempos.length / 2)], minimaMs: tempos[0], maximaMs: tempos.at(-1) });
        const falta = ritmo?.faltaMs() ?? 0;
        ligacao.pausaMs = Math.round(Math.max(falta, ritmo?.pausaMs() ?? 0));
        ligacao.ritmo = falta > 0 ? 'pausa' : ligacao.pausaMs > 0 ? 'abrandado' : 'maximo';
        dados.atualizadoEm = hora();
        try { escrever(destino, JSON.stringify(dados), pid); falhas = 0; } catch { falhas++; }
    };
    const marcar = () => { if (!marcada) { marcada = setTimeout(guardar, intervaloMs); marcada.unref(); } };

    const acontecimento = semLancar((/** @type {string} */ tipo, /** @type {{ cadeira?: string, turma?: string, texto?: string }} */ mais = {}) => {
        const d = /** @type {AoVivo} */ (dados);
        d.acontecimentos = [...d.acontecimentos, /** @type {Acontecimento} */ (semVazios({ em: hora(), tipo: texto(tipo), cadeira: texto(mais.cadeira), turma: texto(mais.turma), texto: texto(mais.texto) }))].slice(-MAX_ACONTECIMENTOS);
        marcar();
    });

    /** As vagas da página de uma cadeira que o sniper já abriu. @param {string} html */
    const verVagas = html => {
        if (!dados || !html.includes('name="visibilidade"')) return;
        const cabeca = require('./retrato').cabecalhoDaPagina(html);
        if (!cabeca) return;
        const { turmas } = require('./turmasDaPagina').lerTurmasDaPagina(html);
        if (!turmas.length) return;
        const antes = dados.vagas[cabeca.codigo]?.turmas ?? {};
        dados.vagas[cabeca.codigo] = { nome: String(texto(cabeca.nome)), em: hora(), turmas: Object.fromEntries(turmas.slice(0, MAX_TURMAS).map((/** @type {any} */ t) => [t.codigo, { vagas: t.vagas, estado: t.estado }])) };
        for (const t of turmas) if (antes[t.codigo] && antes[t.codigo].vagas !== t.vagas) acontecimento('vagas', { cadeira: cabeca.nome, turma: t.codigo, texto: `${antes[t.codigo].vagas ?? '?'} → ${t.vagas ?? '?'}` });
        marcar();
    };

    const canal = {
        /** Começa uma corrida nova. As últimas respostas e vagas ficam; as etapas e os contadores começam do zero. */
        comecar(/** @type {{ origem: string, modo?: 'simulacao' | 'gravacao', cadeiras?: string[], alvoMs?: number, baseUrl?: string, ritmo?: { faltaMs: () => number, pausaMs: () => number } | null, grava?: boolean }} */ p) {
            try {
                clearInterval(pulso);
                destino = caminho ?? caminhoAoVivo();
                casa = new URL(p.baseUrl || process.env.MOCK_BASE_URL || `https://${SITE}`).host;
                ritmo = p.ritmo ?? null;
                falhas = 0; marcas = []; esperou = 0;
                vagasDepoisMs = p.grava ? VAGAS_DEPOIS_DE_GRAVAR_MS : 0;
                const ensaio = casa !== SITE; // o simulador, ou um ensaio: o que lá se vê não se mistura com o do site
                const lido = lerAoVivo(destino);
                const antes = lido?.ensaio === ensaio ? lido : null;
                const recente = antes && agora() - Date.parse(antes.atualizadoEm ?? '') < HERDAR_ATE_MS;
                dados = {
                    versao: VERSAO, pid, origem: texto(p.origem) ?? '', modo: p.modo, ensaio, emCurso: true, inicioEm: hora(), ronda: 0,
                    ...(p.alvoMs && Number.isFinite(p.alvoMs) ? { alvoEm: new Date(p.alvoMs).toISOString() } : {}),
                    ligacao: { pedidos: 0, recusados: 0, falhados: 0, paginas: 0, ritmo: 'maximo', pausaMs: 0, amostras: recente ? antes.ligacao.amostras : [] },
                    cadeiras: (p.cadeiras ?? []).slice(0, MAX_CADEIRAS).map(nome => ({ nome: String(texto(nome)), etapa: 'fila', desde: hora(), tempos: {} })),
                    ...(lido?.passos ? { passos: lido.passos } : {}), vagas: antes?.vagas ?? {}, acontecimentos: recente ? antes.acontecimentos : []
                };
                acontecimento('comecou', { texto: dados.origem });
                pulso = setInterval(marcar, PULSO_MS);
                pulso.unref();
            } catch { dados = null; }
        },
        /** Passa a ouvir esta página. Só ouve: não pede nada nem muda nenhum pedido. */
        ligar: semLancar((/** @type {any} */ page) => {
            const d = /** @type {AoVivo} */ (dados);
            const daCasa = (/** @type {any} */ pedido) => { try { return new URL(pedido.url()).host === casa; } catch { return false; } };
            d.ligacao.paginas++;
            page.on('request', (/** @type {any} */ pedido) => { inicios.set(pedido, agora()); });
            page.on('requestfailed', semLancar((/** @type {any} */ pedido) => { if (daCasa(pedido)) { /** @type {AoVivo} */ (dados).ligacao.pedidos++; /** @type {AoVivo} */ (dados).ligacao.falhados++; marcar(); } }));
            page.on('response', semLancar((/** @type {any} */ resposta) => {
                const pedido = resposta.request();
                if (!daCasa(pedido)) return;
                const { ligacao } = /** @type {AoVivo} */ (dados);
                const estado = resposta.status(), inicio = inicios.get(pedido), tipo = pedido.resourceType();
                ligacao.pedidos++;
                if (COM_TEMPO.has(tipo)) ligacao.ultimoEstado = estado; // o de uma página ou de um pedido, não o de um estilo
                if (RECUSAS.has(estado)) ligacao.recusados++;
                if (COM_TEMPO.has(tipo) && inicio !== undefined) ligacao.amostras = [...ligacao.amostras, { em: hora(), ms: Math.max(0, Math.round(agora() - inicio)), estado }].slice(-MAX_AMOSTRAS);
                if (COM_TEMPO.has(tipo) && inicio !== undefined) esperou += Math.max(0, agora() - inicio);
                if (tipo === 'document' && estado === 200) {
                    const ler = () => { Promise.resolve(resposta.text()).then((/** @type {string} */ html) => semLancar(() => verVagas(String(html)))()).catch(() => { /* a página já mudou */ }); };
                    if (vagasDepoisMs) setTimeout(ler, vagasDepoisMs).unref(); else ler();
                }
                marcar();
            }));
        }),
        /** A etapa em que está uma cadeira. Repetida, não conta outra vez. */
        etapa: semLancar((/** @type {string} */ nome, /** @type {string} */ etapa, /** @type {{ turma?: string | null, motivo?: string }} */ mais = {}) => {
            const d = /** @type {AoVivo} */ (dados);
            const limpo = texto(nome);
            if (!limpo || !ETAPAS.includes(etapa)) return;
            let c = d.cadeiras.find(x => x.nome === limpo);
            if (!c) { if (d.cadeiras.length >= MAX_CADEIRAS) return; d.cadeiras.push(c = { nome: limpo, etapa: '', desde: '', tempos: {} }); }
            const turma = texto(mais.turma ?? undefined);
            const mudou = c.etapa !== etapa || (turma !== undefined && c.turma !== turma);
            if (turma !== undefined) c.turma = turma;
            const motivo = texto(mais.motivo);
            if (motivo) c.motivo = motivo; else if (mudou) delete c.motivo;
            if (!mudou) return;
            Object.assign(c, { etapa, desde: hora() });
            c.tempos[etapa] = c.desde;
            marcas.push({ nome: limpo, etapa, em: agora(), esperou });
            if (etapa === 'abrir' && d.medianaNaAbertura === undefined) d.medianaNaAbertura = medianaDe(d.ligacao.amostras);
            if (etapa !== 'lista' && etapa !== 'fechada') acontecimento(etapa, { cadeira: limpo, turma: c.turma, texto: motivo });
            marcar();
        }),
        ronda: semLancar(() => { const d = /** @type {AoVivo} */ (dados); d.ronda++; delete d.proximaEm; marcar(); }),
        /** Quando se volta a olhar para o site. */
        proxima: semLancar((/** @type {number} */ daquiAMs) => { /** @type {AoVivo} */ (dados).proximaEm = new Date(agora() + daquiAMs).toISOString(); marcar(); }),
        acontecimento,
        /** Acaba a corrida e escreve já o que faltava. */
        terminar() {
            clearInterval(pulso);
            if (marcada) clearTimeout(marcada);
            if (!dados) return;
            dados.emCurso = false;
            try {
                const { cadeiras, etapas } = medirPassos(marcas, Date.parse(dados.alvoEm ?? '') || undefined, dados.origem === 'ensaio' ? PASSOS_DO_ENSAIO : PASSOS), passosAntes = dados.passos;
                if (cadeiras) Object.assign(dados, { passos: { em: hora(), cadeiras, ensaio: dados.ensaio, medianaMs: medianaDe(dados.ligacao.amostras), etapas: { ...passosAntes?.etapas, ...etapas } }, ...(passosAntes ? { passosAntes } : {}) });
            } catch { /* fica o que já estava medido */ }
            try { guardar(); } catch { /* fica o que lá estava */ }
            dados = null;
        }
    };
    return canal;
}

/** O deste processo: há uma corrida de cada vez (regra 5). Sem `comecar`, não faz nada. */
const vivo = criarAoVivo();

/**
 * Para quem abre uma página só para ler: começa, ouve-a e acaba quando ela fechar.
 * @template T @param {T} page @param {string} origem @param {{ cadeiras?: string[], baseUrl?: string }} [mais] @returns {T}
 */
function acompanhar(page, origem, mais = {}) {
    vivo.comecar({ origem, ...mais });
    vivo.ligar(page);
    try { /** @type {any} */ (page).once('close', () => vivo.terminar()); } catch { /* uma página de teste */ }
    return page;
}

module.exports = { INTERVALO_MS, criarAoVivo, lerAoVivo, caminhoAoVivo, acompanhar, vivo, ETAPAS };
