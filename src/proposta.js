'use strict';
/**
 * I3 (C3.10): a proposta. Liga o retrato (I2b) ao planeador (C3.1, `otimizador.js`) e às preferências de horário, e devolve uma turma por
 * tipo de aula de cada UC, com o motivo de cada escolha. Pura: recebe o retrato e devolve dados; não lê ficheiros nem abre o site.
 *
 * Falha fechado:
 * - uma combinação com sobreposições é «recusada»: não há `config` e as sobreposições vêm listadas;
 * - P2b3 (D280): já não se recusa pelo número de combinações (o tempo depende do aperto do cenário, não delas). A procura tem um orçamento de nós
 *   (`ORCAMENTO_DE_NOS`); se se esgota, devolve a melhor combinação achada com `procuraCompleta: false` e quem mostra isto avisa; uma combinação com
 *   sobreposições continua recusada;
 * - uma UC sem página, sem turmas, sem horário (feed) ou com um tipo que não cabe em `perfis` fica de fora com o motivo.
 * O número de vagas só se mostra (plano I, «Vagas»); desde a decisão 27 (R457), uma turma que a página marca «Sem vagas» (inscrições abertas) só fica se nenhuma outra couber.
 * P2c-1 (D278): as horas indisponíveis (`preferencias.indisponiveis`) juntam-se às aulas já inscritas como aulas fixas; uma turma que as toque conta como
 * sobreposição (a escolha foge-lhe, a alternativa sai, sem saída a proposta é recusada e a sobreposição diz «Indisponível: nome»).
 *
 * D250: cada escolha traz as alternativas (as outras turmas do mesmo tipo que não se sobrepõem às outras escolhas nem às aulas inscritas), por ordem
 * de pontuação; a `config` leva-as a seguir à escolhida, para o bot ter plano B quando uma turma não tem vaga. Cada alternativa é avaliada com
 * as outras escolhas fixas; P3b: depois retiram-se as que se sobrepõem a uma opção (escolhida ou alternativa) de outro grupo, para que nenhuma cadeia
 * de recurso tenha sobreposições (`retiradas` diz o que saiu e porquê; a escolhida nunca sai).
 */
const { otimizarOpcoes, otimizarComEstatistica } = require('./otimizador');
const { conflitos, tipoDaTurma } = require('./horarios');
const { podarCadeias } = require('./cadeiasDeRecurso');
const { validarIndisponiveis, eventosIndisponiveis, eventosDeHoras } = require('./indisponiveis');
const { lerIcs } = require('./leitorIcs');
const { TIPO_DE_TURMA } = require('./turmaNaLista');
const { faseDaUC, ucsDoAlvo, tiposDaUC } = require('./situacao');
const { paresQueChocam, chave } = require('./choques');

// Beta D1: sem o motivo da ordem, uma escolha sem preferências que pesem ficava sem motivo nenhum; diz-se isso mesmo.
const NENHUMA_PREFERENCIA = 'nenhuma preferência pesou nesta escolha';
// R524 (D433): uma turma já inscrita (caixa «inscrever» marcada na página) fica fixa; trocá-la arriscava o lugar.
const JA_INSCRITO = 'já estás inscrito nesta turma: fica como está';
const comMotivo = (/** @type {string[]} */ motivos) => (motivos.length ? motivos : [NENHUMA_PREFERENCIA]);

// Cerca de 3 s nesta máquina (cerca de 100 mil nós por segundo, medido na R284). As 10 UCs reais resolvem-se em 58 nós.
const ORCAMENTO_DE_NOS = 300000;

/**
 * @typedef {import('./retrato').UCDoRetrato} UCDoRetrato
 * @typedef {{ codigo: string, horario: string | null, vagas: number | null, estado: string | null, motivos: string[] }} Alternativa
 * @typedef {{ uc: string, tipo: string, codigo: string | null, horario: string | null, vagas: number | null, estado: string | null, motivos: string[], alternativas: Alternativa[], condicionais: Alternativa[] }} Escolha
 * @typedef {{ a: string, b: string, dia: string, horaA: string, horaB: string, vezes: number, primeira: string }} Sobreposicao
 */

/**
 * As alternativas da escolha `i`: cada outra turma do grupo, avaliada com as restantes escolhas fixas (as opções que não contam ficam sem eventos,
 * para o otimizador as saltar mas manter o índice original da ordem). Só as sem sobreposições, por pontuação e depois pela ordem da página.
 */
function alternativas(/** @type {any[]} */ grupos, /** @type {any[]} */ escolhidas, /** @type {number} */ i, /** @type {any[]} */ inscritas, /** @type {any} */ preferencias) {
    const fixa = (/** @type {any} */ curso, /** @type {any} */ opcaoCodigo) => ({ nome: curso.nome, opcoes: curso.opcoes.map((/** @type {any} */ o) => (o.codigo === opcaoCodigo ? o : { codigo: o.codigo, eventos: [] })) });
    const outros = grupos.map((g, j) => (j === i ? null : fixa(g.curso, escolhidas[j].turma.codigo))).filter(c => c !== null);
    const candidatas = grupos[i].curso.opcoes.filter((/** @type {any} */ o) => o.codigo !== escolhidas[i].turma.codigo);
    return candidatas.map((/** @type {any} */ o, /** @type {number} */ ordem) => {
        const r = otimizarOpcoes([fixa(grupos[i].curso, o.codigo), ...outros], inscritas, preferencias);
        return { o, ordem, r };
    }).filter((/** @type {{ r: import('./otimizador').Resultado }} */ { r }) => r.conflitos === 0).sort((/** @type {any} */ x, /** @type {any} */ y) => x.r.pontuacao - y.r.pontuacao || x.ordem - y.ordem)
        .map((/** @type {{ o: any, r: import('./otimizador').Resultado }} */ { o, r }) => ({ codigo: o.codigo, horario: o.turma.horario, vagas: o.turma.vagas, estado: o.turma.estado, motivos: comMotivo(r.opcoes[0].motivos) }));
}

/**
 * R557 (D483): as turmas que chocam com outra escolha, ou com uma alternativa dela, mas que cabem ao lado do que não muda. Vão para o fim da lista: à hora, o
 * bot usa-as se a turma com que chocavam não tiver ficado. Primeiro as que chocam com menos escolhas, depois pelas preferências.
 */
function condicionais(/** @type {any} */ grupo, /** @type {any[]} */ escolhidas, /** @type {number} */ i, /** @type {Set<string>} */ jaLa, /** @type {any[]} */ inscritas, /** @type {any} */ preferencias) {
    if (grupo.fixa) return [];
    return grupo.curso.opcoes.filter((/** @type {any} */ o) => !jaLa.has(o.codigo) && conflitos(o.eventos, inscritas).length === 0).map((/** @type {any} */ o, /** @type {number} */ ordem) => {
        const r = otimizarOpcoes([{ nome: grupo.curso.nome, opcoes: [o] }], inscritas, preferencias);
        const chocam = escolhidas.filter((x, j) => j !== i && conflitos(o.eventos, x.eventos).length > 0).length;
        return { o, ordem, chocam, r };
    }).sort((/** @type {any} */ x, /** @type {any} */ y) => x.chocam - y.chocam || x.r.pontuacao - y.r.pontuacao || x.ordem - y.ordem)
        .map((/** @type {any} */ { o, r }) => ({ codigo: o.codigo, horario: o.turma.horario, vagas: o.turma.vagas, estado: o.turma.estado, motivos: comMotivo(r.opcoes[0].motivos) }));
}

/**
 * Decisão 27 (R457): com as inscrições abertas, uma turma «Sem vagas» custa mais que qualquer preferência (só fica se nenhuma outra couber sem
 * sobreposições; as sobreposições continuam a contar primeiro). Antes da abertura não há «Sem vagas» na página (estado «sem-coluna»): nada muda.
 */
const SEM_VAGAS = Object.freeze({ custoExtra: 1_000_000, motivoExtra: 'sem vagas: as outras sobrepõem-se' });

/**
 * @param {{ ucs: UCDoRetrato[] }} retrato
 * @param {{ preferencias?: import('./otimizador').PreferenciasHorario & { indisponiveis?: import('./indisponiveis').Indisponivel[] }, inscritas?: any[], ucs?: string[], orcamento?: number, calendarioIcs?: string, aceitarSobreposicoes?: boolean, agora?: Date, pesoDaOrdem?: number }} [opcoes]
 *   R525 (D434): com `agora`, as UCs de inscrições fechadas ficam de fora (as suas turmas inscritas contam como aulas fixas), a hora H vem só das UCs
 *   por abrir, `abertas` diz as UCs com as inscrições abertas agora, e sem `ucs` a proposta fica no semestre a preparar (`ucsDoAlvo`).
 *   `inscritas`: aulas já inscritas fora do retrato; `ucs`: códigos das UCs pedidas (por omissão, todas); `orcamento`: nós da procura (por omissão `ORCAMENTO_DE_NOS`); `calendarioIcs`: o texto de um `.ics` com as horas ocupadas do utilizador (P2c-2b; a janela é a das datas das aulas das turmas);
 *   `aceitarSobreposicoes`: o «sim» próprio da Beta D7 (decisão 14): aceita uma sobreposição inevitável (procura completa, só entre turmas da proposta)
 */
function propostaDeTurmas(retrato, { preferencias: preferenciasDoAluno = {}, inscritas: jaInscritas = [], ucs: pedidas, orcamento = ORCAMENTO_DE_NOS, calendarioIcs, aceitarSobreposicoes = false, agora, pesoDaOrdem = 0 } = {}) {
    const ucs = pedidas ?? (agora ? ucsDoAlvo(retrato.ucs, agora) : undefined);
    /** @type {any[]} as aulas das turmas já inscritas nas UCs de inscrições fechadas (R525) */
    const fixasDeFechadas = [];
    /** @type {string[]} */
    const abertas = [];
    // Beta D1 (decisão 13): aqui a ordem das turmas é a da página, não uma preferência do aluno; o seu peso é 0 (os empates continuam a
    // decidir-se pela ordem da página, por ser preciso uma regra fixa).
    // R526: o cenário «mais vagas» dá peso à ordem (as turmas vêm ordenadas por vagas).
    const preferencias = { ...preferenciasDoAluno, pesos: { ...(preferenciasDoAluno.pesos ?? {}), ordemOpcoes: pesoDaOrdem } };
    const errosIndisponiveis = validarIndisponiveis(preferencias.indisponiveis);
    if (errosIndisponiveis.length) throw new Error(errosIndisponiveis[0]);
    /** @type {{ uc: string, motivo: string, tipo?: string, turmas?: string[] }[]} `tipo` e `turmas`: só essa parte da cadeira ficou de fora (R564) */
    const excluidas = [];
    /** @type {{ rotulo: string, nome: string, tipo: string, fixa: boolean, curso: { nome: string, opcoes: any[] } }[]} */
    const grupos = [];
    /** @type {Map<string, { nome: string, tipos: string[], inicio: import('./datasLista').DataHora | null }>} */
    const porUC = new Map();
    for (const uc of retrato.ucs) {
        const recusa = (/** @type {string} */ motivo) => { excluidas.push({ uc: uc.nome, motivo }); };
        const fase = agora ? faseDaUC(uc, agora) : null;
        if (fase === 'fechada') { // R525: nada a fazer nela; as aulas da turma que já tem continuam a ocupar o horário
            for (const t of uc.turmas) if (t.estado === 'escolhida') fixasDeFechadas.push(...t.eventos.map(e => ({ ...e, uc: uc.nome, turma: t.codigo, titulo: `${uc.nome} ${t.codigo}` })));
            recusa(pedidas && !pedidas.includes(uc.codigo) ? 'nao-pedida' : 'inscricoes-fechadas'); // R562: as que não se pediram não escondem as que faltam
            continue;
        }
        if (ucs && !ucs.includes(uc.codigo)) { recusa('nao-pedida'); continue; }
        if ([...porUC.values()].some(u => u.nome === uc.nome)) { recusa('nome-repetido'); continue; } // R564
        if (uc.semLigacao) { recusa('sem-ligacao'); continue; } // R564
        if (!uc.pagina) { recusa('sem-pagina'); continue; }
        if (uc.turmas.length === 0) { recusa(uc.porPublicar === false ? 'pagina-desconhecida' : 'sem-turmas'); continue; } // R562 (D491)
        const comHorario = uc.turmas.filter(t => t.eventos.length > 0);
        const avisosDaUC = (/** @type {{ uc: string, motivo: string }[]} */ (/** @type {any} */ (retrato).avisos ?? [])).filter(a => a.uc === uc.codigo);
        if (comHorario.length === 0) { recusa(avisosDaUC.some(a => a.motivo === 'evento-sem-turma') ? 'horario-desconhecido' : 'sem-horario'); continue; }
        /** @type {Map<string, typeof comHorario>} */
        const porTipo = new Map();
        for (const t of comHorario) porTipo.set(tipoDaTurma(t), [...(porTipo.get(tipoDaTurma(t)) ?? []), t]);
        if (porTipo.size > 1 && [...porTipo.keys()].some(tipo => !TIPO_DE_TURMA.test(tipo))) { recusa('tipo-sem-perfil'); continue; }
        // R564: o que falta de uma cadeira que entra na proposta também se diz.
        for (const tipo of tiposDaUC(uc).semHorario) excluidas.push({ uc: uc.nome, tipo, motivo: 'sem-horario' });
        for (const [tipo, todas] of porTipo) {
            const semAulas = uc.turmas.filter(t => tipoDaTurma(t) === tipo && t.eventos.length === 0).map(t => t.codigo);
            if (semAulas.length && !todas.some(t => t.estado === 'escolhida')) excluidas.push({ uc: uc.nome, tipo, turmas: semAulas, motivo: 'turmas-sem-horario' });
        }
        if (avisosDaUC.some(a => a.motivo === 'estado-desconhecido' || a.motivo === 'linha-inesperada')) excluidas.push({ uc: uc.nome, turmas: [], motivo: 'turmas-desconhecidas' });
        if (fase === 'aberta') abertas.push(uc.nome);
        porUC.set(uc.codigo, { nome: uc.nome, tipos: [...porTipo.keys()], inicio: fase === 'aberta' ? null : uc.inicio ?? null }); // R525: a abertura de uma UC aberta já passou
        for (const [tipo, todas] of porTipo) {
            const rotulo = `${uc.codigo}|${tipo}`;
            // R524 (D433): com uma turma já inscrita neste tipo, ela é a única opção; as suas aulas pesam nas escolhas das outras UCs.
            const inscritas = todas.filter(t => t.estado === 'escolhida');
            // R525 (D435): por vagas, da que tem mais para a que tem menos (estável; sem número, no fim). O otimizador desempata pela ordem das
            // opções, por isso entre turmas igualmente boas fica a com mais vagas; as preferências continuam a contar primeiro.
            const vagas = (/** @type {any} */ t) => (typeof t.vagas === 'number' ? t.vagas : -1);
            const turmas = inscritas.length ? inscritas : [...todas].sort((a, b) => vagas(b) - vagas(a));
            grupos.push({ rotulo, nome: uc.nome, tipo, fixa: inscritas.length > 0, curso: { nome: rotulo, opcoes: turmas.map(t => ({ codigo: t.codigo, eventos: t.eventos, docentes: t.docentes, turma: t, ...(t.estado === 'sem-vagas' ? SEM_VAGAS : {}) })) } });
        }
    }
    const vazio = { escolhas: /** @type {Escolha[]} */ ([]), sobreposicoes: /** @type {Sobreposicao[]} */ ([]), retiradas: /** @type {{ uc: string, tipo: string, codigo: string, com: string }[]} */ ([]), config: null, excluidas, ...(/** @type {{ motivosDoHorario?: string[] }} */ ({})) };
    if (grupos.length === 0) return { estado: 'vazia', procuraCompleta: true, pontuacao: 0, calendario: undefined, ...vazio };
    // As aulas fixas: as já inscritas e as horas indisponíveis (uma aula por data em que alguma turma tem aulas nesse dia da semana).
    const eventosDasTurmas = grupos.flatMap(g => g.curso.opcoes.flatMap((/** @type {any} */ o) => o.eventos));
    // P2c-2b: as horas ocupadas do `.ics`, na janela das datas das aulas. Se o leitor recusar algum evento a proposta recusa-se: uma hora que se perde
    // faria escolher uma turma em cima do emprego do utilizador.
    /** @type {{ avisos: string[], recusados: { nome?: string, motivo: string }[] } | undefined} */
    let calendario;
    /** @type {any[]} */
    let eventosIcs = [];
    if (typeof calendarioIcs === 'string') {
        const datas = eventosDasTurmas.map((/** @type {any} */ e) => (typeof e.inicioStr === 'string' ? e.inicioStr.slice(0, 10) : '')).filter((/** @type {string} */ d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
        const lido = datas.length ? lerIcs(calendarioIcs, { janela: { de: datas[0], ate: datas[datas.length - 1] } }) : { eventos: [], avisos: [], recusados: [] };
        calendario = { avisos: lido.avisos, recusados: lido.recusados };
        if (lido.recusados.length > 0) return { estado: 'recusada', procuraCompleta: true, pontuacao: 0, ...vazio, calendario };
        eventosIcs = eventosDeHoras(lido.eventos);
    }
    const inscritas = [...jaInscritas, ...fixasDeFechadas, ...eventosIndisponiveis(preferencias.indisponiveis, eventosDasTurmas), ...eventosIcs];
    const busca = otimizarComEstatistica(grupos.map(g => g.curso), inscritas, preferencias, orcamento);
    const melhor = busca.resultado;
    const procuraCompleta = busca.completa;
    // P2d-2: os motivos dos custos do conjunto (buracos, dia carregado, almoço); só existem quando algum pesa
    /** @type {{ motivosDoHorario?: string[] }} */
    const motivosDoHorario = melhor.motivosDoHorario ? { motivosDoHorario: melhor.motivosDoHorario } : {};
    /** @type {{ g: typeof grupos[number], turma: any, motivos: string[] }[]} */
    const escolhidas = melhor.opcoes.map((o, i) => {
        const g = grupos[i];
        return { g, turma: g.curso.opcoes[o.indice].turma, motivos: g.fixa ? [JA_INSCRITO] : comMotivo(o.motivos.slice()) };
    });
    /** @type {Alternativa[][]} */
    const alternativasDe = escolhidas.map((x, i) => alternativas(grupos, escolhidas, i, inscritas, preferencias));
    // P3b: poda das alternativas que criam uma cadeia de recurso com sobreposições (só quando as escolhas não se sobrepõem; senão a proposta é recusada abaixo).
    const eventosDe = (/** @type {number} */ i, /** @type {string} */ codigo) => grupos[i].curso.opcoes.find((/** @type {any} */ o) => o.codigo === codigo).eventos;
    const podadas = podarCadeias(escolhidas.map((x, i) => ({ nome: x.g.rotulo, opcoes: [x.turma.codigo, ...alternativasDe[i].map(a => a.codigo)].map(codigo => ({ codigo, eventos: eventosDe(i, codigo) })) })));
    const alternativasFinais = alternativasDe.map((alts, i) => alts.filter(a => podadas.grupos[i].opcoes.some(o => o.codigo === a.codigo)));
    const eventosEscolhidos = escolhidas.map((x, i) => ({ eventos: eventosDe(i, x.turma.codigo) }));
    const condicionaisDe = escolhidas.map((x, i) => condicionais(x.g, eventosEscolhidos, i, new Set([x.turma.codigo, ...alternativasFinais[i].map(a => a.codigo)]), inscritas, preferencias));
    const grupoDe = (/** @type {string} */ rotulo) => escolhidas.find(e => e.g.rotulo === rotulo)?.g;
    const retiradas = podadas.retiradas.map(r => ({ uc: grupoDe(r.nome)?.nome ?? r.nome, tipo: grupoDe(r.nome)?.tipo ?? '', codigo: r.codigo, com: `${grupoDe(r.comNome)?.nome ?? r.comNome} ${r.comCodigo}` }));
    /** @type {Escolha[]} */
    const escolhas = escolhidas.map(({ g, turma, motivos }, i) => ({ uc: g.nome, tipo: g.tipo, codigo: turma.codigo, horario: turma.horario, vagas: turma.vagas, estado: turma.estado, motivos, alternativas: alternativasFinais[i], condicionais: condicionaisDe[i] }));

    // As sobreposições são recontadas aqui, par a par, em vez de se confiar só na contagem do otimizador.
    /** @type {Sobreposicao[]} */
    const sobreposicoes = [];
    const rotuloDe = (/** @type {typeof escolhidas[number]} */ e) => `${e.g.nome} ${e.turma.codigo}`;
    let comAulasFixas = 0; // sobreposições com o que a proposta não escolhe (já inscritas, horas indisponíveis, o `.ics`)
    escolhidas.forEach((x, i) => {
        for (const y of escolhidas.slice(i + 1)) {
            for (const c of conflitos(x.turma.eventos, y.turma.eventos)) sobreposicoes.push({ a: rotuloDe(x), b: rotuloDe(y), dia: c.dia, horaA: c.horaA, horaB: c.horaB, vezes: c.vezes, primeira: c.primeira });
        }
        for (const c of conflitos(x.turma.eventos, inscritas)) {
            comAulasFixas++;
            sobreposicoes.push({ a: rotuloDe(x), b: c.nomeB.trim(), dia: c.dia, horaA: c.horaA, horaB: c.horaB, vezes: c.vezes, primeira: c.primeira });
        }
    });
    // Beta D7 (decisão 14): a sobreposição é inevitável quando está provado que não há menos (R565: a procura completa prova-o, e sem ela uma só de sobreposições; o otimizador põe as sobreposições antes de tudo, por isso
    // estas são o mínimo possível) e é só entre turmas da proposta. Só essa se aceita, e só com o «sim» próprio; sem ele, recusa como antes.
    const inevitavel = busca.minimoProvado && comAulasFixas === 0;
    if (sobreposicoes.length > 0 && !(aceitarSobreposicoes && inevitavel)) return { estado: 'recusada', procuraCompleta, inevitavel, pontuacao: melhor.pontuacao, escolhas, sobreposicoes, retiradas: [], config: null, excluidas, calendario, ...motivosDoHorario };
    const aceites = sobreposicoes.length > 0 ? { sobreposicoesAceites: true } : {};

    // I5a-3 (D207): dia e hora por UC só quando as UCs da proposta abrem em momentos diferentes; com um só momento (ou nenhum) herdam o par global.
    const momentos = new Set([...porUC.values()].filter(u => u.inicio).map(u => `${u.inicio?.dia} ${u.inicio?.hora}`));
    const unidadesCurriculares = [...porUC.entries()].map(([codigo, { nome, tipos, inicio }]) => {
        const turmasDe = (/** @type {string} */ tipo) => escolhas.filter((_, i) => escolhidas[i].g.rotulo === `${codigo}|${tipo}`).flatMap(e => [e.codigo, ...e.alternativas.map(a => a.codigo), ...e.condicionais.map(a => a.codigo)]);
        const abertura = momentos.size > 1 && inicio ? { diaExecucao: inicio.dia, horaExecucao: inicio.hora } : {};
        const id = retrato.ucs.filter(u => u.nome === nome).length > 1 ? { codigo } : {}; // R564: duas com o mesmo nome na lista distinguem-se pelo código
        return tipos.length === 1 ? { nome, ...id, opcoes: turmasDe(tipos[0]), ...abertura } : { nome, ...id, perfis: Object.fromEntries(tipos.map(tipo => [tipo, turmasDe(tipo)])), ...abertura };
    });
    // A4a (D320): com um só momento para todas as UCs, a proposta leva-o como par global (o iA propõe a hora H; o «sim» escreve-o).
    const [dia, hora] = momentos.size === 1 ? [...momentos][0].split(' ') : [];
    const global = dia && hora ? { diaExecucao: dia, horaExecucao: hora } : {};
    // R557: os pares que chocam, para o bot decidir à hora. Os que se aceitaram de propósito (Beta D7) não contam.
    const escolhida = new Set(escolhas.map(e => chave(e.uc, String(e.codigo))));
    const choques = paresQueChocam(escolhas.map((e, i) => ({ nome: e.uc, opcoes: [e.codigo, ...e.alternativas.map(a => a.codigo), ...e.condicionais.map(a => a.codigo)].map(c => ({ codigo: String(c), eventos: eventosDe(i, String(c)) })) })), (a, b) => escolhida.has(a) && escolhida.has(b));
    return { estado: 'ok', procuraCompleta, pontuacao: melhor.pontuacao, escolhas, sobreposicoes, retiradas, config: { ...global, unidadesCurriculares, ...(Object.keys(choques).length ? { choques } : {}) }, excluidas, calendario, ...motivosDoHorario, ...aceites, ...(abertas.length ? { abertas } : {}) };
}

module.exports = { propostaDeTurmas, NENHUMA_PREFERENCIA, ORCAMENTO_DE_NOS };
