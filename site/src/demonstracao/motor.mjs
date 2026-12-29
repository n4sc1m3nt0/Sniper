// R559 (D487), R571 (D505): o motor da demonstração do site. Puro: recebe teclas e a passagem do tempo e devolve o estado seguinte; não toca no
// DOM, não pede nada à rede e não guarda nada. Os ecrãs não se desenham aqui: são os da CLI (`ecras.mjs`). As UCs, as turmas e a conta são inventadas.
import { PREFERENCIAS_INICIAIS, teclaNasPreferencias } from '../../../cli/src/preferencias-do-ia.js';
import { juntarPainel, respostasDeExemplo } from '../../../cli/src/dados-dos-paineis.js';

export const UTILIZADOR = 'aluno@exemplo.pt';
export const DIA_H = '2027-02-03';
export const HORA_H = '16:46';
export const DESPERTAR = '2027-02-03 15:36';
export const PASSOS_DA_AUTOMACAO = [
    'Criar a pasta dos registos do launchd',
    'Escrever o agente em ~/Library/LaunchAgents',
    'Validar o ficheiro do agente',
    'Carregar o agente e arrancar o agendador',
    `Agendar o despertar do Mac para ${DESPERTAR} (pede a palavra-passe do administrador ao macOS)`
];

/** R576 (D510): os dias e as horas de uma turma, «seg 9, qua 9»; cada aula dura duas horas. A maior parte das cadeiras tem duas por semana, como num curso a sério. */
const hm = n => `${String(n).padStart(2, '0')}:00`;
const turma = (codigo, quando, vagas, edificio) => ({ codigo, vagas, edificio, aulas: quando.split(', ').map(q => { const [dia, h] = q.split(' '); return { dia, inicio: hm(Number(h)), fim: hm(Number(h) + 2) }; }) });
export const UCS = [
    { codigo: '01001101', nome: 'Álgebra Linear', sigla: 'ÁL', tipo: 'TP', turmas: [turma('TP1', 'seg 11, qui 11', 14, 'A'), turma('TP2', 'ter 16, qui 16', 12, 'A'), turma('TP3', 'seg 11, qua 11', 20, 'B'), turma('TP4', 'seg 14, qua 14', 25, 'A')] },
    { codigo: '01001102', nome: 'Programação II', sigla: 'ProII', tipo: 'PL', turmas: [turma('PL1', 'ter 9, sex 9', 18, 'B'), turma('PL2', 'seg 14, qua 14', 22, 'B'), turma('PL3', 'seg 9, qua 9', 9, 'B'), turma('PL4', 'ter 16, sex 16', 16, 'A')] },
    { codigo: '01001103', nome: 'Bases de Dados', sigla: 'BD', tipo: 'PL', turmas: [turma('PL1', 'ter 9, qui 9', 19, 'B'), turma('PL2', 'qua 16, sex 16', 8, 'B'), turma('PL3', 'ter 11, qui 11', 15, 'A'), turma('PL4', 'ter 14, qui 14', 21, 'B')] },
    { codigo: '01001104', nome: 'Redes de Computadores', sigla: 'RC', tipo: 'TP', turmas: [turma('TP1', 'ter 11, qui 11', 6, 'A'), turma('TP2', 'ter 14, qui 14', 17, 'B'), turma('TP3', 'qua 9, sex 9', 11, 'B'), turma('TP4', 'seg 16, qua 16', 23, 'A')] },
    { codigo: '01001105', nome: 'Sistemas Operativos', sigla: 'SO', tipo: 'PL', turmas: [turma('PL1', 'sex 16', 13, 'A'), turma('PL2', 'qua 16', 10, 'A'), turma('PL3', 'ter 9', 24, 'B'), turma('PL4', 'sex 11', 14, 'B')] }
];

// ── A proposta: experimenta todas as combinações e fica com a que menos falha as preferências. ──────────────────────────────────────
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
const minutos = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
const sobrepostas = (a, b) => a.dia === b.dia && minutos(a.inicio) < minutos(b.fim) && minutos(b.inicio) < minutos(a.fim);
const chocam = (s, t) => s.aulas.some(a => t.aulas.some(b => sobrepostas(a, b)));
const JANELAS = { manha: ['08:00', '13:00'], tarde: ['13:00', '20:00'], noite: ['18:00', '23:59'] };
const naJanela = (a, periodo) => minutos(a.inicio) >= minutos(JANELAS[periodo][0]) && minutos(a.fim) <= minutos(JANELAS[periodo][1]);
/** O horário de uma turma como o núcleo o escreve (`resumoSlots`): «seg 09:00–11:00, qua 09:00–11:00». */
const horarioDa = t => t.aulas.map(a => `${a.dia} ${a.inicio}–${a.fim}`).join(', ');

/** Os cenários do núcleo (`src/cenarios.js`): o mesmo pedido com outro compromisso. Um teste confere os nomes. */
export const CENARIOS = [
    { id: 'manhas-livres', rotulo: 'Manhãs livres', preferencias: p => ({ ...p, periodo: 'tarde' }) }, { id: 'tardes-livres', rotulo: 'Tardes livres', preferencias: p => ({ ...p, periodo: 'manha' }) },
    { id: 'mais-vagas', rotulo: 'Mais vagas', preferencias: p => ({ ...p, maisVagas: true }) }, { id: 'menos-buracos', rotulo: 'Menos buracos', preferencias: p => ({ ...p, buracos: true, semBuracos: true }) }
];
const MAXIMO_DE_CENARIOS = 3;

function custoDaTurma(t, p) {
    return t.aulas.reduce((n, a) => n + (p.livres.includes(a.dia) ? 1000 : 0) + (p.periodo !== 'qualquer' && !naJanela(a, p.periodo) ? 200 : 0), 0) + (30 - t.vagas) * (p.maisVagas ? 20 : 0.01);
}

function custoDoHorario(turmas, p) {
    let custo = turmas.reduce((n, t) => n + custoDaTurma(t, p), 0);
    const aulas = turmas.flatMap(t => t.aulas.map(a => ({ ...a, edificio: t.edificio })));
    for (const dia of new Set(aulas.map(a => a.dia))) {
        const doDia = aulas.filter(a => a.dia === dia).sort((a, b) => minutos(a.inicio) - minutos(b.inicio));
        custo += 1 + Math.max(0, doDia.length - 2) * 3; // menos dias com aulas, se o resto empatar, mas sem encher um
        const horas = doDia.reduce((n, t) => n + minutos(t.fim) - minutos(t.inicio), 0) / 60;
        if (p.horas !== 'qualquer' && horas > Number(p.horas)) custo += 50;
        doDia.slice(1).forEach((t, i) => {
            const intervalo = minutos(t.inicio) - minutos(doDia[i].fim);
            if (p.buracos && intervalo > (p.semBuracos ? 0 : 90)) custo += p.semBuracos ? 300 : 40;
            if (p.edificio && intervalo < 30 && t.edificio !== doDia[i].edificio) custo += 30;
        });
        const almoco = [...Array(4)].some((_, i) => { const de = 720 + i * 30; return doDia.every(t => minutos(t.fim) <= de || minutos(t.inicio) >= de + 60); });
        if (p.almoco && !almoco) custo += 60;
    }
    return custo;
}

const motivosDa = (t, p) => [...new Set(t.aulas.flatMap(a => [
    ...(p.livres.includes(a.dia) ? [`aula num dia livre (${a.dia})`] : []),
    ...(p.periodo === 'qualquer' ? [] : [naJanela(a, p.periodo) ? 'dentro de janela preferida' : 'fora das janelas preferidas'])
]))];

/** @param {string[]} codigos as UCs marcadas @param {typeof PREFERENCIAS_INICIAIS} preferencias @param {string | null} [cenario] */
export function propor(codigos, preferencias, cenario = null) {
    const p = CENARIOS.find(c => c.id === cenario)?.preferencias(preferencias) ?? preferencias;
    const ucs = UCS.filter(u => codigos.includes(u.codigo));
    let melhor = { custo: Infinity, turmas: [] };
    const tentar = (i, escolhidas) => {
        if (i === ucs.length) { const custo = custoDoHorario(escolhidas, p); if (custo < melhor.custo) melhor = { custo, turmas: escolhidas }; return; }
        for (const t of ucs[i].turmas) if (!escolhidas.some(o => chocam(o, t))) tentar(i + 1, [...escolhidas, t]);
    };
    tentar(0, []);
    const escolhas = ucs.map((uc, i) => {
        const outras = melhor.turmas.filter((_, j) => j !== i);
        const alternativas = uc.turmas.filter(t => t !== melhor.turmas[i] && !outras.some(o => chocam(o, t))).sort((a, b) => custoDaTurma(a, p) - custoDaTurma(b, p));
        return { uc: uc.nome, sigla: uc.sigla, tipo: uc.tipo, turma: melhor.turmas[i], alternativas, motivos: motivosDa(melhor.turmas[i], p) };
    });
    return { escolhas };
}

/** Até três cenários que mudam alguma turma, com o que muda. */
export function cenariosDa(codigos, preferencias) {
    const base = propor(codigos, preferencias).escolhas, chave = escolhas => escolhas.map(x => x.turma.codigo).join(' '), vistos = new Set([chave(base)]), achados = [];
    for (const { id, rotulo } of CENARIOS) {
        const { escolhas } = propor(codigos, preferencias, id);
        if (achados.length === MAXIMO_DE_CENARIOS || vistos.has(chave(escolhas))) continue;
        vistos.add(chave(escolhas));
        achados.push({ id, rotulo, mudancas: base.flatMap((x, i) => (x.turma === escolhas[i].turma ? [] : [`${x.uc} ${x.tipo}: ${x.turma.codigo} -> ${escolhas[i].turma.codigo}`])).join('; ') });
    }
    return achados;
}

/** As preferências numa linha, como o núcleo as escreve (`resumoDasPreferencias`, em `src/preferenciasSimples.js`; um teste compara-as). */
export function linhaDasPreferencias(p) {
    const partes = [
        ...(p.livres.length ? [`dias livres: ${p.livres.map(d => (d === 'sab' ? 'sáb' : d)).join(', ')}`] : []),
        ...(p.periodo === 'qualquer' ? [] : [`aulas ${JANELAS[p.periodo].join('–')}`]),
        ...(p.almoco ? ['almoço livre'] : []),
        ...(p.buracos ? ['buracos até 90 min'] : []),
        ...(p.edificio ? ['sem mudar de edifício entre aulas seguidas'] : []),
        ...(p.horas === 'qualquer' ? [] : [`até ${p.horas} h por dia`])
    ];
    return partes.length ? partes.join(' · ') : 'sem preferências';
}

const textoDaEscolha = x => [
    `${x.uc} ${x.tipo}: ${x.turma.codigo}  (${horarioDa(x.turma)}; vagas ${x.turma.vagas})${x.motivos.length ? `  ${x.motivos.join('; ')}` : ''}`,
    ...(x.alternativas.length ? [`    alternativas: ${x.alternativas.map(t => t.codigo).join(', ')}`] : [])
];
const mudancas = e => [
    ...e.proposta.escolhas.map(x => ({ sinal: '+', texto: `${x.uc}: ${x.tipo}: ${[x.turma, ...x.alternativas].map(t => t.codigo).join(', ')}` })),
    { sinal: '~', texto: `Preferências: sem preferências -> ${linhaDasPreferencias(e.preferencias)}` }
];
const aulasDa = e => e.proposta.escolhas.flatMap(x => x.turma.aulas.map(a => ({ ...a, fixa: false, rotulo: `${x.sigla} ${x.turma.codigo}` }))).sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) || a.inicio.localeCompare(b.inicio)); // pela semana fora, como o núcleo as escreve

/** O que o núcleo escreveria para a CLI ler: é daqui que ela tira o que desenha. */
export const linhasDasUcs = () => [...UCS.map(u => `UC ${u.codigo} ${u.nome}`), `UCs: ${UCS.length}`];
export const linhasDaProposta = e => ['PROPOSTA', ...e.proposta.escolhas.flatMap(textoDaEscolha), `Hora H: ${DIA_H} ${HORA_H}`, 'Proposta escrita em config.proposto.json. O config.json não foi alterado.',
    ...mudancas(e).map(d => `DIFF ${d.sinal} ${d.texto}`), ...aulasDa(e).map(a => `AULA ${a.dia} ${a.inicio} ${a.fim} 0 ${a.rotulo}`), ...e.proposta.escolhas.map(x => `TURMA ${x.sigla} | ${x.uc} | ${x.tipo} | ${x.turma.codigo} | ${x.turma.vagas} | ${x.alternativas.map(t => t.codigo).join(', ')}`),
    ...(e.cenario ? [] : e.cenarios.map(c => `CENARIO ${c.id} ${c.rotulo} | ${c.mudancas}`))];
export const LINHAS_DO_APLICAR = ['Config escrito. Cópia anterior: nenhuma.', 'Verificação diária: ativa.'];

// ── O estado e as teclas ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const ETAPAS = [
    { id: 'boas-vindas', nome: 'Boas-vindas' }, { id: 'conta', nome: 'A conta' }, { id: 'ia', nome: 'O horário' },
    { id: 'ativar', nome: 'Ativar' }, { id: 'hora', nome: 'A hora H' }, { id: 'resultado', nome: 'O resultado' }
];
const MAXIMO_DO_CAMPO = 20;
/** O que o iA escreve no registo enquanto trabalha (`src/autopiloto-cli.js`), e a fase que se segue. */
export const LEITURAS = {
    'a-ler': { registo: ['A fazer login (via .env)...'], depois: 'escolher' },
    'a-propor': { registo: ['A fazer login (via .env)...', 'A ler as tuas UCs...'], depois: 'proposta' },
    'a-aplicar': { registo: [], depois: 'automacao' },
    'a-instalar': { registo: [], depois: 'armar' }
};
const COM_CAMPO = new Set(['aviso', 'proposta', 'automacao', 'armar']);

const NOVO = { fase: 'boas-vindas', pagina: 0, texto: '', passo: 0, marcadas: UCS.map(u => u.codigo), posicao: 0, nota: null, preferencias: PREFERENCIAS_INICIAIS, proposta: null, real: null, instante: 0, corre: false, linha: 0, foco: 0, zoom: false, cenario: null, cenarios: [], turmaVista: 0, tecla: null };
export const inicio = () => ({ ...NOVO });
const em = (e, fase, mais = {}) => ({ ...e, fase, texto: '', passo: 0, nota: null, linha: 0, foco: 0, zoom: false, tecla: null, ...mais });
const comProposta = e => ({ ...e, proposta: propor(e.marcadas, e.preferencias, e.cenario), cenarios: e.cenario ? e.cenarios : cenariosDa(e.marcadas, e.preferencias) });

/** Começa numa etapa, com as respostas por omissão no que ficou para trás. */
export function irPara(etapa, { real = true } = {}) {
    const e = comProposta(inicio());
    if (etapa === 'conta') return em(inicio(), 'arranque');
    if (etapa === 'ia') return em(inicio(), 'aviso');
    if (etapa === 'ativar') return em(e, 'automacao');
    if (etapa === 'hora') return em(e, 'estado', { real });
    if (etapa === 'resultado') return em(e, 'estado', { real, instante: guiao({ ...e, real }).length - 1 });
    return inicio();
}

export function etapaDe(e) {
    if (e.fase === 'boas-vindas') return 'boas-vindas';
    if (['arranque', 'utilizador', 'palavra', 'guardadas'].includes(e.fase)) return 'conta';
    if (['automacao', 'a-instalar', 'armar', 'armado'].includes(e.fase)) return 'ativar';
    if (e.fase === 'estado') return e.instante === guiao(e).length - 1 ? 'resultado' : 'hora';
    return 'ia';
}

const VOLTA = { arranque: ['boas-vindas', { pagina: 3 }], utilizador: ['arranque'], palavra: ['arranque'], aviso: ['arranque'], 'a-ler': ['arranque'], escolher: ['arranque'], preferencias: ['escolher'], 'a-propor': ['arranque'], proposta: ['preferencias'], detalhes: ['proposta'], cenarios: ['proposta'] };
const aVoltar = e => (['detalhes', 'cenarios'].includes(e.fase) ? { linha: e.turmaVista } : {}); // os detalhes e os cenários devolvem a proposta como estava

const comSim = e => e.texto.trim().toLowerCase() === 'sim';
function enter(e) {
    switch (e.fase) {
        case 'boas-vindas': return e.pagina < 3 ? { ...e, pagina: e.pagina + 1 } : em(e, 'arranque');
        case 'arranque': return em(e, 'utilizador');
        case 'utilizador': return e.texto === UTILIZADOR ? em(e, 'palavra') : { ...e, texto: UTILIZADOR };
        case 'palavra': return em(e, 'guardadas');
        case 'guardadas': return em(e, 'aviso');
        case 'aviso': return comSim(e) ? em(e, 'a-ler') : e;
        case 'escolher': return e.marcadas.length ? em(e, 'preferencias') : { ...e, nota: 'Marca pelo menos uma UC (Espaço).' };
        case 'preferencias': return em(comProposta({ ...e, cenario: null }), 'a-propor');
        case 'proposta': return comSim(e) ? em(e, 'a-aplicar') : e;
        case 'detalhes': return em(e, 'proposta', aVoltar(e));
        case 'cenarios': return em(comProposta({ ...e, cenario: e.linha ? e.cenarios[e.linha - 1].id : null }), 'a-propor');
        case 'automacao': return comSim(e) ? em(e, 'a-instalar') : e;
        case 'armar': return e.texto.trim() ? em(e, 'armado', { real: comSim(e) }) : e; // o campo vazio não conta como resposta
        case 'armado': return em(e, 'estado', { instante: 0, corre: false });
        case 'estado': return e.instante === 0 && !e.corre ? { ...e, corre: true, instante: 1 } : e;
        default: return e;
    }
}

const alternar = (lista, codigo) => UCS.map(u => u.codigo).filter(c => (c === codigo ? !lista.includes(c) : lista.includes(c)));

/**
 * @param {ReturnType<typeof inicio>} e
 * @param {string} t 'Enter', 'Esc', 'cima', 'baixo', 'esquerda', 'direita', 'espaco', 'apagar', uma letra, 'sim' (escreve-o de uma vez), 'uc:N' ou 'pref:N' ou 'dia:N' (um toque na linha), 'de-novo'
 */
export function tecla(antes, t) {
    const e = antes.tecla ? { ...antes, tecla: null } : antes;
    if (t === 'de-novo') return inicio();
    if (t === 'Enter') return enter(e);
    if (t === 'Esc') { const [fase, mais] = VOLTA[e.fase] ?? []; return fase ? em(e, fase, mais ?? aVoltar(e)) : e; }
    if (e.fase === 'boas-vindas') {
        if (t === 'direita') return e.pagina < 3 ? enter(e) : e;
        if (t === 'esquerda') return { ...e, pagina: Math.max(0, e.pagina - 1) };
        return t === 's' ? em(e, 'arranque') : e;
    }
    if (e.fase === 'arranque') return t === 'c' ? enter(e) : e;
    if (e.fase === 'proposta' && t === 'd' && e.texto === '') return em(e, 'detalhes', { turmaVista: e.linha });
    if (e.fase === 'proposta' && t === 'c' && e.texto === '' && e.cenarios.length) return em(e, 'cenarios', { turmaVista: e.linha });
    const passo = t === 'baixo' ? 1 : t === 'cima' ? -1 : 0, ultima = { proposta: e.proposta?.escolhas.length - 1, estado: e.proposta?.escolhas.length - 1, cenarios: e.cenarios.length, detalhes: Infinity }[e.fase];
    if (passo && ultima !== undefined) return { ...e, linha: Math.min(ultima, Math.max(0, e.linha + passo)) };
    if (e.fase === 'cenarios') { const toque = /^cen:([0-3])$/.exec(t); return toque && Number(toque[1]) <= ultima ? { ...e, linha: Number(toque[1]) } : e; }
    if (e.fase === 'estado') { const toque = /^alvo:(\d)$/.exec(t); return toque ? { ...e, linha: Math.min(ultima, Number(toque[1])) } : /^[eircd/?]$/.test(t) ? { ...e, tecla: t } : e; }
    if (COM_CAMPO.has(e.fase)) {
        if (t === 'sim') return { ...e, texto: 'sim' };
        if (t === 'nao') return { ...e, texto: 'não' };
        if (t === 'apagar') return { ...e, texto: e.texto.slice(0, -1) };
        const letra = t === 'espaco' ? ' ' : t;
        return [...letra].length === 1 && e.texto.length < MAXIMO_DO_CAMPO ? { ...e, texto: e.texto + letra } : e;
    }
    if (e.fase === 'escolher') {
        const s = { ...e, nota: null };
        if (t === 'cima') return { ...s, posicao: Math.max(0, e.posicao - 1) };
        if (t === 'baixo') return { ...s, posicao: Math.min(UCS.length - 1, e.posicao + 1) };
        if (t === 'espaco') return { ...s, marcadas: alternar(e.marcadas, UCS[e.posicao].codigo) };
        if (t === 'a') return { ...s, marcadas: e.marcadas.length === UCS.length ? [] : UCS.map(u => u.codigo) };
        const toque = /^uc:([0-4])$/.exec(t);
        return toque ? { ...s, posicao: Number(toque[1]), marcadas: alternar(e.marcadas, UCS[Number(toque[1])].codigo) } : e;
    }
    if (e.fase === 'preferencias') {
        const p = e.preferencias;
        const dia = /^dia:([0-5])$/.exec(t), linha = /^pref:([1-5])$/.exec(t);
        const novas = dia ? teclaNasPreferencias({ ...p, linha: 0, dia: Number(dia[1]) }, { espaco: true })
            : linha ? teclaNasPreferencias({ ...p, linha: Number(linha[1]) }, { espaco: true })
                : teclaNasPreferencias(p, { cima: t === 'cima', baixo: t === 'baixo', esquerda: t === 'esquerda', direita: t === 'direita', espaco: t === 'espaco' });
        return { ...e, preferencias: novas };
    }
    return e;
}

/** Quanto falta (em ms) para o ecrã avançar sozinho, ou `null` se espera pela pessoa. */
export function espera(e) {
    if (e.fase === 'utilizador') return e.texto === UTILIZADOR ? null : 45;
    if (e.fase === 'a-instalar') return 1300;
    if (LEITURAS[e.fase]) return 750;
    if (e.fase === 'estado' && e.corre) { const g = guiao(e); return e.instante < g.length - 1 ? g[e.instante].dura : null; }
    return null;
}

export function passar(e) {
    if (espera(e) === null) return e;
    if (e.fase === 'utilizador') return { ...e, texto: UTILIZADOR.slice(0, e.texto.length + 1) };
    if (e.fase === 'estado') return { ...e, instante: e.instante + 1 };
    const { registo, depois } = LEITURAS[e.fase];
    return e.passo < registo.length ? { ...e, passo: e.passo + 1 } : em(e, depois);
}

// ── A hora H ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// O que o ecrã mostra vem de factos: os que o agendador, o canal ao vivo, o estado e a leitura guardada teriam a cada instante. Um teste escreve esses
// ficheiros, lê-os com o código do sniper e compara os dois ecrãs, célula a célula (`cli/test/r571-site-igual-a-cli.test.js`).
export const PONTOS = [['T-60', '15:46:00'], ['T-10', '16:36:00'], ['T-2', '16:44:00']];
export const CORRIDA = { pid: 4242, inicio: '14:02:40', leitura: '09:41:20', desvioMs: 12, incertezaMs: 8 };
const VERIFICACOES = ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos'];
export const HOST = [['Sistema', 'plataforma suportada'], ['Corrente', 'ligado à corrente'], ['Rede', 'relógio do servidor acessível'], ['Disco', '48210 MB livres; mínimo 250 MB'], ['Caffeinate', 'asserção de sono do caffeinate ativa neste processo']];
const segundos = hms => hms.split(':').reduce((n, x) => n * 60 + Number(x), 0);
const FALTA = hms => segundos(`${HORA_H}:00`) - segundos(hms);
const contar = s => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const depois = (hms, s) => { const n = segundos(hms) + s; return [n / 3600, (n % 3600) / 60, n % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':'); };

/**
 * Os instantes do dia, da espera ao resultado, com `dura`, os ms que cada um fica à vista. `feitas`: a turma em que cada UC ficou; `emCurso`: a que se está a tentar; `pedidos`: quantos o
 * canal ao vivo contou. A turma com menos vagas, das que têm alternativa, esgota à abertura: é aí que se vê o plano B.
 */
export function guiao(e) {
    const real = e.real !== false, { escolhas } = e.proposta;
    const esgota = real ? escolhas.filter(x => x.alternativas.length).sort((a, b) => a.turma.vagas - b.turma.vagas)[0] : null;
    const linhas = (hora, ...textos) => textos.map(texto => ({ hora, texto }));
    const fotos = [];
    const foto = (dura, { novas = [], ...mudar }) => {
        const antes = fotos.at(-1) ?? { fase: 'espera', pontos: 0, registo: [], feitas: {}, esgotadas: {}, vagasEm: {}, emCurso: null, pedidos: 0, tempos: {} };
        const { emCurso, agora = antes.agora } = mudar, tempos = emCurso ? { ...antes.tempos, [emCurso.uc]: { ...antes.tempos[emCurso.uc], [emCurso.etapa]: agora } } : antes.tempos; // como o núcleo: a hora a que cada etapa começou
        const vagasEm = mudar.esgotadas ? { ...antes.vagasEm, ...Object.fromEntries(Object.keys(mudar.esgotadas).map(uc => [uc, agora])) } : antes.vagasEm;
        fotos.push({ ...antes, ...mudar, tempos, vagasEm, registo: [...antes.registo, ...novas], dura });
    };
    const doHost = (ponto, hora) => HOST.map(([nome, detalhe]) => ({ hora, texto: `[OK] Host ${ponto}— ${nome}: ${detalhe}` }));
    const faltam = hms => `Faltam ${(FALTA(hms) / 60).toFixed(1)} minutos. A verificar de novo em 30s...`;
    foto(0, { agora: '14:32:00', novas: [
        ...linhas('14:02:40', `Lock do agendador adquirido. PID ${CORRIDA.pid}.`), ...linhas('14:02:41', `Alvo de execução: ${DIA_H}T${HORA_H}:00.000Z (${DIA_H} ${HORA_H})`, `Relógio alinhado pelo cabeçalho Date do servidor (offset ${CORRIDA.desvioMs} ms ± ${CORRIDA.incertezaMs} ms).`),
        ...doHost('', '14:02:41'), ...linhas('14:02:41', 'Aquecimento 5 minutos antes.', faltam('14:02:41')), ...linhas('14:32:00', faltam('14:32:00'))] });
    foto(1300, { agora: '15:46:48', fase: 'pontos', pontos: 1, novas: [...linhas('15:02:00', faltam('15:02:00')), ...doHost('T-60 ', '15:46:00'), ...linhas('15:46:21', 'OK: login, UCs e turmas'), ...linhas('15:46:34', 'OK: verificar horários'), ...linhas('15:46:47', 'OK: o bot entende as páginas', 'Ponto T-60: tudo certo.')] });
    foto(1300, { agora: '16:36:40', pontos: 2, novas: [...doHost('T-10 ', '16:36:00'), ...linhas('16:36:14', 'OK: login, UCs e turmas'), ...linhas('16:36:26', 'OK: verificar horários'), ...linhas('16:36:39', 'OK: o bot entende as páginas', 'Ponto T-10: tudo certo.')] });
    foto(1300, { agora: '16:44:01', fase: 'inscrever', pontos: 3, pedidos: 14, novas: [...linhas('16:41:00', 'A iniciar o aquecimento do browser e da sessão...'), ...linhas('16:41:06', 'Sessão aquecida; a aguardar abertura durante até 5 min.'), ...linhas('16:43:37', 'Keep-alive concluído; sessão ativa.'), ...doHost('T-2 ', '16:44:00'), ...linhas('16:44:01', 'Ponto T-2: tudo certo.')] });
    for (const s of [3, 2, 1]) foto(700, { agora: `16:45:5${10 - s}`, pedidos: 23 - s });
    let hora = `${HORA_H}:00`, pedidos = 22;
    foto(500, { agora: hora, pedidos, emCurso: { uc: escolhas[0].uc, etapa: 'abrir', turma: null } });
    escolhas.forEach((x, i) => {
        const final = x === esgota ? x.alternativas[0] : x.turma, passo = (dura, etapa, mais = {}) => foto(dura, { agora: hora, pedidos: pedidos += 2, emCurso: { uc: x.uc, etapa, turma: etapa === 'abrir' ? null : final.codigo }, ...mais });
        const aberta = linhas(hora, `[${x.uc}] Coluna "Inscrever" detetada! A tentar inscrever...`, `[${x.uc}] A tentar a turma ${x.turma.codigo}...`);
        if (i) passo(200, 'abrir');
        if (x === esgota) passo(1700, 'abrir', { esgotadas: { [x.uc]: x.turma.codigo }, novas: [...aberta, ...linhas(hora, `Turma "${x.turma.codigo}" sem vagas ("Sem vagas" na coluna Inscrever).`, `[${x.uc}] Turma ${x.turma.codigo} não disponível/encontrada — próxima opção.`)] });
        passo(260, 'marcar', { novas: x === esgota ? linhas(hora, `[${x.uc}] A tentar a turma ${final.codigo}...`) : aberta });
        hora = depois(hora, 1);
        if (real) { passo(260, 'gravar'); passo(260, 'confirmar'); hora = depois(hora, 1); }
        passo(650, real ? 'confirmada' : 'simulada', { feitas: { ...fotos.at(-1).feitas, [x.uc]: final.codigo }, novas: linhas(hora, real ? `Confirmado na lista de inscrições: ${x.uc} aparece com a turma ${final.codigo} ("${final.codigo}").` : '[DRY RUN] Sem clique em "Gravar".') });
    });
    foto(0, { agora: '16:46:40', fase: 'terminado', fimEm: depois(hora, 1), emCurso: null, novas: linhas(depois(hora, 1), 'Resumo final:', ...escolhas.map(x => `${x.uc}: sucesso (${(x === esgota ? x.alternativas[0] : x.turma).codigo}${real ? '' : ', simulado'})`), 'inscrever.js terminou normalmente.') });
    return fotos;
}

/** O que o canal ao vivo tem num instante: o da corrida, desde o aquecimento; antes dela, o da última leitura do iA, já parado. */
export function canalDe(f) {
    const pedidos = f.pedidos || 46, ms = respostasDeExemplo(pedidos), ordem = [...ms].sort((a, b) => a - b);
    return { ativo: f.fase === 'inscrever', atualizadoEm: f.fase === 'terminado' ? f.fimEm : f.pedidos ? f.agora : CORRIDA.leitura, ms,
        ligacao: { pedidos, recusados: 0, falhados: 0, ultimaMs: ms.at(-1), medianaMs: ordem[Math.floor(ordem.length / 2)], minimaMs: ordem[0], maximaMs: ordem.at(-1), ritmo: 'maximo' } };
}

/** O estado da CLI no instante da demonstração, com o que os painéis mostram de cada cadeira (R568). */
export function estadoDaCli(e) {
    const f = guiao(e)[e.instante], real = e.real !== false, { escolhas } = e.proposta, n = escolhas.length, prontos = Object.keys(f.feitas).length;
    const falta = FALTA(f.agora), terminou = f.fase === 'terminado', em = hms => `${DIA_H}T${hms}.000Z`, canal = canalDe(f);
    const textoDoModo = real ? 'Gravação real: o bot vai inscrever no site à abertura.' : 'Simulação: nada será gravado no site.', aInscrever = real ? 'Gravação real: o bot está a inscrever no site.' : textoDoModo;
    const vistas = f.pontos ? VERIFICACOES : VERIFICACOES.slice(0, 2), seguinte = PONTOS[f.pontos];
    const veredicto = terminou ? (real ? { selo: { tom: 'sucesso', texto: 'CONCLUÍDO' }, titulo: `${n} de ${n} inscritas`, subtitulo: 'Todas as inscrições estão confirmadas na lista do site.' } : { selo: { tom: 'dados', texto: 'SIMULADO' }, titulo: `${n} de ${n} simuladas · nada gravado`, subtitulo: 'Nenhuma inscrição foi feita no site.' })
        : f.fase === 'inscrever' ? (falta > 0 ? { selo: { tom: 'sucesso', texto: 'EM POSIÇÃO' }, titulo: 'Sessão aberta, à espera da abertura', subtitulo: aInscrever }
            : prontos < n ? { selo: { tom: 'dados', texto: 'A INSCREVER' }, titulo: `A inscrever · ${prontos}/${n}`, subtitulo: aInscrever }
                : real ? { selo: { tom: 'sucesso', texto: 'CONCLUÍDO' }, titulo: `${n} de ${n} inscritas`, subtitulo: 'Todas as inscrições estão confirmadas na lista do site.' } : { selo: { tom: 'dados', texto: 'SIMULADO' }, titulo: `${n} de ${n} simuladas · nada gravado`, subtitulo: 'Nenhuma inscrição foi feita no site.' })
            : f.pontos ? { selo: { tom: 'sucesso', texto: 'EM POSIÇÃO' }, titulo: 'Pronto para a hora H', subtitulo: textoDoModo }
                : { selo: { tom: 'dados', texto: 'A AGUARDAR' }, titulo: 'A aguardar a hora H', subtitulo: `Verificações lidas: 2 de 6. Sem dados de: ${VERIFICACOES.slice(2).join(', ')}.` };
    const turmaDe = x => { const codigo = f.feitas[x.uc] ?? (canal.ativo && f.emCurso?.uc === x.uc ? f.emCurso.turma : null); return x.alternativas.find(t => t.codigo === codigo) ?? x.turma; };
    const atuais = escolhas.map(x => { const agora = turmaDe(x); return { ...x, turma: agora, planoB: agora !== x.turma, alternativas: [x.turma, ...x.alternativas].filter(t => t !== agora) }; });
    const vagasDe = (x, t) => (f.esgotadas[x.uc] === t.codigo ? 0 : t.vagas);
    const estado = {
        id: 'real', botACorrer: !terminou, modo: real ? 'gravacao' : 'simulacao', agora: f.agora, hora: f.agora.slice(0, 5), horaH: HORA_H, diaH: 'hoje', janela: f.fase === 'inscrever' || (!terminou && falta > 0 && falta <= 600), ...veredicto,
        contador: terminou ? `encerrado ${f.fimEm.slice(0, 5)}` : falta > 0 ? `T-${contar(falta)}` : `H+${contar(-falta)}`, contagem: `${prontos}/${n}`, selecionado: 0,
        prontidao: VERIFICACOES.map(nome => ({ nome, ok: vistas.includes(nome) ? true : null })), pontos: PONTOS.map(([nome, hora], i) => ({ nome: nome.padEnd(4), hora, feito: i < f.pontos })),
        situacao: terminou ? ['Processo parado', 'sem próxima ronda'] : f.fase !== 'inscrever' ? ['A aguardar a abertura', `próximo ponto: ${seguinte[0]} às ${seguinte[1]}`] : falta > 0 ? ['A aguardar a abertura', 'sessão aberta'] : ['A inscrever', ''],
        alvos: escolhas.map(x => { const codigo = f.feitas[x.uc]; return !codigo ? { nome: x.uc, simbolo: '○', estado: 'em mira', detalhe: 'por inscrever' } : real ? { nome: x.uc, simbolo: '✓', estado: 'assegurado', detalhe: `turma ${codigo}` } : { nome: x.uc, simbolo: '◇', estado: 'simulado', detalhe: `turma ${codigo} · nada gravado` }; }),
        registo: terminou ? [{ hora: '--:--:--', texto: 'sem corrida em curso' }] : f.registo.slice(-40)
    };
    const detalhes = [...HOST.map(([nome, detalhe]) => ({ nome, ok: true, detalhe, em: em(PONTOS[f.pontos - 1]?.[1] ?? '14:02:41') })), ...(f.pontos ? ['Sessão', 'Horários', 'Página'].map(nome => ({ nome, ok: true, em: em(f.pontos > 1 ? '16:36:39' : '15:46:47') })) : [])];
    return juntarPainel(estado, {
        em: em(f.agora), configuracao: 'ok', aberturas: [{ em: em(`${HORA_H}:00`), cadeiras: null }], leitura: { em: em(CORRIDA.leitura), cadeiras: n, turmas: escolhas.reduce((s, x) => s + UCS.find(u => u.nome === x.uc).turmas.length, 0) },
        verificacaoDiaria: { disponivel: true, ativa: true, ultima: null }, medidas: {},
        agendador: { iniciadoEm: em(CORRIDA.inicio), horaH: em(`${HORA_H}:00`), desvioRelogioMs: CORRIDA.desvioMs, incertezaRelogioMs: CORRIDA.incertezaMs, verificacoes: detalhes },
        aoVivo: { ativo: canal.ativo, atualizadoEm: em(canal.atualizadoEm), ensaio: false, origem: canal.ativo || terminou ? 'inscrever' : 'leitura', alvoEm: em(`${HORA_H}:00`), cadeiras: Object.entries(f.tempos).map(([nome, tempos]) => ({ nome, tempos: Object.fromEntries(Object.entries(tempos).map(([etapa, hms]) => [etapa, em(hms)])) })), ligacao: { ...canal.ligacao, amostras: canal.ms.map(ms => ({ em: '', estado: 200, ms })) } },
        cadeiras: atuais.map(x => ({ nome: x.uc, sigla: x.sigla, etapa: canal.ativo && f.emCurso?.uc === x.uc ? f.emCurso.etapa : null, tempos: {}, escolhas: [{ tipo: x.tipo, turma: x.turma.codigo, alternativas: x.alternativas.map(t => t.codigo), vagas: vagasDe(x, x.turma), vagasEm: em(f.vagasEm[x.uc] ?? CORRIDA.leitura), planoB: x.planoB,
            sala: `Sala ${x.turma.edificio}.${x.turma.codigo.at(-1)}`, alternativasVagas: Object.fromEntries(x.alternativas.map(t => [t.codigo, vagasDe(x, t)])), horario: horarioDa(x.turma) }] })),
        semana: { aulas: aulasDa({ ...e, proposta: { ...e.proposta, escolhas: atuais } }), alternam: [], semHorario: [] }
    });
}

// O guia, por baixo do terminal: o que se está a ver, em palavras do site, e o que carregar a seguir. Aqui não fala a CLI.
const B = (nome, t) => ({ nome, tecla: t });
const pedirSim = (e, porque) => (comSim(e) ? { ...porque, outros: [], botoes: [B('Confirmar', 'Enter')] } : { ...porque, botoes: [B('Escrever «sim»', 'sim')] });
const NO_SNIPER = 'Esta tecla abre um ecrã do sniper instalado. Na demonstração, o que se vê é a hora H.';
const GUIA = {
    'boas-vindas': e => ({ texto: ['É isto que aparece na primeira vez que abres o sniper: um assistente que te leva do zero ao horário pronto.', 'Três passos: tu escolhes, o sniper espera, e à hora certa inscreve-te.', 'Só precisas da conta que já usas no InforEstudante.', 'A conta primeiro, o iA depois. E está pronto.'][e.pagina], botoes: [B(e.pagina === 3 ? 'Começar' : 'Seguinte', 'Enter')] }),
    arranque: () => ({ texto: 'O sniper vê o que falta e pede-to. Ainda não sabe quem és.', botoes: [B('Continuar', 'Enter')] }),
    utilizador: () => ({ texto: 'Na demonstração o utilizador é inventado e escreve-se sozinho. Não escrevas aqui o teu.', botoes: [B('Confirmar', 'Enter')] }),
    palavra: () => ({ texto: 'No sniper a sério, a palavra-passe não aparece no ecrã e fica só no teu computador. Aqui não se escreve nenhuma.', botoes: [B('Continuar', 'Enter')] }),
    guardadas: () => ({ texto: 'A conta está ligada. A partir daqui, o iA trata do resto.', botoes: [B('Chamar o iA', 'Enter')] }),
    aviso: e => pedirSim(e, { texto: 'O sniper nunca avança sem ti: cada passo que conta pede um «sim» escrito.' }),
    'a-ler': () => ({ texto: 'O iA entra na conta e lê as tuas UCs. Na demonstração, as cinco são inventadas.', botoes: [] }),
    escolher: () => ({ texto: 'As tuas UCs, já marcadas. Tira as que não queres: toca numa linha ou usa as setas e o espaço.', botoes: [B('Seguir com estas', 'Enter')] }),
    preferencias: e => ({ texto: e.preferencias.livres.length || e.preferencias.periodo !== 'qualquer' ? 'Muda o que quiseres: a proposta segue mesmo as tuas respostas.' : 'Experimenta: marca a sexta como dia sem aulas, ou pede aulas só de manhã. A proposta muda contigo.', botoes: [B('Pedir a proposta', 'Enter')] }),
    'a-propor': () => ({ texto: 'O iA lê as turmas e os horários e procura a combinação que melhor te serve.', botoes: [] }),
    proposta: e => pedirSim(e, { texto: 'A tua semana, com uma cor por UC. Por baixo, as vagas e os planos B de cada turma. Só fica guardada com o teu «sim».', outros: [B('Ver os detalhes', 'd'), ...(e.cenarios.length ? [B('Outros cenários', 'c')] : []), B('Mudar respostas', 'Esc')] }),
    detalhes: () => ({ texto: 'O porquê de cada turma e o que muda na configuração.', botoes: [B('Voltar à proposta', 'Enter')] }),
    cenarios: () => ({ texto: 'O mesmo horário com outro compromisso. Escolhe com as setas ou toca numa linha: a proposta volta a fazer-se com ele.', botoes: [B('Propor com este', 'Enter')], outros: [B('Voltar à proposta', 'Esc')] }),
    'a-aplicar': () => ({ texto: 'A guardar a configuração.', botoes: [] }),
    automacao: e => pedirSim(e, { texto: 'Com isto, o Mac acorda sozinho antes da hora H e o sniper arranca sem ti.' }),
    'a-instalar': () => ({ texto: 'A preparar o Mac para o dia.', botoes: [] }),
    armar: e => ({ ...pedirSim(e, { texto: 'O último «sim» é o que conta: sem ele, o sniper só simula e não grava nada.' }), ...(e.texto ? {} : { outros: [B('Ficar em simulação', 'nao')] }), ...(e.texto ? { botoes: [B('Confirmar', 'Enter')] } : {}) }),
    armado: e => ({ texto: e.real ? 'Está armado. Agora é só esperar pelo dia.' : 'Fica em simulação: no dia faz tudo, menos gravar.', botoes: [B('Ver o ecrã do dia', 'Enter')] }),
    estado: e => {
        const g = guiao(e), s = g[e.instante], ultimo = s.registo.at(-1).texto;
        if (e.instante === g.length - 1) return { texto: e.real === false ? 'Um ensaio do princípio ao fim, sem tocar nas tuas inscrições.' : 'Estás inscrito, e a notificação já está no telemóvel. Tu não carregaste em nada.', botoes: [], fim: true };
        if (!e.corre) return { texto: 'Faltam duas horas. O sniper está à espera; na demonstração, o tempo passa depressa.', botoes: [B('Avançar até à hora H', 'Enter')] };
        if (/não disponível/.test(ultimo)) return { texto: 'A turma favorita esgotou. O sniper passa logo ao plano B.', botoes: [] };
        if (/^16:46/.test(s.agora)) return { texto: 'As inscrições abriram: uma UC a seguir à outra, cada uma confirmada na lista.', botoes: [] };
        return { texto: 'A 60 e a 10 minutos confere a sessão, os horários e a página; a 2 minutos, o computador, a rede e o relógio.', botoes: [] };
    }
};

/** O que a página mostra à volta do terminal: o modo, a hora, o guia, os botões e a notificação. O ecrã é de `ecras.mjs`. */
export function desenhar(e) {
    const s = e.fase === 'estado' ? estadoDaCli(e) : null;
    const guia = e.tecla ? { ...GUIA[e.fase](e), texto: NO_SNIPER } : GUIA[e.fase](e);
    const acabou = etapaDe(e) === 'resultado';
    const n = e.proposta?.escolhas.length;
    return {
        modo: s ? (e.real === false ? 'SIMULAÇÃO' : 'GRAVAÇÃO REAL') : e.fase === 'armado' && e.real ? 'GRAVAÇÃO REAL' : 'SIMULAÇÃO',
        hora: s ? s.agora : '09:41',
        guia: guia.texto, botoes: guia.botoes, outros: guia.outros ?? [], fim: Boolean(guia.fim),
        notificacao: acabou ? (e.real === false ? `${n} de ${n} turmas simuladas, nada gravado` : `${n} de ${n} turmas inscritas e confirmadas`) : null
    };
}
