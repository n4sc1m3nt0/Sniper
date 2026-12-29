// R559 (D487): o motor da demonstração do site. Puro: recebe teclas e a passagem do tempo, devolve o estado seguinte e o que se desenha; não
// toca no DOM, não pede nada à rede e não guarda nada. Os textos são os da CLI (`cli/test/r559-demonstracao-do-site.test.js` compara cada ecrã com
// o verdadeiro); as preferências, a grelha e os estados vêm dos próprios ficheiros dela. As UCs, as turmas e a conta são inventadas.
import { PREFERENCIAS_INICIAIS, teclaNasPreferencias, linhasDasPreferencias } from '../../../cli/src/preferencias-do-ia.js';
import { coresPorSigla, linhasEmGrelha, linhasDosDetalhes, resumoDasMudancas, semanaEmBlocos } from '../../../cli/src/grelha.js';
import { ESTADOS_DEMO } from '../../../cli/src/dados-demo.js';
import { POUCAS_VAGAS, contagemDaHoraH, juntarPainel, painelDeDemonstracao, passoFeito, semanaDoEstado, turmasDe, vagasDe } from '../../../cli/src/dados-dos-paineis.js';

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

const turma = (codigo, dia, inicio, fim, vagas, edificio) => ({ codigo, dia, inicio, fim, vagas, edificio });
export const UCS = [
    { codigo: '01001101', nome: 'Álgebra Linear', sigla: 'AL', tipo: 'TP', turmas: [turma('TP1', 'seg', '09:00', '11:00', 14, 'A'), turma('TP2', 'ter', '09:00', '11:00', 12, 'A'), turma('TP3', 'qui', '14:00', '16:00', 20, 'B'), turma('TP4', 'sex', '11:00', '13:00', 25, 'A')] },
    { codigo: '01001102', nome: 'Programação II', sigla: 'PII', tipo: 'PL', turmas: [turma('PL1', 'qua', '11:00', '13:00', 18, 'B'), turma('PL2', 'sex', '09:00', '11:00', 22, 'B'), turma('PL3', 'seg', '16:00', '18:00', 9, 'B'), turma('PL4', 'ter', '14:00', '16:00', 16, 'A')] },
    { codigo: '01001103', nome: 'Bases de Dados', sigla: 'BD', tipo: 'PL', turmas: [turma('PL1', 'sex', '14:00', '16:00', 19, 'B'), turma('PL2', 'ter', '11:00', '13:00', 8, 'B'), turma('PL3', 'seg', '11:00', '13:00', 15, 'A'), turma('PL4', 'qui', '16:00', '18:00', 21, 'B')] },
    { codigo: '01001104', nome: 'Redes de Computadores', sigla: 'RC', tipo: 'TP', turmas: [turma('TP1', 'qui', '09:00', '11:00', 6, 'A'), turma('TP2', 'seg', '14:00', '16:00', 17, 'B'), turma('TP3', 'qua', '09:00', '11:00', 11, 'B'), turma('TP4', 'sex', '16:00', '18:00', 23, 'A')] },
    { codigo: '01001105', nome: 'Sistemas Operativos', sigla: 'SO', tipo: 'PL', turmas: [turma('PL1', 'ter', '16:00', '18:00', 13, 'A'), turma('PL2', 'qui', '11:00', '13:00', 10, 'A'), turma('PL3', 'sex', '11:00', '13:00', 24, 'B'), turma('PL4', 'qua', '14:00', '16:00', 14, 'B')] }
];

// ── A proposta: experimenta todas as combinações e fica com a que menos falha as preferências. ──────────────────────────────────────
const minutos = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
const chocam = (a, b) => a.dia === b.dia && minutos(a.inicio) < minutos(b.fim) && minutos(b.inicio) < minutos(a.fim);
const JANELAS = { manha: ['08:00', '13:00'], tarde: ['13:00', '20:00'], noite: ['18:00', '23:59'] };
const naJanela = (t, periodo) => minutos(t.inicio) >= minutos(JANELAS[periodo][0]) && minutos(t.fim) <= minutos(JANELAS[periodo][1]);

function custoDaTurma(t, p) {
    return (p.livres.includes(t.dia) ? 1000 : 0) + (p.periodo !== 'qualquer' && !naJanela(t, p.periodo) ? 200 : 0) + (30 - t.vagas) / 100;
}

function custoDoHorario(turmas, p) {
    let custo = turmas.reduce((n, t) => n + custoDaTurma(t, p), 0);
    for (const dia of new Set(turmas.map(t => t.dia))) {
        const doDia = turmas.filter(t => t.dia === dia).sort((a, b) => minutos(a.inicio) - minutos(b.inicio));
        custo += 1 + Math.max(0, doDia.length - 2) * 3; // menos dias com aulas, se o resto empatar, mas sem encher um
        const horas = doDia.reduce((n, t) => n + minutos(t.fim) - minutos(t.inicio), 0) / 60;
        if (p.horas !== 'qualquer' && horas > Number(p.horas)) custo += 50;
        doDia.slice(1).forEach((t, i) => {
            const intervalo = minutos(t.inicio) - minutos(doDia[i].fim);
            if (p.buracos && intervalo > 90) custo += 40;
            if (p.edificio && intervalo < 30 && t.edificio !== doDia[i].edificio) custo += 30;
        });
        const almoco = [...Array(4)].some((_, i) => { const de = 720 + i * 30; return doDia.every(t => minutos(t.fim) <= de || minutos(t.inicio) >= de + 60); });
        if (p.almoco && !almoco) custo += 60;
    }
    return custo;
}

const motivosDa = (t, p) => [
    ...(p.livres.includes(t.dia) ? [`aula num dia livre (${t.dia})`] : []),
    ...(p.periodo === 'qualquer' ? [] : [naJanela(t, p.periodo) ? 'dentro de janela preferida' : 'fora das janelas preferidas'])
];

/** @param {string[]} codigos as UCs marcadas @param {typeof PREFERENCIAS_INICIAIS} p */
export function propor(codigos, p) {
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
    `${x.uc} ${x.tipo}: ${x.turma.codigo}  (${x.turma.dia} ${Number(x.turma.inicio.slice(0, 2))}h; vagas ${x.turma.vagas})${x.motivos.length ? `  ${x.motivos.join('; ')}` : ''}`,
    ...(x.alternativas.length ? [`    alternativas: ${x.alternativas.map(t => t.codigo).join(', ')}`] : [])
];
const mudancas = e => [
    ...e.proposta.escolhas.map(x => ({ sinal: '+', texto: `${x.uc}: ${x.tipo}: ${[x.turma, ...x.alternativas].map(t => t.codigo).join(', ')}` })),
    { sinal: '~', texto: `Preferências: sem preferências -> ${linhaDasPreferencias(e.preferencias)}` }
];
const aulasDa = e => e.proposta.escolhas.map(x => ({ dia: x.turma.dia, inicio: x.turma.inicio, fim: x.turma.fim, fixa: false, rotulo: `${x.sigla} ${x.turma.codigo}` }));

/** A proposta como a CLI a lê do núcleo. */
const propostaDa = e => ({
    aulas: aulasDa(e), linhas: e.proposta.escolhas.flatMap(textoDaEscolha), diff: { estado: 'mudancas', itens: mudancas(e) },
    turmas: e.proposta.escolhas.map(x => ({ sigla: x.sigla, uc: x.uc, tipo: x.tipo, codigo: x.turma.codigo, vagas: x.turma.vagas, planosB: x.alternativas.map(t => t.codigo) }))
});

/** O que o núcleo escreveria para a CLI ler: serve ao teste que põe o iA verdadeiro no mesmo passo. */
export const linhasDasUcs = () => [...UCS.map(u => `UC ${u.codigo} ${u.nome}`), `UCs: ${UCS.length}`];
export const linhasDaProposta = e => ['PROPOSTA', ...e.proposta.escolhas.flatMap(textoDaEscolha), `Hora H: ${DIA_H} ${HORA_H}`, 'Proposta escrita em config.proposto.json. O config.json não foi alterado.',
    ...mudancas(e).map(d => `DIFF ${d.sinal} ${d.texto}`), ...aulasDa(e).map(a => `AULA ${a.dia} ${a.inicio} ${a.fim} 0 ${a.rotulo}`), ...propostaDa(e).turmas.map(t => `TURMA ${t.sigla} | ${t.uc} | ${t.tipo} | ${t.codigo} | ${t.vagas} | ${t.planosB.join(', ')}`)];

// ── O estado e as teclas ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const ETAPAS = [
    { id: 'boas-vindas', nome: 'Boas-vindas' }, { id: 'conta', nome: 'A conta' }, { id: 'ia', nome: 'O horário' },
    { id: 'ativar', nome: 'Ativar' }, { id: 'hora', nome: 'A hora H' }, { id: 'resultado', nome: 'O resultado' }
];
const MAXIMO_DO_CAMPO = 20;
const LEITURAS = {
    'a-ler': { titulo: 'iA · a ler a lista', frases: ['A arrancar…', 'A entrar na conta…', 'A ler a lista de UCs…'], depois: 'escolher' },
    'a-propor': { titulo: 'iA · a propor', frases: ['A ler as UCs escolhidas…', 'A ler as turmas e os horários…', 'A comparar os horários…'], depois: 'proposta' },
    'a-aplicar': { titulo: 'iA · a guardar', frases: ['A escrever a configuração…'], depois: 'automacao' },
    'a-instalar': { titulo: null, frases: [''], depois: 'armar' }
};
const COM_CAMPO = new Set(['aviso', 'proposta', 'automacao', 'armar']);

const NOVO = { fase: 'boas-vindas', pagina: 0, texto: '', passo: 0, marcadas: UCS.map(u => u.codigo), posicao: 0, nota: null, preferencias: PREFERENCIAS_INICIAIS, proposta: null, real: null, instante: 0, corre: false };
export const inicio = () => ({ ...NOVO });
const em = (e, fase, mais = {}) => ({ ...e, fase, texto: '', passo: 0, nota: null, ...mais });
const comProposta = e => ({ ...e, proposta: propor(e.marcadas, e.preferencias) });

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

const VOLTA = { arranque: ['boas-vindas', { pagina: 3 }], utilizador: ['arranque'], palavra: ['arranque'], aviso: ['arranque'], 'a-ler': ['aviso'], escolher: ['aviso'], preferencias: ['escolher'], 'a-propor': ['preferencias'], proposta: ['preferencias'], detalhes: ['proposta'] };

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
        case 'preferencias': return em(comProposta(e), 'a-propor');
        case 'proposta': return comSim(e) ? em(e, 'a-aplicar') : e;
        case 'detalhes': return em(e, 'proposta');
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
export function tecla(e, t) {
    if (t === 'de-novo') return inicio();
    if (t === 'Enter') return enter(e);
    if (t === 'Esc') { const [fase, mais] = VOLTA[e.fase] ?? []; return fase ? em(e, fase, mais) : e; }
    if (e.fase === 'boas-vindas') {
        if (t === 'direita') return e.pagina < 3 ? enter(e) : e;
        if (t === 'esquerda') return { ...e, pagina: Math.max(0, e.pagina - 1) };
        return t === 's' ? em(e, 'arranque') : e;
    }
    if (e.fase === 'arranque') return t === 'c' ? enter(e) : e;
    if (e.fase === 'proposta' && t === 'd' && e.texto === '') return em(e, 'detalhes');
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
    const { frases, depois } = LEITURAS[e.fase];
    return e.passo < frases.length - 1 ? { ...e, passo: e.passo + 1 } : em(e, depois);
}

// ── A hora H ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const exemplo = id => ESTADOS_DEMO.find(x => x.id === id);

/**
 * Os instantes do dia, da espera ao resultado: cada um é um estado da CLI (a forma de `dados-demo.js`) com `dura`, os ms que fica à vista.
 * A turma com menos vagas, das que têm alternativa, esgota à abertura: é aí que se vê o plano B.
 */
export function guiao(e) {
    const real = e.real !== false;
    const { escolhas } = e.proposta;
    const n = escolhas.length;
    const esgota = real ? escolhas.filter(x => x.alternativas.length).sort((a, b) => a.turma.vagas - b.turma.vagas)[0] : null;
    const base = exemplo(real ? 'espera-real' : 'espera');
    const alvo = (x, simbolo, estado, detalhe) => ({ nome: x.uc, simbolo, estado, detalhe });
    const alvos = escolhas.map(x => alvo(x, '○', 'em mira', 'à espera da abertura'));
    const registo = [...base.registo.slice(0, 3), { hora: '14:03:12', texto: `Horários lidos: ${n} UCs, ${escolhas.reduce((s, x) => s + UCS.find(u => u.nome === x.uc).turmas.length, 0)} turmas.` }];
    const fotos = [];
    const foto = (dura, mudar = {}) => {
        const anterior = fotos.at(-1) ?? { ...base, contagem: `0/${n}`, alvos, registo, selecionado: null };
        fotos.push({ ...anterior, ...mudar, dura });
    };
    const dizer = (hora, texto) => ({ agora: hora, hora: hora.slice(0, 5), registo: [...(fotos.at(-1)?.registo ?? registo), { hora, texto }] });
    const pontos = feitos => base.pontos.map((p, i) => ({ ...p, feito: i < feitos }));
    foto(0);
    foto(1100, { ...dizer('15:46:00', 'Verificações do computador: tudo certo.'), contador: 'T-1:00:00', pontos: pontos(1), situacao: ['A aguardar a abertura', 'próximo ponto: T-10 às 16:36'] });
    foto(1100, { ...dizer('16:36:00', 'Verificações do computador: tudo certo.'), contador: 'T-0:10:00', pontos: pontos(2), situacao: ['A aguardar a abertura', 'próximo ponto: T-2 às 16:44'] });
    foto(1100, { ...dizer('16:44:00', 'Sessão válida; a aguardar a abertura.'), contador: 'T-0:02:00', pontos: pontos(3), janela: true, situacao: ['A aguardar a abertura', 'sessão aberta'] });
    for (const s of [3, 2, 1]) foto(700, { agora: `16:45:5${10 - s}`, hora: '16:45', contador: `T-0:00:0${s}` });
    foto(700, { ...dizer('16:46:00', `Abertura detetada. A inscrever ${n} UCs.`), contador: 'H+0:00:00' });
    let feitas = 0, segundo = 0;
    const troca = (i, novo) => fotos.at(-1).alvos.map((a, j) => (j === i ? novo : a));
    const agora = () => `16:46:0${Math.min(9, ++segundo)}`;
    escolhas.forEach((x, i) => {
        const situacao = [`A inscrever: ${x.uc}`, `faltam ${n - feitas}`];
        if (x === esgota) {
            const hora = agora();
            foto(1500, { ...dizer(hora, `${x.uc}: sem vagas em ${x.turma.codigo}.`), contador: `H+0:00:0${segundo}`, situacao: [situacao[0], `a tentar ${x.alternativas[0].codigo}`], alvos: troca(i, alvo(x, '○', 'em mira', `sem vagas em ${x.turma.codigo}`)) });
        }
        const final = x === esgota ? x.alternativas[0] : x.turma;
        const hora = agora();
        feitas++;
        foto(650, {
            ...dizer(hora, real ? `${x.uc}: turma ${final.codigo} confirmada na lista.` : `${x.uc}: simulada, nada gravado.`), contador: `H+0:00:0${segundo}`, contagem: `${feitas}/${n}`, situacao,
            alvos: troca(i, real ? alvo(x, '✓', 'assegurado', `turma ${final.codigo}`) : alvo(x, '◇', 'simulado', `turma ${final.codigo} · nada gravado`))
        });
    });
    const fim = exemplo(real ? 'terminou-real' : 'terminou');
    foto(0, { ...dizer('16:46:10', 'inscrever.js terminou normalmente.'), selo: fim.selo, titulo: real ? `${n} de ${n} inscritas` : `${n} de ${n} simuladas · nada gravado`, subtitulo: fim.subtitulo, contador: fim.contador, situacao: fim.situacao, janela: false });
    return fotos;
}

/** O estado da CLI no instante da demonstração, com o que os painéis mostram de cada cadeira (R568). */
export function estadoDaCli(e) {
    const estado = guiao(e)[e.instante];
    const final = x => { const codigo = /^turma (\S+)/.exec(estado.alvos.find(a => a.nome === x.uc)?.detalhe ?? '')?.[1]; return x.alternativas.find(t => t.codigo === codigo) ?? x.turma; };
    const escolhas = e.proposta.escolhas.map(x => ({ ...x, turma: final(x), alternativas: [x.turma, ...x.alternativas].filter(t => t !== final(x)) }));
    return juntarPainel(estado, {
        ...painelDeDemonstracao(estado),
        cadeiras: escolhas.map(x => ({ nome: x.uc, sigla: x.sigla, etapa: null, tempos: {}, escolhas: [{ tipo: x.tipo, turma: x.turma.codigo, alternativas: x.alternativas.map(t => t.codigo), vagas: x.turma.vagas, vagasEm: null,
            alternativasVagas: Object.fromEntries(x.alternativas.map(t => [t.codigo, t.vagas])), horario: null }] })),
        semana: { aulas: aulasDa({ ...e, proposta: { ...e.proposta, escolhas } }), alternam: [], semHorario: [] }
    });
}

// ── O desenho ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Uma linha é { partes: [texto, cor, forte?][] } e pode trazer `sel` (a linha escolhida), `toque` (a tecla que um toque nela dá) ou `fixa` (não
// quebra). Há ainda { titulo, contagem }, { painel, nota, linhas }, { alvo: partes } (as sete colunas de um alvo; `nomes`: os nomes delas), { conta, cor, lado } (o contador em grande) e { colunas: [linhas, linhas] }.
const L = (...partes) => ({ partes: partes.map(p => (typeof p === 'string' ? [p, 'texto'] : p)) });
const S = texto => L([texto, 'secundario']);
const VAZIA = L('');
const titulo = (nome, contagem = '') => ({ titulo: nome, contagem });
const painel = (nome, nota, linhas) => ({ painel: nome, nota, linhas });
const pedido = (frase, e) => L([`${frase} `, 'vermelho', true], [e.texto, 'texto'], ['▏', 'cursor']);

const BOAS_VINDAS = [
    ['Bem-vindo', ['Em poucos minutos fica tudo pronto para as tuas inscrições.', 'O sniper inscreve-te nas turmas no instante em que as inscrições abrem.']],
    ['Como funciona', ['1. Lê as tuas UCs e propõe o horário; tu confirmas com «sim».', '2. Espera pela hora de abertura e inscreve-te sozinho.', '3. Mostra-te tudo em direto neste ecrã.', 'Para já é uma simulação: nada é gravado no site até ativares o modo real.']],
    ['O que vais precisar', ['O teu utilizador e palavra-passe do InforEstudante. Ficam só neste computador.', 'No dia das inscrições, este computador ligado e acordado à hora de abertura.', 'No telemóvel, a app ntfy, para receberes os avisos (opcional).']]
];
const PASSOS = [['●', 'Conta', 'O teu utilizador e palavra-passe do InforEstudante, guardados só neste computador.'], ['○', 'iA', 'Pergunta o que falta (turmas, ensaio, automação) e cada escrita pede o teu «sim».'], ['○', 'Pronto', 'Voltas ao ecrã de estado quando quiseres.']];

const DESENHOS = {
    'boas-vindas': e => {
        const pontos = L([`Página ${e.pagina + 1} de 4  `, 'secundario'], ...[0, 1, 2, 3].map(i => [i === e.pagina ? '● ' : '○ ', i === e.pagina ? 'marca' : 'secundario']));
        if (e.pagina < 3) { const [nome, paragrafos] = BOAS_VINDAS[e.pagina]; return [titulo(nome), pontos, VAZIA, ...paragrafos.flatMap(p => [L(p), VAZIA])]; }
        const barra = L(...PASSOS.flatMap(([s, nome], i) => [...(i ? [[' ── ', 'linha']] : []), [`${s} ${nome}`, i ? 'secundario' : 'texto', !i]]));
        return [titulo('Os teus passos'), barra, pontos, VAZIA, ...PASSOS.map(([s, nome, descricao]) => L([`${s} ${nome}  `, 'texto', true], [descricao, 'secundario'])), VAZIA, S('Nenhum destes passos grava inscrições. Podes saltar e voltar com --arranque.')];
    },
    arranque: () => [titulo('Credenciais'), L(['○ ', 'aviso'], 'Utilizador  ', ['em falta', 'aviso']), L(['○ ', 'aviso'], 'Palavra-passe  ', ['em falta', 'aviso']), VAZIA,
        S('Ficam no ficheiro .env desta pasta (ainda não existe), fora do git e dos zips. A palavra-passe nunca aparece no ecrã.'), L(['Carrega em c para escrever aqui o utilizador e a palavra-passe: a CLI guarda-os no .env por ti.', 'dados'])],
    utilizador: e => [titulo('Credenciais'), L(['Utilizador: ', 'dados', true], e.texto, ['▏', 'cursor']), VAZIA, S('O utilizador vê-se enquanto escreves.')],
    palavra: () => [titulo('Credenciais'), L(['Palavra-passe: ', 'dados', true], '█'), VAZIA, S('O que escreves não aparece no ecrã.')],
    guardadas: () => [titulo('Credenciais'), L(['✓ Credenciais guardadas no .env.', 'sucesso'])],
    aviso: e => [titulo('iA · site real'), L(['O iA entra no InforEstudante com a tua conta, num browser.', 'aviso']), L('Primeiro só lê as tuas UCs: não inscreve em nada.'), S('Cada passo que escreve pede o teu «sim».'), VAZIA, pedido('Escreve sim e carrega em Enter para correr:', e)],
    escolher: e => [titulo('Escolher UCs'), S(`${e.marcadas.length} de ${UCS.length} marcadas`),
        ...UCS.map((u, i) => ({ ...L([i === e.posicao ? '❯ ' : '  ', 'marca'], e.marcadas.includes(u.codigo) ? ['[x] ', 'sucesso'] : '[ ] ', [`${u.codigo}  `, 'secundario'], u.nome), sel: i === e.posicao, toque: `uc:${i}` })),
        ...(e.nota ? [L([e.nota, 'aviso'])] : [])],
    preferencias: e => [titulo('As tuas preferências'), S('O iA escolhe as turmas com estes critérios.'), VAZIA,
        ...linhasDasPreferencias(e.preferencias).map((l, i) => ({ ...L([l.aqui ? '❯ ' : '  ', 'marca'], [`${l.pergunta}: `, 'secundario'], l.resposta), sel: l.aqui, ...(i ? { toque: `pref:${i}` } : { dias: l.resposta.match(/.\[.\] \S+/gu) }) }))],
    proposta: (e, { estreito }) => [titulo('Proposta'), ...linhasEmGrelha({ proposta: propostaDa(e), largura: estreito ? 44 : 95, espaco: 99, horaH: `Hora H: ${DIA_H} ${HORA_H}`, resumo: resumoDasMudancas({ itens: mudancas(e) }) }).map(l => ({ ...l, fixa: !l.corrida })),
        VAZIA, pedido('Escreve sim e carrega em Enter para guardar a configuração:', e)],
    detalhes: e => [titulo('Proposta · detalhes'), ...linhasDosDetalhes(propostaDa(e))],
    automacao: e => [titulo('Configuração guardada'), L(['A proposta está guardada na configuração.', 'sucesso']), L(['Nada foi inscrito.', 'dados']), VAZIA, L([`Automação · hora H ${DIA_H} ${HORA_H}: o que vai mudar no computador`, 'dados']), ...PASSOS_DA_AUTOMACAO.map(p => L(`○ ${p}`)),
        S('Deixa o Mac ligado à corrente e com a tampa aberta. O macOS vai pedir a palavra-passe do administrador.'), pedido('Escreve sim e carrega em Enter para instalar a automação:', e)],
    'a-instalar': () => [titulo('Configuração guardada'), L(['A proposta está guardada na configuração.', 'sucesso']), L(['Nada foi inscrito.', 'dados']), VAZIA, L('A instalar a automação… Se o macOS abrir uma janela a pedir a palavra-passe, escreve-a lá.')],
    armar: e => [titulo('Gravação real'), L(['Modo: GRAVAÇÃO REAL. O .env passa de simulação a gravação real.', 'vermelho']), L([`Hora H: ${DIA_H} ${HORA_H}`, 'dados']), L([`Conta: ${UTILIZADOR}`, 'dados']), L(['O sniper grava sozinho na hora H, com o Mac ligado à corrente.', 'aviso']),
        L(['Escreve sim e carrega em Enter para armar. Qualquer outra resposta deixa em simulação.', 'vermelho']), L(['> ', 'vermelho', true], e.texto, ['▏', 'cursor'])],
    armado: e => (e.real
        ? [titulo('Gravação real'), L(['Gravação real ligada.', 'aviso']), L(['Agora é a sério: na hora H o sniper inscreve e grava na tua conta.', 'vermelho']), L(['Deixa o Mac ligado à corrente e com a tampa aberta até à hora H.', 'aviso']), S('Para voltar à simulação, corre o iA outra vez e diz «sim» quando ele a propuser.')]
        : [titulo('Gravação real'), L(['Faltou o «sim»: continua em simulação.', 'aviso'])]),
    estado: e => {
        const s = estadoDaCli(e), { valor, rotulo, sub, cor } = contagemDaHoraH(s);
        const COR = { 'em mira': 'secundario', assegurado: 'sucesso', simulado: 'dados' };
        const semana = semanaDoEstado(s), cores = coresPorSigla(s.painel.semana.aulas);
        const passou = !s.contador.startsWith('T-'), situacao = s.situacao[0] === 'A aguardar a abertura' && !passou ? '' : s.situacao[0];
        return [L([` ${s.selo.texto} `, `selo-${s.selo.tom}`, true], '  ', [s.titulo, 'texto', true]), S(s.subtitulo),
            { colunas: [
                [painel('1 Hora H', '', [
                    { conta: valor, cor: cor ?? 'texto', lado: [[rotulo, cor ?? 'texto', true], [sub[0], 'secundario'], [sub[1], 'secundario']].filter(l => l[0]) }, L(situacao),
                    L(...[...s.pontos.map(p => [p.nome.trim(), p.feito]), ['H', passou]].flatMap(([nome, feito], i) => [i ? '   ' : '', [nome, feito ? 'marca' : 'secundario']]))])],
                [painel('2 Prontidão', '6/6', s.prontidao.map(p => ({ ...L(['✓ ', 'sucesso'], p.nome), curta: true })))]
            ] },
            painel('4 Semana', semana.nota, [...semanaEmBlocos(s.painel.semana.aulas, 68, 99, [], semana.marcas).map(l => ({ ...l, fixa: true })), { ...L(...semana.legenda.flatMap(([sinal, nome]) => [`${sinal} `, [`${nome}   `, 'secundario']])), legenda: true }]),
            painel('5 Alvos', s.contagem, [{ alvo: ['', '', 'cadeira', 'turma', 'etapa', 'estado', 'vagas'].map(t => [t, 'secundario']), nomes: true },
                ...s.alvos.map(a => {
                    const vagas = vagasDe(a.cadeira), poucas = vagas <= POUCAS_VAGAS && passoFeito(a) < 4, passo = passoFeito(a), cor = `uc${cores.get(a.cadeira.sigla)}`;
                    return { alvo: [[a.simbolo, COR[a.estado]], [a.cadeira.sigla, cor, true], [a.nome, 'texto'], [turmasDe(a.cadeira), 'texto'], [`${'▰'.repeat(passo)}${'▱'.repeat(4 - passo)}`, passo ? cor : 'secundario'], [a.estado, COR[a.estado]], [`${vagas}${poucas ? ' ⚠' : ''}`, poucas ? 'aviso' : 'secundario']] };
                }),
                { ...L('▰', [' abrir, marcar, gravar, confirmar', 'secundario'], ['   ⚠', 'aviso'], [` ${POUCAS_VAGAS} vagas ou menos`, 'secundario']), legenda: true }]),
            painel('6 Registo', '', s.registo.slice(-5).map(r => L([`${r.hora}  `, 'secundario'], r.texto)))];
    }
};
for (const [fase, leitura] of Object.entries(LEITURAS)) DESENHOS[fase] ??= e => [titulo(leitura.titulo), L(['⠹ ', 'vermelho'], [leitura.frases[e.passo], 'dados'])];

const T = (t, nome, acao = t) => ({ tecla: t, nome, acao });
const ESC = T('Esc', 'volta'), CIMA_BAIXO = nome => T('↑↓', nome, 'baixo');
const TECLAS = {
    'boas-vindas': e => [T('Enter', e.pagina === 3 ? 'começa' : 'seguinte'), ...(e.pagina ? [T('←', 'anterior', 'esquerda')] : []), T('s', 'salta')],
    arranque: () => [T('Enter', 'continua'), T('c', 'credenciais')],
    utilizador: () => [T('Enter', 'confirma'), T('Esc', 'cancela')],
    palavra: () => [T('Enter', 'guarda'), T('Esc', 'cancela')],
    guardadas: () => [T('Enter', 'continua')],
    aviso: () => [T('Enter', 'corre (só com sim)'), ESC],
    'a-ler': () => [T('Esc', 'cancela e volta')],
    'a-propor': () => [T('Esc', 'cancela e volta')],
    escolher: () => [CIMA_BAIXO('move'), T('Espaço', 'marca', 'espaco'), T('a', 'todas'), T('Enter', 'segue'), ESC],
    preferencias: () => [CIMA_BAIXO('pergunta'), T('←→', 'muda', 'direita'), T('Espaço', 'marca', 'espaco'), T('Enter', 'propõe'), ESC],
    proposta: e => [T('Enter', 'guarda (só com sim)'), ...(e.texto === '' ? [T('d', 'detalhes')] : []), T('Esc', 'volta')],
    detalhes: () => [ESC],
    automacao: () => [T('Enter', 'instala (só com sim)')],
    armar: () => [T('Enter', 'arma (só com sim)')]
};

// O guia, por baixo do terminal: o que se está a ver, em palavras do site, e o que carregar a seguir. Aqui não fala a CLI.
const B = (nome, t) => ({ nome, tecla: t });
const pedirSim = (e, porque) => (comSim(e) ? { ...porque, outros: [], botoes: [B('Confirmar', 'Enter')] } : { ...porque, botoes: [B('Escrever «sim»', 'sim')] });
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
    proposta: e => pedirSim(e, { texto: 'A tua semana, com uma cor por UC. Por baixo, as vagas e os planos B de cada turma. Só fica guardada com o teu «sim».', outros: [B('Ver os detalhes', 'd'), B('Mudar respostas', 'Esc')] }),
    detalhes: () => ({ texto: 'O porquê de cada turma e o que muda na configuração.', botoes: [B('Voltar à proposta', 'Enter')] }),
    'a-aplicar': () => ({ texto: 'A guardar a configuração.', botoes: [] }),
    automacao: e => pedirSim(e, { texto: 'Com isto, o Mac acorda sozinho antes da hora H e o sniper arranca sem ti.' }),
    'a-instalar': () => ({ texto: 'A preparar o Mac para o dia.', botoes: [] }),
    armar: e => ({ ...pedirSim(e, { texto: 'O último «sim» é o que conta: sem ele, o sniper só simula e não grava nada.' }), ...(e.texto ? {} : { outros: [B('Ficar em simulação', 'nao')] }), ...(e.texto ? { botoes: [B('Confirmar', 'Enter')] } : {}) }),
    armado: e => ({ texto: e.real ? 'Está armado. Agora é só esperar pelo dia.' : 'Fica em simulação: no dia faz tudo, menos gravar.', botoes: [B('Ver o ecrã do dia', 'Enter')] }),
    estado: e => {
        const g = guiao(e), s = g[e.instante], ultimo = s.registo.at(-1).texto;
        if (e.instante === g.length - 1) return { texto: e.real === false ? 'Um ensaio do princípio ao fim, sem tocar nas tuas inscrições.' : 'Estás inscrito, e a notificação já está no telemóvel. Tu não carregaste em nada.', botoes: [], fim: true };
        if (!e.corre) return { texto: 'Faltam duas horas e o sniper está em posição. Na demonstração, o tempo passa depressa.', botoes: [B('Avançar até à hora H', 'Enter')] };
        if (/sem vagas/.test(ultimo)) return { texto: 'A turma favorita esgotou. O sniper passa logo ao plano B.', botoes: [] };
        if (/^16:46/.test(s.agora)) return { texto: 'As inscrições abriram: uma UC a seguir à outra, cada uma confirmada na lista.', botoes: [] };
        return { texto: 'A 60, 10 e 2 minutos confere a corrente, a rede, o disco e o relógio.', botoes: [] };
    }
};

/** Tudo o que a página mostra num estado; `estreito`: num telemóvel, onde a semana se aperta. */
export function desenhar(e, { estreito = false } = {}) {
    const s = e.fase === 'estado' ? estadoDaCli(e) : null;
    const guia = GUIA[e.fase](e);
    const acabou = etapaDe(e) === 'resultado';
    const n = e.proposta?.escolhas.length;
    return {
        modo: s ? (e.real === false ? 'SIMULAÇÃO' : 'GRAVAÇÃO REAL') : e.fase === 'armado' && e.real ? 'GRAVAÇÃO REAL' : 'SIMULAÇÃO',
        hora: s ? s.agora : '09:41',
        linhas: DESENHOS[e.fase](e, { estreito }),
        teclas: TECLAS[e.fase]?.(e) ?? [],
        guia: guia.texto, botoes: guia.botoes, outros: guia.outros ?? [], fim: Boolean(guia.fim),
        notificacao: acabou ? (e.real === false ? `${n} de ${n} turmas simuladas, nada gravado` : `${n} de ${n} turmas inscritas e confirmadas`) : null
    };
}

/** O texto de cada linha, sem cores: para os testes e para quem usa um leitor de ecrã. */
export function textoDe(linhas) {
    return linhas.flatMap(l => {
        if (l.colunas) return l.colunas.flatMap(textoDe);
        if (l.painel !== undefined) return [`${l.painel}${l.nota ? ` ${l.nota}` : ''}`, ...textoDe(l.linhas)];
        if (l.titulo !== undefined) return [`${l.titulo}${l.contagem ? ` ${l.contagem}` : ''}`];
        if (l.conta !== undefined) return l.lado.map(p => p[0]); // o número está na CLI em algarismos de cinco linhas: compara-se à parte (`contadorDe`)
        return [(l.alvo ?? l.partes).map(p => p[0]).join(l.alvo ? ' ' : '')];
    });
}

/** O contador que o ecrã mostra em grande, se o mostra. @returns {string | null} */
export const contadorDe = linhas => linhas.flatMap(l => (l.colunas?.flat() ?? [l]).flatMap(p => p.linhas ?? [])).find(l => l.conta !== undefined)?.conta ?? null;
