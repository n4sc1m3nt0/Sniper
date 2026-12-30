'use strict';
/**
 * R567 (D500, D501): tudo o que se sabe, num só objeto, para a CLI desenhar: a corrida (o agendador), o canal ao vivo, cada cadeira com as turmas
 * escolhidas, as alternativas, as vagas e a etapa, a semana, as aberturas, as medidas guardadas e a verificação diária. Só leitura, sem rede.
 *
 * Do `config.json` saem só as cadeiras, as turmas e as horas: nunca o tópico das notificações, o email nem outro campo. O que não se sabe fica `null`, e as
 * vagas levam sempre a hora a que foram lidas. Um ficheiro que falta ou não se lê deixa a sua parte vazia; nunca lança.
 */
const fs = require('node:fs');
const path = require('node:path');
const { caminhoConfig, lerJson, momentosPorUC, perfisDaUC, validarConfig } = require('./config');
const { planearCiclos } = require('./ciclos');
const { caminhoEstadoAgendador } = require('./estadoAgendador');
const { caminhoEstadoPadrao } = require('./estado');
const { caminhoAoVivo, lerAoVivo } = require('./aoVivo');
const { pastaDosRetratos, lerUltimoRetrato, maximosDeVagas } = require('./retratosGuardados');
const { siglasDaProposta, linhasDasAulas, linhasDasQueAlternam } = require('./autopiloto');
const { lerVerificacao } = require('./verificacaoDiaria');
const { caminhoDasMedidas, lerMedidas } = require('./prontidaoEstado');
const { faseDe } = require('./maquinaEstados');

/** Um canal que não se escreve há mais disto é de um processo que morreu: ele escreve a cada segundo. */
const VIVO_MS = 5000;

/**
 * @typedef {{ turma: string, tipo: string | null, alternativas: string[], vagas: number | null, vagasEm: string | null, alternativasVagas: Record<string, number | null>, vagasMaximas: Record<string, number>, horario: string | null, sala: string | null, planoB: boolean }} Escolha
 * @typedef {{ nome: string, codigo: string | null, sigla: string, regime: string | null, abertura: string | null, fimInscricoes: string | null, escolhas: Escolha[],
 *   fase: string, simulada: boolean, turma: string | null, motivo: string | null, atualizadoEm: string | null, etapa: string | null, etapaDesde: string | null, tempos: Record<string, string> }} CadeiraDoPainel
 * @typedef {{ dia: string, inicio: string, fim: string, fixa: boolean, rotulo: string }} AulaDoPainel
 * @typedef {{ em: string, agendador: any | null, aoVivo: (import('./aoVivo').AoVivo & { ativo: boolean }) | null, cadeiras: CadeiraDoPainel[],
 *   semana: { aulas: AulaDoPainel[], alternam: { dia: string, a: string, b: string }[], semHorario: string[] }, aberturas: { em: string, cadeiras: string[] | null }[],
 *   leitura: { em: string, cadeiras: number, turmas: number } | null, verificacaoDiaria: ReturnType<typeof lerVerificacao> | null, medidas: Record<string, any>, configuracao: 'ok' | 'em-falta' | 'invalida' }} Painel
 */

/** Lê outra vez só quando o ficheiro muda. @template T @param {(caminho: string) => T} ler */
function comMemoria(ler) {
    /** @type {{ marca: string, valor: T } | null} */
    let guardado = null;
    return (/** @type {string} */ caminho) => {
        let marca = 'sem';
        try { const s = fs.statSync(caminho); marca = `${caminho}|${s.mtimeMs}|${s.size}|${s.ino}`; } catch { /* não existe */ }
        if (guardado?.marca !== marca) guardado = { marca, valor: ler(caminho) };
        return { valor: guardado.valor, marca };
    };
}

/** @param {string} caminho */
const lerObjeto = caminho => {
    try { const v = lerJson(fs.readFileSync(caminho, 'utf8')); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
};

/** A sala de uma turma, do título das aulas dela no feed («ALGATP2(DEI - C5.4)»). @param {any} turma @returns {string | null} */
const salaDe = turma => turma?.eventos?.map((/** @type {any} */ ev) => (/\(([^()]+)\)\s*$/.exec(String(ev?.titulo ?? '')) ?? [])[1]?.trim()).find(Boolean) ?? null;

/** @param {string} linha «AULA dia início fim fixa sigla código» @returns {AulaDoPainel} */
const aulaDe = linha => { const [, dia, inicio, fim, fixa, ...rotulo] = linha.split(' '); return { dia, inicio, fim, fixa: fixa === '1', rotulo: rotulo.join(' ') }; };

/**
 * Devolve o leitor: chama-se as vezes que se quiser, e só volta a ler o que mudou.
 * @param {{ raiz?: string, env?: Record<string, string | undefined>, agora?: () => Date, verificacao?: () => ReturnType<typeof lerVerificacao> }} [opcoes]
 * @returns {() => Painel}
 */
function criarPainel({ raiz = process.cwd(), env = process.env, agora = () => new Date(), verificacao } = {}) {
    const naRaiz = (/** @type {string} */ c) => path.resolve(raiz, path.relative(process.cwd(), path.resolve(c)));
    const caminhos = { config: naRaiz(caminhoConfig(env)), estado: naRaiz(caminhoEstadoPadrao(env)), agendador: naRaiz(caminhoEstadoAgendador(env)), aoVivo: naRaiz(caminhoAoVivo(env)), retratos: pastaDosRetratos(env, raiz), medidas: caminhoDasMedidas(raiz) };
    const daConfig = comMemoria(caminho => {
        if (!fs.existsSync(caminho)) return { situacao: /** @type {const} */ ('em-falta'), ucs: /** @type {any[]} */ ([]), aberturas: [] };
        try {
            const config = validarConfig(lerJson(fs.readFileSync(caminho, 'utf8')));
            const momentos = momentosPorUC(config);
            let ciclos = /** @type {import('./ciclos').Ciclo[]} */ ([]);
            try { ciclos = planearCiclos(config); } catch { /* sem datas */ }
            return {
                situacao: /** @type {const} */ ('ok'),
                ucs: config.unidadesCurriculares.map((/** @type {any} */ uc, /** @type {number} */ i) => ({
                    nome: uc.nome, grupos: perfisDaUC(uc), abertura: ciclos.find(c => !c.ucs || c.ucs.includes(momentos[i].nome))?.alvo.toISOString() ?? null
                })),
                aberturas: ciclos.map(c => ({ em: c.alvo.toISOString(), cadeiras: c.ucs }))
            };
        } catch { return { situacao: /** @type {const} */ ('invalida'), ucs: [], aberturas: [] }; }
    });
    const doRetrato = comMemoria(caminho => {
        const { retrato } = lerUltimoRetrato({ pasta: path.dirname(caminho) });
        try { return retrato ? { retrato, maximos: maximosDeVagas({ pasta: path.dirname(caminho) }), em: fs.statSync(caminho).mtime.toISOString() } : null; } catch { return null; }
    });
    const doEstado = comMemoria(caminho => { const ucs = lerObjeto(caminho)?.ucs; return ucs && typeof ucs === 'object' ? ucs : {}; });
    const doAgendador = comMemoria(lerObjeto);
    const asMedidas = comMemoria(caminho => { try { return lerMedidas(caminho); } catch { return {}; } });
    /** As vagas mais altas que este painel já mostrou de cada turma (R593): `código ou nome da cadeira|turma`. @type {Map<string, number>} */
    const jaVistas = new Map();
    /** @type {{ marca: string, semana: Painel['semana'], siglas: Map<string, string> } | null} */
    let semanaFeita = null;
    /** @type {{ em: number, valor: ReturnType<typeof lerVerificacao> | null }} */
    let daVerificacao = { em: -Infinity, valor: null };

    return () => {
        const quando = agora();
        const { valor: config, marca: m1 } = daConfig(caminhos.config);
        const { valor: leitura, marca: m2 } = doRetrato(path.join(caminhos.retratos, 'ultimo.json'));
        const { valor: estado, marca: m3 } = doEstado(caminhos.estado);
        const vivo = lerAoVivo(caminhos.aoVivo);
        const idade = quando.getTime() - Date.parse(vivo?.atualizadoEm ?? '');
        const ativo = Boolean(vivo?.emCurso) && idade < VIVO_MS;
        const doRetratoDe = (/** @type {string} */ nome) => leitura?.retrato.ucs.find((/** @type {any} */ u) => u.nome === nome);

        const emCursoDe = (/** @type {string} */ nome) => (ativo ? vivo?.cadeiras.find(c => c.nome === nome) : undefined);
        /** A turma que conta em cada tipo: a que ficou inscrita, a que se está a tentar agora, ou a primeira escolha. `planoB`: uma das duas primeiras, e não era a primeira escolha. @param {any} uc @returns {{ tipo: string | null, turma: string, alternativas: string[], planoB: boolean }[]} */
        const escolhasDe = (/** @type {any} */ uc) => {
            const r = estado[uc.nome];
            const minhas = faseDe(r) === 'confirmada' || r?.parcial ? (r.turmas ?? String(r.turma ?? '').split(' e ')) : String(emCursoDe(uc.nome)?.turma ?? '').split(' e ');
            const escolhidas = (doRetratoDe(uc.nome)?.turmas ?? []).filter((/** @type {any} */ t) => t.estado === 'escolhida').map((/** @type {any} */ t) => t.codigo);
            return uc.grupos.map((/** @type {any} */ g) => {
                const minha = g.opcoes.find((/** @type {string} */ o) => minhas.includes(o));
                const turma = minha ?? g.opcoes.find((/** @type {string} */ o) => escolhidas.includes(o)) ?? g.opcoes[0];
                return { tipo: g.perfil, turma, alternativas: g.opcoes.filter((/** @type {string} */ o) => o !== turma), planoB: minha !== undefined && minha !== g.opcoes[0] };
            });
        };

        const marca = [m1, m2, m3, ...(ativo ? vivo?.cadeiras ?? [] : []).map(c => `${c.nome}|${c.turma ?? ''}`)].join('\n');
        if (semanaFeita?.marca !== marca) {
            const escolhas = config.ucs.flatMap((/** @type {any} */ uc) => escolhasDe(uc).map((/** @type {any} */ e) => ({ uc: uc.nome, codigo: e.turma })));
            const r = /** @type {any} */ ({ retrato: leitura?.retrato ?? { ucs: [] }, proposta: { escolhas, excluidas: [] } });
            const siglas = siglasDaProposta(r);
            /** @type {Painel['semana']} */
            let semana = { aulas: [], alternam: [], semHorario: escolhas.map((/** @type {any} */ e) => `${siglas.get(e.uc)} ${e.codigo}`) };
            try {
                const aulas = linhasDasAulas(r).map(aulaDe);
                semana = {
                    aulas, semHorario: semana.semHorario.filter(rotulo => !aulas.some(a => a.rotulo === rotulo)),
                    alternam: linhasDasQueAlternam(r).map(l => { const [dia, a, b] = l.slice('ALTERNAM '.length).split(' | '); return { dia, a, b }; })
                };
            } catch { /* um retrato de outra versão: sem semana */ }
            semanaFeita = { marca, semana, siglas };
        }
        const { semana, siglas } = semanaFeita;

        /** As vagas mais recentes: as que se viram agora ou as da última leitura. @param {any} doSite @param {string} nome */
        const vagasDe = (doSite, nome) => {
            const agoraMesmo = vivo && !vivo.ensaio ? Object.entries(vivo.vagas).find(([codigo, v]) => (doSite?.codigo ? codigo === doSite.codigo : v.nome === nome))?.[1] : undefined;
            const maisRecente = agoraMesmo && !(Date.parse(agoraMesmo.em) < Date.parse(leitura?.em ?? ''));
            return (/** @type {string} */ turma) => {
                const doCanal = maisRecente ? agoraMesmo.turmas[turma] : undefined;
                const guardada = doSite?.turmas?.find((/** @type {any} */ t) => t.codigo === turma);
                const vagas = doCanal ? doCanal.vagas : guardada?.vagas ?? null;
                return { vagas, em: vagas === null ? null : doCanal ? /** @type {any} */ (agoraMesmo).em : leitura?.em ?? null };
            };
        };

        /** O maior número de vagas que se leu em cada turma: é a escala das barras. @param {any} doSite @param {string} nome @param {(turma: string) => { vagas: number | null }} vagas @param {string[]} turmas */
        const maximasDe = (doSite, nome, vagas, turmas) => Object.fromEntries(turmas.flatMap(turma => {
            const chave = `${doSite?.codigo ?? nome}|${turma}`, maximo = Math.max(vagas(turma).vagas ?? -1, jaVistas.get(chave) ?? -1, leitura?.maximos.get(chave) ?? -1);
            if (maximo < 0) return [];
            jaVistas.set(chave, maximo);
            return [[turma, maximo]];
        }));

        if (quando.getTime() - daVerificacao.em > 5000) {
            /** @type {ReturnType<typeof lerVerificacao> | null} */
            let valor = null;
            try { valor = (verificacao ?? (() => lerVerificacao({ pasta: caminhos.retratos })))(); } catch { /* fica por saber */ }
            daVerificacao = { em: quando.getTime(), valor };
        }
        return {
            em: quando.toISOString(),
            agendador: doAgendador(caminhos.agendador).valor,
            aoVivo: vivo ? { ...vivo, ativo } : null,
            configuracao: config.situacao,
            aberturas: config.aberturas,
            cadeiras: config.ucs.map((/** @type {any} */ uc) => {
                const doSite = doRetratoDe(uc.nome), r = estado[uc.nome];
                const vagas = vagasDe(doSite, uc.nome);
                const etapa = emCursoDe(uc.nome), naLeitura = (/** @type {string} */ codigo) => doSite?.turmas?.find((/** @type {any} */ t) => t.codigo === codigo);
                return {
                    nome: uc.nome, codigo: doSite?.codigo ?? null, sigla: siglas.get(uc.nome) ?? '?', regime: doSite?.regime ?? null, abertura: uc.abertura, fimInscricoes: doSite?.fim ? `${doSite.fim.dia} ${doSite.fim.hora}` : null,
                    escolhas: escolhasDe(uc).map((/** @type {any} */ e) => ({
                        ...e, vagas: vagas(e.turma).vagas, vagasEm: vagas(e.turma).em, alternativasVagas: Object.fromEntries(e.alternativas.map((/** @type {string} */ a) => [a, vagas(a).vagas])), vagasMaximas: maximasDe(doSite, uc.nome, vagas, [e.turma, ...e.alternativas]),
                        horario: naLeitura(e.turma)?.horario ?? null, sala: salaDe(naLeitura(e.turma))
                    })),
                    fase: r ? faseDe(r) : 'pendente', simulada: r?.simulado === true, turma: typeof r?.turma === 'string' ? r.turma : null, motivo: typeof r?.motivo === 'string' ? r.motivo : null,
                    atualizadoEm: typeof r?.atualizadoEm === 'string' ? r.atualizadoEm : null, etapa: etapa?.etapa ?? null, etapaDesde: etapa?.desde ?? null, tempos: etapa?.tempos ?? {}
                };
            }),
            semana,
            leitura: leitura ? { em: leitura.em, cadeiras: leitura.retrato.ucs.length, turmas: leitura.retrato.ucs.reduce((/** @type {number} */ n, /** @type {any} */ u) => n + (u.turmas?.length ?? 0), 0) } : null,
            verificacaoDiaria: daVerificacao.valor,
            medidas: asMedidas(caminhos.medidas).valor
        };
    };
}

module.exports = { criarPainel, VIVO_MS };
