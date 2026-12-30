// R568 (D502): junta ao estado do ecrã o que o núcleo publica em tempo real (`src/painel.js`). Puro: sem React, sem disco. O que o núcleo não sabe fica
// `null` e o ecrã diz «sem dados»; nada se inventa.
import { ESTADOS_DEMO } from './dados-demo.js';
import { comHoras, fundoDeExemplo, maximaDeExemplo } from './fundo-de-exemplo.js';

/** As etapas do canal ao vivo, como se escrevem na lista dos alvos (até 11 colunas). As que faltam aqui já se veem pelo estado da cadeira. */
const ETAPA = { fila: 'na fila', lista: 'a ler', abrir: 'a abrir', fechada: 'por abrir', marcar: 'a marcar', gravar: 'a gravar', confirmar: 'a confirmar' };
/** R570: quantos dos quatro passos (abrir, marcar, gravar, confirmar) a cadeira já começou. */
export const PASSO_DA_ETAPA = { abrir: 1, marcar: 2, gravar: 3, confirmar: 4 };
const FEITO = new Set(['assegurado', 'simulado']);

/** «TP1 + PL2»: as turmas que contam de uma cadeira. */
export const turmasDe = cadeira => (cadeira?.escolhas ?? []).map(e => e.turma).filter(Boolean).join(' + ');
/** As vagas de uma cadeira: as da turma com menos. `null` quando nenhuma se conhece. */
export function vagasDe(cadeira) {
    const lidas = (cadeira?.escolhas ?? []).map(e => e.vagas).filter(Number.isFinite);
    return lidas.length ? Math.min(...lidas) : null;
}

/**
 * As cadeiras da configuração entram na lista dos alvos mesmo antes de o agendador escrever o estado delas, pela ordem da configuração, e cada alvo leva
 * a sua `cadeira` (turmas, vagas, alternativas) e a `etapa` em curso.
 * @param {any} estado o estado do ecrã @param {any} painel o que o `criarPainel()` devolveu, ou `null`
 */
export function juntarPainel(estado, painel) {
    if (!painel?.cadeiras?.length) return { ...estado, painel: painel ?? null };
    const escolhido = estado.alvos[estado.selecionado ?? -1]?.nome;
    const vivo = painel.aoVivo?.ativo === true;
    const daConfig = painel.cadeiras.map(cadeira => {
        const alvo = estado.alvos.find(a => a.nome === cadeira.nome) ?? { nome: cadeira.nome, simbolo: '○', estado: 'em mira', detalhe: turmasDe(cadeira) ? `turma ${turmasDe(cadeira)}` : '' };
        return { ...alvo, cadeira, etapa: vivo ? ETAPA[cadeira.etapa] ?? null : null, passo: FEITO.has(alvo.estado) ? 4 : vivo ? PASSO_DA_ETAPA[cadeira.etapa] ?? 0 : 0 };
    });
    const alvos = [...daConfig, ...estado.alvos.filter(a => !painel.cadeiras.some(c => c.nome === a.nome))];
    const achado = alvos.findIndex(a => a.nome === escolhido), emCurso = alvos.find(a => a.passo && !FEITO.has(a.estado)), faltam = alvos.filter(a => !FEITO.has(a.estado)).length;
    const situacao = estado.situacao?.[0] === 'A inscrever' ? [emCurso ? `A inscrever: ${emCurso.nome}` : 'A inscrever', `${faltam === 1 ? 'falta' : 'faltam'} ${faltam}`] : estado.situacao;
    return { ...estado, painel, alvos, situacao, selecionado: Math.max(0, achado), contagem: `${alvos.filter(a => FEITO.has(a.estado)).length}/${alvos.length}` };
}

/** R576 (D510): o horário de uma turma («seg 14:00–16:00, qua 14:00–16:00», do núcleo) com os dias das mesmas horas juntos: «seg e qua 14:00–16:00». @param {string | null | undefined} horario */
export function horarioCurto(horario) {
    /** @type {Map<string, string[]>} */
    const porHoras = new Map();
    for (const aula of aulasDoHorario(horario)) { const i = aula.indexOf(' '), horas = aula.slice(i + 1); porHoras.set(horas, [...(porHoras.get(horas) ?? []), aula.slice(0, i)]); }
    return porHoras.size && ![...porHoras.keys()].some(k => !/^\d/.test(k)) ? [...porHoras].map(([horas, dias]) => `${dias.length > 1 ? `${dias.slice(0, -1).join(', ')} e ${dias.at(-1)}` : dias[0]} ${horas}`).join(', ') : String(horario ?? '');
}
export const aulasDoHorario = horario => String(horario ?? '').split(', ').filter(Boolean);

const SIGLAS = ['CA', 'CB', 'CC', 'CD', 'CE']; // as que o núcleo dá a estes nomes (`siglaDaUC`)
const HORARIO = [['seg 09:00–11:00, qui 09:00–11:00', [['seg', '09:00', '11:00'], ['qui', '09:00', '11:00']]], ['ter 11:00–13:00', [['ter', '11:00', '13:00']]], ['sex 14:00–16:00', [['sex', '14:00', '16:00']]],
    ['qua 09:00–11:00', [['qua', '09:00', '11:00']]], ['ter 16:00–18:00', [['ter', '16:00', '18:00']]]];
const SALAS = ['Sala 1', 'Sala 2', 'Sala 3', 'Sala 4', 'Sala 5'];
const TURMAS = [['T2', ['T1', 'T4'], 14], ['T1', ['T2'], 4], ['T3', ['T4'], 19], ['T1', ['T2'], 1], ['T2', [], 13]];

/** R573 (D507): um número entre 0 e 1 que parece ao acaso e é sempre o mesmo para o mesmo `n`. */
export const acaso = n => { let x = Math.imul(n + 1, 0x9e3779b1); x = Math.imul(x ^ (x >>> 15), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32; };
/**
 * R573 (D507): tempos de resposta de exemplo com a forma dos que se medem: quase todos à volta do mesmo valor, com pequenas diferenças, e de longe a longe um pedido bem mais
 * lento. Só para a demonstração (`--demo` e o site): numa corrida o painel mostra as respostas que o núcleo mediu. @param {number} n quantos pedidos @returns {number[]} os últimos 60
 */
export const respostasDeExemplo = n => Array.from({ length: Math.min(n, 60) }, (_, k) => {
    const i = Math.max(0, n - 60) + k, lento = acaso(i * 3 + 2);
    return Math.round(70 + 16 * acaso(i * 3) * acaso(i * 3 + 1) + 6 * acaso(i * 3 + 1) + (lento > 0.93 ? 30 + 900 * (lento - 0.93) : lento > 0.8 ? 12 : 0));
});

/** R594 (D532): medidas de exemplo de uma corrida anterior: quanto demora cada etapa, e quanto disso é esperar pelo site. @param {string} dia */
export const passosDeExemplo = dia => ({ em: `${dia}T18:20:00.000Z`, cadeiras: 5, ensaio: false, medianaMs: 82, etapas: { inicio: { ms: 120, respostas: 0 }, abrir: { ms: 560, respostas: 420 }, marcar: { ms: 430, respostas: 210 }, gravar: { ms: 540, respostas: 450 }, confirmar: { ms: 490, respostas: 400 }, entre: { ms: 70, respostas: 0 } } });

/** As turmas de cada cadeira de exemplo: a escolhida, as do plano B e uma que se sobrepõe. */
const AULAS_DAS_OUTRAS = [[['seg', '14:00', '16:00'], ['qui', '14:00', '16:00']], [['qua', '11:00', '13:00'], ['sex', '09:00', '11:00']], [['ter', '11:00', '13:00']]];
const TURMAS_DE_EXEMPLO = nomes => nomes.map((nome, i) => {
    const [conta, outras, vagas] = TURMAS[i], daTurma = (codigo, aulas, n, sala) => ({ codigo, tipo: null, vagas: n, aulas: aulas.map(([dia, inicio, fim]) => ({ dia, inicio, fim })), horario: aulas.map(([dia, de, ate]) => `${dia} ${de}–${ate}`).join(', '), sala }), restam = ['T1', 'T2', 'T3', 'T4'].filter(x => x !== conta && !outras.includes(x));
    return { nome, turmas: [daTurma(conta, HORARIO[i][1], vagas, SALAS[i]), ...outras.map((c, k) => daTurma(c, AULAS_DAS_OUTRAS[(i + k) % 2], 9, SALAS[(i + k + 1) % 5])), ...restam.slice(0, 1).map(c => daTurma(c, AULAS_DAS_OUTRAS[2], 6, SALAS[(i + 3) % 5]))] };
});

/** O painel de um dos estados fixos do modelo (`--demo` e a demonstração do primeiro arranque): dados de exemplo, os mesmos nomes e turmas. */
export function painelDeDemonstracao(estado) {
    if (!estado.alvos.length) return null;
    const nomes = ESTADOS_DEMO[0].alvos.map(a => a.nome), as = hora => `2026-02-10T${hora}`;
    const ms = respostasDeExemplo(60), amostras = comHoras(ms.map(x => ({ em: '', estado: 200, ms: x })), as(estado.agora)), exemplo = TURMAS_DE_EXEMPLO(nomes), numeros = exemplo.flatMap(c => c.turmas.map(t => `${c.nome}|${t.codigo}`)), ordem = [...ms].sort((a, b) => a - b);
    const certa = (nome, detalhe) => ({ nome, ok: estado.prontidao.find(p => p.nome === nome)?.ok !== false, em: as('14:03:10'), ...(detalhe ? { detalhe } : {}) });
    return {
        em: as(estado.agora), fundo: fundoDeExemplo(exemplo, as('14:30:00')), configuracao: 'ok', aberturas: [{ em: as('16:46:00'), cadeiras: null }], leitura: { em: as('14:03:12'), cadeiras: nomes.length, turmas: 14 }, verificacaoDiaria: null, medidas: { alertas: { canais: [{ canal: 'ntfy', ok: true }, { canal: 'mac', ok: true }] } },
        agendador: { iniciadoEm: as('14:02:40'), horaH: as('16:46:00'), desvioRelogioMs: estado.id === 'verificacao' ? 3200 : 12, incertezaRelogioMs: 8, verificacoes: [certa('Corrente', 'ligado à corrente'), certa('Rede', 'relógio do servidor acessível'), certa('Sessão'), certa('Horários'), certa('Página')] },
        aoVivo: { ativo: !estado.id.startsWith('terminou'), atualizadoEm: as('16:46:23'), ensaio: false, origem: 'inscrever', passos: passosDeExemplo('2026-02-03'), ligacao: { pedidos: 128, recusados: 0, falhados: 0, ultimaMs: ms.at(-1), medianaMs: ordem[30], minimaMs: ordem[0], maximaMs: ordem.at(-1), ritmo: 'maximo', amostras } },
        cadeiras: nomes.map((nome, i) => ({
            nome, sigla: SIGLAS[i], etapa: null, tempos: {},
            escolhas: [{ tipo: null, turma: TURMAS[i][0], alternativas: TURMAS[i][1], vagas: TURMAS[i][2], vagasEm: as('14:30:00'), alternativasVagas: Object.fromEntries(TURMAS[i][1].map(t => [t, 9])), vagasMaximas: Object.fromEntries(exemplo[i].turmas.map(t => [t.codigo, maximaDeExemplo(t.vagas, numeros.indexOf(`${nome}|${t.codigo}`))])), horario: HORARIO[i][0], sala: SALAS[i], planoB: false }]
        })),
        semana: { aulas: nomes.flatMap((_, i) => HORARIO[i][1].map(([dia, inicio, fim]) => ({ dia, inicio, fim, fixa: false, rotulo: `${SIGLAS[i]} ${TURMAS[i][0]}` }))), alternam: [], semHorario: [] }
    };
}

/** R583 (D518): o sinal de «em curso» com o movimento desligado; com ele é o spinner. */
export const SINAL_PARADO = '◌';
/** O nome de uma turma no painel das vagas, para a barra dela saber de onde vem. */
export const chaveDasVagas = (/** @type {string} */ cadeira, /** @type {string} */ turma) => `${cadeira}|${turma}`;

/** R593 (D530): até onde vai a escala das barras das vagas: o maior número que já se leu numa das turmas, e não o de agora. Assim todas descem quando as vagas se gastam, e continuam a comparar-se entre si. */
export const escalaDasVagas = estado => estado.maximoDasVagas ?? Math.max(1, ...estado.alvos.flatMap(a => (a.cadeira?.escolhas ?? []).flatMap(e => [e.vagas, ...Object.values(e.alternativasVagas ?? {}), ...Object.values(e.vagasMaximas ?? {})])).filter(Number.isFinite));

export const POUCAS_VAGAS = 5;
/** Quantos dos quatro passos (abrir, marcar, gravar, confirmar) a cadeira já deu. */
export const passoFeito = a => (a.estado === 'assegurado' || a.estado === 'simulado' ? 4 : a.passo ?? 0);

/** O que o painel da hora H conta: até à abertura, o tempo que falta; depois dela, quantas cadeiras estão feitas. `cor`: o nome de uma cor do tema. */
export function contagemDaHoraH(estado) {
    const conta = /^(T-|H\+)([\d:]+)$/.exec(estado.contador), comDias = /^T-(\d+)d ([\d:]+)$/.exec(estado.contador);
    const quando = estado.horaH && estado.horaH !== '--:--' ? `${estado.diaH ?? 'hoje'} às ${estado.horaH}` : '';
    const porFazer = estado.alvos.filter(a => a.estado === 'em mira').length, mira = estado.alvos.length ? `${porFazer} em mira` : '';
    const [feitas, total] = estado.contagem.split('/').map(Number), feito = estado.modo === 'simulacao' ? 'simuladas' : 'inscritas';
    if (comDias) return { valor: comDias[1], rotulo: comDias[1] === '1' ? 'dia' : 'dias', sub: [`e ${comDias[2]}`, estado.extenso ?? '', quando], dentro: true }; // a mais de um dia, o que conta são os dias
    if (conta?.[1] === 'T-') return { valor: conta[2], rotulo: 'até à abertura', sub: [quando, mira], cor: /^0:00:0\d$/.test(conta[2]) ? 'aviso' : 'texto' };
    if (!estado.contador) return { valor: '', rotulo: 'sem hora H', sub: ['', ''] };
    if (!total) return { valor: conta?.[2] ?? '', rotulo: conta ? 'desde a abertura' : 'terminado', sub: [conta ? quando : estado.contador, ''] };
    return { valor: estado.contagem, rotulo: feito, sub: [estado.contador, porFazer ? mira : ''], cor: feitas === total ? 'sucesso' : 'texto' };
}

/** O que a semana assinala em cada cadeira. Numa simulação nada fica confirmado: as que chegaram ao fim dizem-se simuladas, e o bloco delas não acende. */
export function semanaDoEstado(estado) {
    const siglas = nome => new Set(estado.alvos.filter(a => a.estado === nome).map(a => a.cadeira?.sigla));
    const feitas = siglas('assegurado'), acesas = estado.cheias ?? new Set() /* R592: no arranque e no screensaver acendem-se todos */, confirmadas = new Set([...feitas, ...acesas]), simuladas = siglas('simulado'), simula = simuladas.size > 0 && !feitas.size;
    const emCurso = new Map(estado.alvos.filter(a => a.passo && !FEITO.has(a.estado)).map(a => [a.cadeira?.sigla, a.etapa]));
    const roda = estado.animacao?.roda ?? SINAL_PARADO, acesa = estado.animacao?.acesa;
    return { marcas: { confirmadas, simuladas, emCurso, roda, ...(acesa ? { acesa } : {}) }, nota: `${(simula ? simuladas : feitas).size} de ${estado.alvos.length} ${simula ? 'simuladas' : 'confirmadas'}`,
        legenda: [estado.modo === 'simulacao' ? ['◇', 'simulada'] : ['✓', 'confirmada'], [roda === SINAL_PARADO ? roda : '⠋', 'em curso']] };
}
