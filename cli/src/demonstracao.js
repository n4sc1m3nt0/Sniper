// R559 (D487), R571 (D505), R577 (D511): os dados e a hora H da demonstração, uma só fonte para o sniper (`ciclo-da-demonstracao.js`) e para o site (`site/src/demonstracao/motor.mjs`).
// Puro: não lê ficheiros, não pede nada à rede e não guarda nada. As UCs, as turmas e a conta são inventadas, com nomes genéricos (R580, D514): a demonstração não é de nenhum curso.
import { PREFERENCIAS_INICIAIS } from './preferencias-do-ia.js';
import { juntarPainel, respostasDeExemplo, passosDeExemplo } from './dados-dos-paineis.js';
import { comHoras, fundoDeExemplo } from './fundo-de-exemplo.js';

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
    { codigo: '00000001', nome: 'Cadeira A', sigla: 'CA', tipo: 'T', turmas: [turma('T1', 'seg 11, qui 11', 14, 'A'), turma('T2', 'ter 16, qui 16', 12, 'A'), turma('T3', 'seg 11, qua 11', 20, 'B'), turma('T4', 'seg 14, qua 14', 25, 'A')] },
    { codigo: '00000002', nome: 'Cadeira B', sigla: 'CB', tipo: 'T', turmas: [turma('T1', 'ter 9, sex 9', 18, 'B'), turma('T2', 'seg 14, qua 14', 22, 'B'), turma('T3', 'seg 9, qua 9', 9, 'B'), turma('T4', 'ter 16, sex 16', 16, 'A')] },
    { codigo: '00000003', nome: 'Cadeira C', sigla: 'CC', tipo: 'T', turmas: [turma('T1', 'ter 9, qui 9', 19, 'B'), turma('T2', 'qua 16, sex 16', 8, 'B'), turma('T3', 'ter 11, qui 11', 15, 'A'), turma('T4', 'ter 14, qui 14', 21, 'B')] },
    { codigo: '00000004', nome: 'Cadeira D', sigla: 'CD', tipo: 'T', turmas: [turma('T1', 'ter 11, qui 11', 6, 'A'), turma('T2', 'ter 14, qui 14', 17, 'B'), turma('T3', 'qua 9, sex 9', 11, 'B'), turma('T4', 'seg 16, qua 16', 23, 'A')] },
    { codigo: '00000005', nome: 'Cadeira E', sigla: 'CE', tipo: 'T', turmas: [turma('T1', 'sex 16', 13, 'A'), turma('T2', 'qua 16', 10, 'A'), turma('T3', 'ter 9', 24, 'B'), turma('T4', 'sex 11', 14, 'B')] }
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
// ── A hora H ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// O que o ecrã mostra vem de factos: os que o agendador, o canal ao vivo, o estado e a leitura guardada teriam a cada instante. Um teste escreve esses
// ficheiros, lê-os com o código do sniper e compara os dois ecrãs, célula a célula (`cli/test/r571-site-igual-a-cli.test.js`).
export const PONTOS = [['T-60', '15:46:00'], ['T-10', '16:36:00'], ['T-2', '16:44:00']];
export const CORRIDA = { pid: 4242, inicio: '14:02:40', leitura: '09:41:20', desvioMs: 12, incertezaMs: 8 };
const VERIFICACOES = ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos'];
export const HOST = [['Sistema', 'plataforma suportada'], ['Corrente', 'ligado à corrente'], ['Rede', 'relógio do servidor acessível'], ['Disco', '48210 MB livres; mínimo 250 MB'], ['Caffeinate', 'asserção de sono do caffeinate ativa neste processo']];
export const segundos = hms => hms.split(':').reduce((n, x) => n * 60 + Number(x), 0);
const FALTA = hms => segundos(`${HORA_H}:00`) - segundos(hms);
const contar = s => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
export const depois = (hms, s) => { const n = segundos(hms) + s; return [n / 3600, (n % 3600) / 60, n % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':'); };

/** «16:46:02.640»: o instante em que uma etapa começou, contado em ms da hora H. */
const aoMilesimo = ms => `${depois(`${HORA_H}:00`, Math.floor(ms / 1000))}.${String(Math.round(ms % 1000)).padStart(3, '0')}`;
/** O que a corrida anterior mediu (R594). */
const MEDIDAS = passosDeExemplo('2027-01-28');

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
        const antes = fotos.at(-1) ?? { fase: 'espera', pontos: 0, registo: [], feitas: {}, esgotadas: {}, vagasEm: {}, emCurso: null, pedidos: 0, tempos: {}, ms: null };
        const { emCurso, ms } = mudar, tempos = emCurso ? { ...antes.tempos, [emCurso.uc]: { ...antes.tempos[emCurso.uc], [emCurso.etapa]: antes.tempos[emCurso.uc]?.[emCurso.etapa] ?? aoMilesimo(ms) } } : antes.tempos; // como o núcleo: a hora a que cada etapa começou
        const vagasEm = mudar.esgotadas ? { ...antes.vagasEm, ...Object.fromEntries(Object.keys(mudar.esgotadas).map(uc => [uc, mudar.agora ?? antes.agora])) } : antes.vagasEm;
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
    foto(500, { agora: hora, ms: 120, pedidos, emCurso: { uc: escolhas[0].uc, etapa: 'abrir', turma: null } });
    escolhas.forEach((x, i) => {
        const final = x === esgota ? x.alternativas[0] : x.turma, desvio = [0, 60, 20, 110, 40][i % 5], passo = (dura, etapa, noSegundo, mais = {}) => foto(dura, { agora: hora, ms: -FALTA(hora) * 1000 + noSegundo, pedidos: pedidos += 2, emCurso: { uc: x.uc, etapa, turma: etapa === 'abrir' ? null : final.codigo }, ...mais });
        const aberta = linhas(hora, `[${x.uc}] Coluna "Inscrever" detetada! A tentar inscrever...`, `[${x.uc}] A tentar a turma ${x.turma.codigo}...`);
        if (i) passo(200, 'abrir', 90);
        if (x === esgota) passo(1700, 'abrir', 300, { esgotadas: { [x.uc]: x.turma.codigo }, novas: [...aberta, ...linhas(hora, `Turma "${x.turma.codigo}" sem vagas ("Sem vagas" na coluna Inscrever).`, `[${x.uc}] Turma ${x.turma.codigo} não disponível/encontrada — próxima opção.`)] });
        passo(260, 'marcar', x === esgota ? 880 : 640 + desvio, { novas: x === esgota ? linhas(hora, `[${x.uc}] A tentar a turma ${final.codigo}...`) : aberta });
        hora = depois(hora, 1);
        if (real) { passo(260, 'gravar', 60 + desvio / 2); passo(260, 'confirmar', 560 + desvio); hora = depois(hora, 1); }
        passo(650, real ? 'confirmada' : 'simulada', 20 + desvio / 2, { feitas: { ...fotos.at(-1).feitas, [x.uc]: final.codigo }, novas: linhas(hora, real ? `Confirmado na lista de inscrições: ${x.uc} aparece com a turma ${final.codigo} ("${final.codigo}").` : '[DRY RUN] Sem clique em "Gravar".') });
    });
    foto(0, { agora: '16:46:40', fase: 'terminado', fimEm: depois(hora, 1), emCurso: null, novas: linhas(depois(hora, 1), 'Resumo final:', ...escolhas.map(x => `${x.uc}: sucesso (${(x === esgota ? x.alternativas[0] : x.turma).codigo}${real ? '' : ', simulado'})`), 'inscrever.js terminou normalmente.') });
    return fotos;
}

/** Todas as turmas da demonstração como o núcleo as publica, com as leituras dos dias anteriores (R594). */
const FUNDO = fundoDeExemplo(UCS.map(u => ({ nome: u.nome, turmas: u.turmas.map(t => ({ codigo: t.codigo, tipo: u.tipo, vagas: t.vagas, aulas: t.aulas, horario: horarioDa(t), sala: `Sala ${t.codigo.at(-1)}` })) })), `${DIA_H}T${CORRIDA.leitura}.000Z`);
export const fundoDa = e => { const nomes = new Set(e.proposta.escolhas.map(x => x.uc)); return { ...FUNDO, turmas: Object.fromEntries(Object.entries(FUNDO.turmas).filter(([n]) => nomes.has(n))), leituras: FUNDO.leituras.map(l => ({ em: l.em, vagas: Object.fromEntries(Object.entries(l.vagas).filter(([k]) => nomes.has(k.split('|')[0]))) })) }; };
const maximaDa = (uc, codigo) => FUNDO.turmas[uc].find(t => t.codigo === codigo).maxima;
/** O que o canal ao vivo registou até aqui: o começo e as turmas que esgotaram. */
export function acontecimentosDe(e, f) {
    const esgotadas = Object.entries(f.esgotadas).map(([uc, turma]) => ({ em: `${DIA_H}T${f.vagasEm[uc]}.000Z`, tipo: 'vagas', cadeira: uc, turma, texto: `${UCS.find(u => u.nome === uc).turmas.find(t => t.codigo === turma).vagas} → 0` }));
    return f.pedidos ? [{ em: `${DIA_H}T16:41:00.000Z`, tipo: 'comecou', texto: 'inscrever' }, ...esgotadas] : [];
}

/** O que o canal ao vivo tem num instante: o da corrida, desde o aquecimento; antes dela, o da última leitura do iA, já parado. */
export function canalDe(f) {
    const pedidos = f.pedidos || 46, ms = respostasDeExemplo(pedidos), ordem = [...ms].sort((a, b) => a - b), atualizadoEm = f.fase === 'terminado' ? f.fimEm : f.pedidos ? f.agora : CORRIDA.leitura;
    return { ativo: f.fase === 'inscrever', atualizadoEm, ms, amostras: comHoras(ms.map(x => ({ em: '', estado: 200, ms: x })), `${DIA_H}T${atualizadoEm}.000Z`),
        ligacao: { pedidos, recusados: 0, falhados: 0, ultimaMs: ms.at(-1), medianaMs: ordem[Math.floor(ordem.length / 2)], minimaMs: ordem[0], maximaMs: ordem.at(-1), ritmo: 'maximo' } };
}

/** O estado da CLI no instante da demonstração, com o que os painéis mostram de cada cadeira (R568). `f`: a fotografia do guião; o ciclo dá as suas, entre duas do guião (R577). */
export function estadoDaCli(e, f = guiao(e)[e.instante]) {
    const real = e.real !== false, { escolhas } = e.proposta, n = escolhas.length, prontos = Object.keys(f.feitas).length;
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
        id: 'real', instante: Date.parse(em(`${HORA_H}:00`)) + (f.ms ?? 0), botACorrer: !terminou, modo: real ? 'gravacao' : 'simulacao', agora: f.agora, hora: f.agora.slice(0, 5), horaH: HORA_H, diaH: 'hoje', janela: f.fase === 'inscrever' || (!terminou && falta > 0 && falta <= 600), ...veredicto,
        contador: terminou ? `encerrado ${f.fimEm.slice(0, 5)}` : falta > 0 ? `T-${contar(falta)}` : `H+${contar(-falta)}`, contagem: `${prontos}/${n}`, selecionado: 0,
        prontidao: VERIFICACOES.map(nome => ({ nome, ok: vistas.includes(nome) ? true : null })), pontos: PONTOS.map(([nome, hora], i) => ({ nome: nome.padEnd(4), hora, feito: i < f.pontos })),
        situacao: terminou ? ['Processo parado', 'sem próxima ronda'] : f.fase !== 'inscrever' ? ['A aguardar a abertura', `próximo ponto: ${seguinte[0]} às ${seguinte[1]}`] : falta > 0 ? ['A aguardar a abertura', 'sessão aberta'] : ['A inscrever', ''],
        alvos: escolhas.map(x => { const codigo = f.feitas[x.uc]; return !codigo ? { nome: x.uc, simbolo: '○', estado: 'em mira', detalhe: 'por inscrever' } : real ? { nome: x.uc, simbolo: '✓', estado: 'assegurado', detalhe: `turma ${codigo}` } : { nome: x.uc, simbolo: '◇', estado: 'simulado', detalhe: `turma ${codigo} · nada gravado` }; }),
        registo: terminou ? [{ hora: '--:--:--', texto: 'sem corrida em curso' }] : f.registo.slice(-40)
    };
    const detalhes = [...HOST.map(([nome, detalhe]) => ({ nome, ok: true, detalhe, em: em(PONTOS[f.pontos - 1]?.[1] ?? '14:02:41') })), ...(f.pontos ? ['Sessão', 'Horários', 'Página'].map(nome => ({ nome, ok: true, em: em(f.pontos > 1 ? '16:36:39' : '15:46:47') })) : [])];
    return juntarPainel(estado, {
        em: em(f.agora), fundo: fundoDa(e), configuracao: 'ok', aberturas: [{ em: em(`${HORA_H}:00`), cadeiras: null }], ordem: escolhas.map(x => x.uc), leitura: { em: em(CORRIDA.leitura), cadeiras: n, turmas: escolhas.reduce((s, x) => s + UCS.find(u => u.nome === x.uc).turmas.length, 0) },
        verificacaoDiaria: { disponivel: true, ativa: true, ultima: null }, medidas: {},
        agendador: { iniciadoEm: em(CORRIDA.inicio), horaH: em(`${HORA_H}:00`), desvioRelogioMs: CORRIDA.desvioMs, incertezaRelogioMs: CORRIDA.incertezaMs, verificacoes: detalhes },
        aoVivo: { ativo: canal.ativo, atualizadoEm: em(canal.atualizadoEm), ensaio: false, origem: canal.ativo || terminou ? 'inscrever' : 'leitura', alvoEm: em(`${HORA_H}:00`), passos: MEDIDAS, ...(terminou ? { passosAntes: MEDIDAS } : {}), ...(f.ms === null ? {} : { medianaNaAbertura: MEDIDAS.medianaMs }), cadeiras: Object.entries(f.tempos).map(([nome, tempos]) => ({ nome, tempos: Object.fromEntries(Object.entries(tempos).map(([etapa, hms]) => [etapa, `${DIA_H}T${hms}Z`])) })), acontecimentos: acontecimentosDe(e, f), ligacao: { ...canal.ligacao, amostras: canal.amostras } },
        cadeiras: atuais.map(x => ({ nome: x.uc, sigla: x.sigla, etapa: canal.ativo && f.emCurso?.uc === x.uc ? f.emCurso.etapa : null, tempos: {}, escolhas: [{ tipo: x.tipo, turma: x.turma.codigo, alternativas: x.alternativas.map(t => t.codigo), vagas: vagasDe(x, x.turma), vagasEm: em(f.vagasEm[x.uc] ?? CORRIDA.leitura), planoB: x.planoB,
            sala: `Sala ${x.turma.codigo.at(-1)}`, alternativasVagas: Object.fromEntries(x.alternativas.map(t => [t.codigo, vagasDe(x, t)])), vagasMaximas: Object.fromEntries([x.turma, ...x.alternativas].map(t => [t.codigo, maximaDa(x.uc, t.codigo)])), horario: horarioDa(x.turma) }] })),
        semana: { aulas: aulasDa({ ...e, proposta: { ...e.proposta, escolhas: atuais } }), alternam: [], semHorario: [] }
    });
}
