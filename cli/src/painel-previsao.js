// R594 (D532): o painel 8, a sequência da inscrição ao longo do tempo: uma barra por cadeira, na escala dos segundos desde a hora H. Tons escuros, o que se prevê; tons claros, o que já
// aconteceu. As contas estão em `previsao.js`; aqui só se desenha, e o que não foi medido diz-se «por medir».
import { createElement as h } from 'react';
import { ASPETO as T, tomDaEtapa } from './aspeto.js';
import { Painel, celulas } from './pecas.js';
import { SINAL_PARADO, horarioCurto, turmasDe } from './dados-dos-paineis.js';
import { coresDasCadeiras, maiorDe } from './paineis-de-voo.js';
import { ETAPAS_PREVISTAS, previsaoDe } from './previsao.js';
import { bocadosDoPar, caber, comprimento, linha, t } from './escrita.js';

const tomDe = (cor, etapa, feito) => tomDaEtapa(cor, ETAPAS_PREVISTAS.indexOf(etapa), feito);
/** As linhas que o painel pede: a borda, a escala do tempo, uma por cadeira e a legenda; sem cadeiras por inscrever nem corrida para mostrar, nenhuma. */
export const alturaDaPrevisao = estado => { const n = previsaoDe(estado).linhas.length; return n ? Math.min(n, 8) + 4 : 0; };

/** «4,2 s» ou «1:05 min». */
export const emSegundos = ms => (ms < 59_950 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.floor(Math.round(ms / 1000) / 60)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')} min`);
const comSinal = ms => (Math.abs(ms) < 50 ? 'à hora' : `${ms < 0 ? '−' : '+'}${emSegundos(Math.abs(ms))}`);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const diaDe = iso => { const d = new Date(iso ?? ''); return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MESES[d.getMonth()]}`; };

const PASSOS_DA_ESCALA = [50, 100, 200, 500, 1000, 2000, 5000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000, 1_800_000, 3_600_000], ENTRE_MARCAS = 12;
/** A escala do tempo: até onde vai e as marcas, a pelo menos doze colunas umas das outras. @param {number} ate @param {number} colunas */
export function escalaDoTempo(ate, colunas) {
    const passo = PASSOS_DA_ESCALA.find(p => p / ate * colunas >= ENTRE_MARCAS) ?? ate, fim = Math.max(passo, Math.ceil(ate / (passo / 2)) * (passo / 2));
    const em = ms => Math.max(0, Math.min(colunas, Math.round(ms / fim * colunas)));
    const nome = ms => (ms < 60_000 ? `${String(ms / 1000).replace('.', ',')} s` : `${Math.floor(ms / 60_000)}:${String(ms / 1000 % 60).padStart(2, '0')}`);
    return { fim, em, marcas: Array.from({ length: Math.floor(fim / passo) + 1 }, (_, k) => ({ coluna: em(k * passo), nome: nome(k * passo) })).filter(m => m.coluna < colunas) };
}

/** A linha da escala, com os segundos por cima das marcas; um nome que não caiba inteiro não se escreve. */
function nomesDaEscala({ marcas }, colunas) {
    let texto = '';
    for (const { coluna, nome } of marcas) if (coluna + nome.length <= colunas && coluna >= texto.length) texto = texto.padEnd(coluna) + nome;
    return texto.padEnd(colunas);
}

/** Uma linha do gráfico: células cheias nas etapas, as marcas da escala por trás e, se for preciso, o traço de quando se previa acabar. */
function doGrafico({ partes = [], previsto = null, cor = T.texto, texto = '', de: onde = 0, ate: fim = onde }, escala, colunas) {
    const celula = Array.from({ length: colunas }, () => ({ cor: '', feito: false, sinal: ' ', tinta: T.linha }));
    for (const { coluna } of escala.marcas) celula[coluna].sinal = '│';
    for (const p of partes) {
        const de = escala.em(p.de), ate = Math.max(escala.em(p.ate), p.ate > p.de && p === partes.at(-1) ? de + 1 : 0);
        for (let x = de; x < Math.min(colunas, ate); x++) celula[x] = { cor: tomDe(cor, p.etapa, p.feito), feito: p.feito, sinal: ' ', tinta: T.linha };
    }
    if (previsto !== null) { const x = Math.min(colunas - 1, Math.max(0, escala.em(previsto) - 1)); celula[x] = { ...celula[x], sinal: '┃', tinta: T.texto }; }
    // R594: o texto começa onde a barra começa ou, sem lugar, acaba onde ela acaba
    if (texto) { const l = [...texto], inicio = escala.em(onde), x0 = inicio + l.length <= colunas ? inicio : Math.max(0, Math.min(colunas, escala.em(fim)) - l.length); l.slice(0, colunas).forEach((c, k) => { celula[x0 + k] = { cor: '', feito: false, sinal: c === ' ' ? '\u00a0' : c, tinta: T.secundario }; }); }
    const pedacos = [];
    for (const c of celula) { const u = pedacos.at(-1); if (u && c.tinta === T.secundario && u.tinta === T.secundario) u.sinal += c.sinal; else if (u && c.sinal === ' ' && u.sinal === ' ' && u.cor === c.cor && u.feito === c.feito) u.n++; else pedacos.push({ ...c, n: 1 }); }
    return pedacos.map(p => (p.sinal !== ' ' ? t(p.sinal.replaceAll('\u00a0', ' '), p.tinta, p.cor ? { backgroundColor: p.cor } : {}) : p.cor ? celulas(p.n, p.cor, p.feito ? '█' : '▒') : ' '.repeat(p.n)));
}

/** As durações numa linha, com o espaço que couber entre elas; sem lugar para todas inteiras, nenhuma. */
const emUmaLinha = (textos, colunas) => [textos.join('   '), textos.join('  '), ''].find(x => comprimento(x) <= colunas) ?? '';

/** O que se diz ao lado do gráfico, por ordem de importância. @param {ReturnType<typeof previsaoDe>} p @param {any} estado @returns {[string, string, string?][]} */
function factosDe(p, estado) {
    const { fase, medidas, linhas, fim, fimPrevisto, duracao, etapas } = p, doPlano = linhas.filter(l => l.previsto), feitas = linhas.filter(l => l.situacao === 'feita');
    const porMedir = ETAPAS_PREVISTAS.filter(e => !etapas.includes(e) && (estado.modo !== 'simulacao' || ['abrir', 'marcar'].includes(e))), diferenca = fim !== null && fimPrevisto !== null && p.completa ? fim - fimPrevisto : null;
    const daEtapa = etapas.reduce((n, e) => n + (duracao(e) ?? 0), 0), doSite = etapas.reduce((n, e) => { const m = medidas?.etapas?.[e]; return n + (duracao(e) ?? 0) - (m ? m.ms - m.respostas : 0); }, 0);
    const comparado = diferenca === null ? [] : [[diferenca < -50 ? 'Adiantamento' : diferenca > 50 ? 'Atraso' : 'Em relação ao previsto', Math.abs(diferenca) <= 50 ? 'à hora' : emSegundos(Math.abs(diferenca)), diferenca > 50 ? T.aviso : T.sucesso]];
    const daMedida = medidas ? [['Medido em', `${diaDe(medidas.em)}, ${medidas.cadeiras} ${medidas.cadeiras === 1 ? 'cadeira' : 'cadeiras'}`]] : [];
    if (fase === 'depois') {
        const duracaoDe = l => l.ate - l.de, porOrdem = [...feitas].sort((a, b) => duracaoDe(a) - duracaoDe(b));
        return [...(fim !== null ? [['Tudo pronto em', emSegundos(fim)]] : []), ...(fimPrevisto !== null && p.completa ? [['Previsto', emSegundos(fimPrevisto)]] : []), ...comparado,
            ...(porOrdem.length > 1 ? [['Mais rápida', `${porOrdem[0].alvo.cadeira.sigla}, ${emSegundos(duracaoDe(porOrdem[0]))}`], ['Mais lenta', `${porOrdem.at(-1).alvo.cadeira.sigla}, ${emSegundos(duracaoDe(porOrdem.at(-1)))}`]] : []), ...daMedida];
    }
    if (!doPlano.length) return [];
    return [
        ...(fase === 'durante' ? [['Prontas', `${feitas.length} de ${linhas.length}`], ...(fim !== null && p.agora !== null && fim > p.agora ? [['Falta cerca de', emSegundos(fim - p.agora)]] : []), ...comparado] : [['Primeira pronta', emSegundos(doPlano[0].previsto.ate)], ['Última pronta', emSegundos(fimPrevisto)]]),
        ['Por cadeira', emSegundos(daEtapa)],
        ...(Number.isFinite(p.medianaMs) ? [['Resposta do site', `${Math.round(p.medianaMs)} ms`]] : []), ...(daEtapa > 0 ? [['À espera do site', `${Math.round(doSite / daEtapa * 100)}%`]] : []),
        ...(porMedir.length ? [['Por medir', porMedir.join(', '), T.aviso]] : []), ...daMedida
    ];
}

/** Sem medidas ainda: o que falta para haver uma previsão. */
const SEM_PREVISAO = ['Ainda não há medidas para prever a duração: o ensaio mede a abertura das páginas, e a primeira corrida as etapas todas.', 'Ainda não há medidas: fazem-se no ensaio e na primeira corrida.', 'Ainda sem medidas para prever.'];
/** Sem previsão para desenhar, o lugar das barras diz a ordem das turmas, o horário e a sala; cada parte só entra inteira. */
function doPlano({ cadeira }, largura, dasTurmas) {
    const escolhas = cadeira.escolhas ?? [], turmas = escolhas.map(e => [e.turma, ...e.alternativas].join(' → ')).join('   '), quando = [escolhas.map(e => [horarioCurto(e.horario), e.sala].filter(Boolean).join('   ')), escolhas.map(e => horarioCurto(e.horario))].map(x => x.filter(Boolean).join('   ')).find(x => comprimento(x) <= largura - dasTurmas) ?? '';
    return [t(caber(turmas, quando ? dasTurmas : largura)), quando ? t(caber(quando, largura - dasTurmas), T.secundario) : ''];
}

export function Sequencia({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, lugares = altura - 2, p = previsaoDe(estado), { fase, linhas } = p, corDe = coresDasCadeiras(estado), sabe = linhas.some(l => l.previsto || l.partes.length), comparar = fase !== 'antes';
    const siglas = linhas.map(l => l.alvo.cadeira.sigla), daSigla = maiorDe(siglas, 7, 12) + 2, turmas = linhas.map(l => turmasDe(l.alvo.cadeira)), daTurma = sabe && i >= 76 ? maiorDe(turmas, 5, 12) + 2 : 0, doNome = i >= 170 ? maiorDe(linhas.map(l => l.alvo.nome), 7, 34) + 2 : 0;
    const colunas = !sabe ? [] : comparar ? [['previsto', 10], ['real', 9], ['diferença', 11]] : [['começa', 9], ['pronta', 9]], dosNumeros = i >= 66 ? colunas : colunas.slice(-1);
    const esquerda = 3 + daSigla + daTurma + doNome + dosNumeros.reduce((n, [, l]) => n + l, 0), doLado = i >= 116 ? factosDe(p, estado) : [], medidas = doLado.length && p.medidas && lugares >= doLado.length + ETAPAS_PREVISTAS.length + 2 ? [null, ['Duração medida', 'à espera do site', T.secundario], ...ETAPAS_PREVISTAS.filter(e => p.medidas.etapas[e]).map(e => { const { ms, respostas } = p.medidas.etapas[e]; return [`  ${e.padEnd(11)}${emSegundos(ms)}`, `${Math.round(respostas / Math.max(1, ms) * 100)}%`]; })] : [], factos = [...doLado, ...medidas], daDireita = factos.length ? 34 : 0, barra = Math.max(10, i - esquerda - (daDireita ? daDireita + 3 : 0) - 1);
    const escala = escalaDoTempo(p.escala, barra), daBarra = estado.animacao?.previsao; // R594: na sequência de arranque e no screensaver, até onde cada barra está acesa

    // o que sobra em altura: primeiro ar entre as cadeiras, depois barras mais altas e, num painel ampliado, a duração de cada etapa por baixo da barra
    const n = linhas.length > lugares - 2 ? Math.max(1, lugares - 3) : linhas.length, livres = lugares - 2 - n - (n < linhas.length ? 1 : 0), entre = Math.max(1, n - 1);
    const ar = n > 1 && livres >= n - 1 ? 1 : 0, comPormenor = sabe && livres - ar * entre >= n, alta = sabe ? Math.min(5, 1 + Math.floor((livres - ar * entre - (comPormenor ? n : 0)) / n)) : 1;
    const usadas = 2 + n * (alta + (comPormenor ? 1 : 0)) + ar * (n - 1) + (n < linhas.length ? 1 : 0), separa = ar + (n > 1 ? Math.min(3, Math.floor(Math.max(0, lugares - usadas) / (n - 1))) : 0);

    /** Cada linha: a parte da esquerda, a do gráfico e, com lugar, um facto à direita. */
    const corpo = [], por = (chave, daEsquerda, doMeio) => corpo.push({ chave, daEsquerda, doMeio });
    const vazia = ' '.repeat(esquerda), grelha = () => (sabe ? doGrafico({}, escala, barra) : [' '.repeat(barra)]), dasTurmas = Math.max(28, ...linhas.map(l => comprimento((l.alvo.cadeira.escolhas ?? []).map(e => [e.turma, ...e.alternativas].join(' → ')).join('   ')) + 4)), numero = (texto, l, cor = T.texto) => t(`${texto}  `.padStart(l), cor);
    por('escala', [t(caber('', 3) + caber('cadeira', daSigla) + (daTurma ? caber('turma', daTurma) : '') + (doNome ? caber('', doNome) : ''), T.secundario), ...dosNumeros.map(([nome, l]) => numero(nome, l, T.secundario))], [t(sabe ? nomesDaEscala(escala, barra) : caber(barra >= dasTurmas + 14 ? `${caber('primeira escolha → plano B', dasTurmas)}horário e sala` : 'primeira escolha → plano B', barra), T.secundario)]);
    linhas.slice(0, n).forEach((l, k) => {
        const { alvo, previsto, situacao } = l, cor = corDe(alvo.cadeira.sigla), q = daBarra?.get(alvo.nome), real = situacao === 'feita' ? l.ate : null;
        const partes = q === undefined ? l.partes : l.partes.length ? l.partes.flatMap(x => { const corte = q * p.escala; return corte <= x.de ? [{ ...x, feito: false }] : corte >= x.ate ? [{ ...x, feito: true }] : [{ ...x, ate: corte, feito: true }, { ...x, de: corte, feito: false }]; }) : [];
        const valores = comparar ? [previsto && p.completa ? emSegundos(previsto.ate) : '–', real !== null ? emSegundos(real) : '–', real !== null && previsto && p.completa ? comSinal(real - previsto.ate) : '–'] : [previsto ? emSegundos(previsto.de) : '–', previsto && p.completa ? emSegundos(previsto.ate) : '–'];
        const atrasada = comparar && real !== null && previsto && real - previsto.ate > 50, doTraco = comparar && previsto && p.completa ? previsto.ate : null;
        for (let j = 0; k && j < separa; j++) por(`ar${k}.${j}`, [vazia], grelha());
        const grafico = () => (sabe ? doGrafico({ partes, previsto: q === undefined ? doTraco : null, cor }, escala, barra) : doPlano(alvo, barra, dasTurmas));
        por(`c${k}`, [situacao === 'curso' ? t(caber(estado.animacao?.roda ?? SINAL_PARADO, 3)) : t(caber(String(k + 1), 3), T.secundario), t(caber(alvo.cadeira.sigla, daSigla), cor, { bold: true }), daTurma ? t(caber(turmas[k], daTurma)) : '', doNome ? t(caber(alvo.nome, doNome - 2) + '  ', T.secundario) : '',
            ...dosNumeros.map(([, l], c) => { const x = valores.slice(-dosNumeros.length)[c], ultimo = c === dosNumeros.length - 1; return numero(x, l, x === '–' ? T.linha : comparar && ultimo ? (atrasada ? T.aviso : T.sucesso) : ultimo || (comparar && c === 1) ? T.texto : T.secundario); })], grafico());
        for (let j = 1; j < alta; j++) por(`c${k}.${j}`, [vazia], grafico());
        if (comPormenor) por(`p${k}`, [vazia], doGrafico({ de: l.de ?? 0, ate: l.ate ?? undefined, texto: emUmaLinha(ETAPAS_PREVISTAS.flatMap(e => { const seus = l.partes.filter(x => x.etapa === e), ms = seus.reduce((s, x) => s + x.ate - x.de, 0); return seus.length ? [`${e} ${emSegundos(ms)}`] : []; }), barra) }, escala, barra));
    });
    if (n < linhas.length) por('mais', [t(caber(`   … mais ${linhas.length - n}`, esquerda), T.secundario)], grelha());
    while (corpo.length < lugares - 1) por(`fim${corpo.length}`, [vazia], grelha());
    const legenda = sabe ? [t('■', tomDe(T.texto, 'abrir', true)), t(' abrir  ', T.secundario), t('■', tomDe(T.texto, 'marcar', true)), t(' marcar  ', T.secundario), t('■', tomDe(T.texto, 'gravar', true)), t(' gravar  ', T.secundario), t('■', tomDe(T.texto, 'confirmar', true)), t(' confirmar', T.secundario),
        ...(barra >= 75 ? [t('    ■', tomDe(T.texto, 'confirmar', false)), t(' previsto', T.secundario), ...(comparar ? [t('    ┃', T.texto), t(' fim previsto', T.secundario)] : [])] : [])] : [];
    const daLegenda = sabe ? 40 + (barra >= 75 ? 14 + (comparar ? 18 : 0) : 0) : 0;
    corpo.push({ chave: 'legenda', daEsquerda: [vazia], doMeio: [...(sabe ? [...(daLegenda <= barra ? legenda : []), ' '.repeat(Math.max(0, barra - (daLegenda <= barra ? daLegenda : 0)))] : [t(caber(SEM_PREVISAO.find(x => comprimento(x) <= barra) ?? '', barra), T.secundario)])] });

    const total = fase === 'antes' ? p.fimPrevisto : p.fim, tempo = total === null ? '' : emSegundos(total);
    const notas = !linhas.length ? [''] : !p.medidas && fase !== 'depois' ? ['sem previsão'] : !tempo ? [''] : fase === 'depois' ? [`tudo pronto em ${tempo}`, tempo] : p.completa ? [`tudo pronto em cerca de ${tempo}`, `cerca de ${tempo}`, tempo] : [`mais de ${tempo}`, tempo];
    const nota = notas.find(x => x.length <= largura - 20) ?? '';
    return h(Painel, { ...moldura, nome: 'Sequência', nota, largura, altura },
        ...(linhas.length ? corpo.slice(0, lugares).map(({ chave, daEsquerda, doMeio }, k) => linha(chave, ...daEsquerda, ...doMeio, ...(daDireita ? ['   ', ...(factos[k] ? bocadosDoPar(daDireita, factos[k][0], factos[k][1], factos[k][2] ?? T.texto) : [])] : [])))
            : [linha('vazia', t(estado.alvos.length ? 'todas as cadeiras estão inscritas' : 'sem dados', T.secundario))]));
}
