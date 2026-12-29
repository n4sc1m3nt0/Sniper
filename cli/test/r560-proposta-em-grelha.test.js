import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';

// R560 (D488): a proposta do iA é a semana desenhada, com um bloco por aula e uma cor por UC. O texto do núcleo (motivos, alternativas, o que muda
// linha a linha) fica em «d detalhes»; o que pede atenção fica sempre à vista.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { EcraResultado } = await import('../src/ecra-resultado.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const { semanaEmBlocos, linhasEmGrelha, resumoDasMudancas, avisosDaProposta } = await import('../src/grelha.js');
const { ASPETO, CORES_DAS_UCS, FUNDOS_DAS_UCS } = await import('../src/aspeto.js');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r'; const ESC = '\u001B'; const BAIXO = '\u001B[B';
const texto = l => l.partes.map(p => p[0]).join('');
const aula = (dia, inicio, fim, rotulo, fixa = false) => ({ dia, inicio, fim, fixa, rotulo });

const NUCLEO = [
    'PROPOSTA',
    'Análise Matemática II TP: TP1  (seg 09:00–11:00; vagas 74)  sem aulas à sexta',
    '    alternativas: TP2, TP3',
    'Física PL: PL2  (ter 14:30–16:00; vagas 3)  nenhuma preferência pesou nesta escolha; atenção: poucas vagas (3)',
    'Horário: segunda sem buracos',
    'Resistência: se metade das turmas esgotasse ao acaso, ficavas com as 2 cadeiras em 90% das vezes (simulação).',
    'Hora H: 2027-02-01 14:00',
    '1 UC de fora: Química (sem turmas publicadas)',
    'Proposta escrita em /p/config.proposto.json. O config.json não foi alterado.',
    'DIFF + Análise Matemática II: TP: TP1, TP2, TP3', 'DIFF ~ Hora H: sem hora -> 2027-02-01 14:00', 'DIFF - Desenho: T: T1',
    'AULA seg 09:00 11:00 0 AMII TP1', 'AULA ter 14:30 16:00 1 Fís PL2',
    'TURMA AMII | Análise Matemática II | TP | TP1 | 74 | TP2, TP3', 'TURMA Fís | Física | PL | PL2 | 3 | '
];

test('560: o resumo lê as turmas em campos, e uma linha malformada não entra em lado nenhum', () => {
    const r = resumoDaProposta([...NUCLEO, 'TURMA partida']);
    assert.deepEqual(r.turmas, [
        { sigla: 'AMII', uc: 'Análise Matemática II', tipo: 'TP', codigo: 'TP1', vagas: 74, planosB: ['TP2', 'TP3'] },
        { sigla: 'Fís', uc: 'Física', tipo: 'PL', codigo: 'PL2', vagas: 3, planosB: [] }
    ]);
    assert.ok(!r.linhas.some(l => l.startsWith('TURMA')));
    assert.equal(resumoDaProposta(['PROPOSTA', 'TURMA A | B | T | T1 | ? | ']).turmas[0].vagas, null, 'sem vagas conhecidas não inventa');
});

test('560: a semana: um bloco por aula, do princípio ao fim, com a hora por baixo e a cor da UC', () => {
    const s = semanaEmBlocos([aula('seg', '09:00', '12:00', 'AMII TP1'), aula('ter', '14:30', '16:00', 'Fís PL2', true)], 76, 20);
    const t = s.map(texto);
    assert.match(t[0], /^\s+segunda\s+terça\s+quarta\s+quinta\s+sexta\s*$/);
    assert.match(t[1], /^09\s+▌ AMII TP1\s+·/);
    assert.match(t[2], /^10\s+▌ 09–12/);
    assert.match(t[3], /^11\s+▌\s+·/);
    assert.match(t[6], /^14\s+·\s+▌ \*Fís PL2/, 'a turma onde já está inscrito leva *');
    assert.match(t[7], /^15\s+·\s+▌ 14:30–16/);
    assert.equal(t.length, 8, 'acaba na última hora com aulas');
    assert.ok(t.every(l => l.length <= 76));
    const cor = (l, qual) => s[l].partes.find(p => p[0].includes(qual))[1];
    assert.notEqual(cor(1, 'AMII'), cor(6, 'Fís'), 'cada UC tem a sua cor');
    const largura = s[1].partes.filter(p => p[3] !== undefined).reduce((n, p) => n + p[0].length, 0);
    assert.ok(largura >= 12, 'o fundo enche a coluna');
    assert.deepEqual(semanaEmBlocos([], 76, 20), []);
});

test('560: aulas ao mesmo tempo marcam-se com ⚠; seguidas dentro da mesma hora não', () => {
    const choque = semanaEmBlocos([aula('seg', '09:00', '11:00', 'AL TP1'), aula('seg', '10:00', '12:00', 'ED T1')], 76, 20);
    assert.match(texto(choque[2]), /⚠ AL TP1\/ED/);
    assert.equal(choque[2].partes.find(p => p[0].includes('⚠'))[1], 'aviso');
    const seguidas = semanaEmBlocos([aula('seg', '09:00', '10:30', 'AL TP1'), aula('seg', '10:30', '12:00', 'ED T1')], 76, 20).map(texto);
    assert.ok(!seguidas.join('').includes('⚠'));
    assert.match(seguidas[2], /▌ ED T1/);
});

test('560: sem altura para tudo, saem primeiro as horas vazias; depois diz-se quantas faltam', () => {
    const aulas = [aula('seg', '08:00', '10:00', 'AL TP1'), aula('sex', '16:00', '18:00', 'BD PL1')];
    const justa = semanaEmBlocos(aulas, 76, 6).map(texto);
    assert.deepEqual(justa.slice(1).map(l => l.slice(0, 2)), ['08', '09', '16', '17']);
    const curta = semanaEmBlocos(aulas, 76, 4).map(texto);
    assert.equal(curta.length, 4);
    assert.match(curta.at(-1), /\+2 horas/);
    assert.deepEqual(semanaEmBlocos(aulas, 76, 2), [], 'uma semana de uma linha não serve para nada');
});

test('560: com sábado e em 80 colunas cabe tudo, sem linhas mais largas do que o ecrã', () => {
    const s = semanaEmBlocos([aula('seg', '09:00', '11:00', 'AMIII TP10'), aula('sáb', '10:00', '12:00', 'ED T1')], 76, 20).map(texto);
    assert.match(s[0], /sábado|sáb/);
    assert.ok(s.every(l => l.length <= 76));
});

test('560: os avisos ficam à vista e o que é pormenor não', () => {
    const avisos = avisosDaProposta(resumoDaProposta(NUCLEO));
    assert.deepEqual(avisos, ['1 UC de fora: Química (sem turmas publicadas)']);
    const outra = avisosDaProposta(resumoDaProposta(['PROPOSTA', 'Uma frase nova do núcleo', 'TURMA A | B | T | T1 | 3 | ']));
    assert.deepEqual(outra, ['Uma frase nova do núcleo'], 'o que não se conhece mostra-se');
});

test('560: o resumo das mudanças conta as UCs e diz sempre o nome das que saem', () => {
    assert.equal(resumoDasMudancas(resumoDaProposta(NUCLEO).diff), 'Ao guardar: 1 UC nova · sai Desenho · muda a hora H');
    const d = itens => resumoDasMudancas({ estado: 'mudancas', itens: itens.map(([sinal, t]) => ({ sinal, texto: t })) });
    assert.equal(d([['+', 'A: T1'], ['+', 'B: T1'], ['~', 'C: T1 -> T2'], ['-', 'D: T1'], ['-', 'E: T1'], ['~', 'Preferências: x -> y'], ['+', 'Ordem das cadeiras: primeiro as que têm menos vagas (A, B)'], ['~', 'Horários: choques entre turmas atualizados']]),
        'Ao guardar: 2 UCs novas · 1 UC alterada · saem D, E · mudam as preferências, a ordem das UCs, os choques de horário');
});

test('560: a tabela das turmas entra quando cabe; senão, fica a legenda e o aviso das poucas vagas', () => {
    const proposta = resumoDaProposta(NUCLEO);
    const alta = linhasEmGrelha({ proposta, largura: 98, espaco: 22, horaH: 'Hora H: x' }).map(texto);
    assert.ok(alta.some(l => /AMII\s+Análise Matemática II\s+TP1\s+74\s+TP2, TP3/.test(l)), alta.join('\n'));
    assert.ok(alta.some(l => /Fís\s+Física\s+PL2\s+3 ⚠\s+nenhum/.test(l)), alta.join('\n'));
    const baixa = linhasEmGrelha({ proposta, largura: 76, espaco: 13, horaH: 'Hora H: x' }).map(texto);
    assert.ok(baixa.length <= 13);
    assert.ok(!baixa.some(l => /Plano B/.test(l)));
    assert.ok(baixa.some(l => /AMII Análise Matemática II/.test(l)), baixa.join('\n'));
    assert.ok(baixa.some(l => /Poucas vagas: Fís PL2 \(3\)/.test(l)), baixa.join('\n'));
    assert.ok(baixa.some(l => /de fora: Química/.test(l)));
    for (const espaco of [1, 3, 5]) assert.ok(linhasEmGrelha({ proposta, largura: 76, espaco, horaH: 'Hora H: x', resumo: 'r' }).length <= espaco, `não cabe em ${espaco}`);
});

test('560: uma turma sem horário publicado diz-se, porque não aparece na semana', () => {
    const proposta = resumoDaProposta([...NUCLEO, 'TURMA Quí | Química | T | T1 | 9 | ']);
    assert.ok(linhasEmGrelha({ proposta, largura: 76, espaco: 20 }).map(texto).includes('Sem horário publicado: Química T1'));
});

const canal = v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const luz = hex => { const [r, g, b] = [1, 3, 5].map(i => canal(parseInt(hex.slice(i, i + 2), 16))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
test('560: as cores das UCs leem-se: 4,5:1 com o fundo do ecrã e com o do bloco, e nenhuma é a do iA', () => {
    assert.equal(CORES_DAS_UCS.length, FUNDOS_DAS_UCS.length);
    assert.equal(new Set(CORES_DAS_UCS).size, CORES_DAS_UCS.length);
    CORES_DAS_UCS.forEach((cor, i) => {
        assert.ok(contraste(cor, ASPETO.fundo) >= 4.5, cor);
        assert.ok(contraste(cor, FUNDOS_DAS_UCS[i]) >= 4.5, `${cor} no bloco`);
        assert.ok(contraste(ASPETO.texto, FUNDOS_DAS_UCS[i]) >= 4.5, `texto no bloco ${i}`);
        assert.ok(![ASPETO.ia, ASPETO.vermelho, ASPETO.aviso, ASPETO.marca].includes(cor));
    });
});

test('560: a demonstração do site pinta as UCs com as mesmas cores', () => {
    const css = readFileSync(new URL('../../site/src/styles/site.css', import.meta.url), 'utf8');
    CORES_DAS_UCS.forEach((cor, i) => {
        assert.ok(css.includes(`.c-uc${i} { color: ${cor}; }`), `uc${i}`);
        assert.ok(css.includes(`.f-${i} { background: ${FUNDOS_DAS_UCS[i]}; }`), `fundo ${i}`);
    });
});

async function ateAProposta({ colunas = 100, linhas = 30, nucleo = NUCLEO } = {}) {
    const f = { pedidos: [] };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas, linhas, semMovimento: true, aoTerminar() {}, lancar: p => { f.pedidos.push(p); return { cancelar() {}, pid: 1 }; } }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const acabar = async ls => { const p = f.pedidos.at(-1); for (const l of ls) p.aoLinha(l); p.aoFim({ codigo: 0, sinal: null }); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    await acabar(['UC 01000068 Alfa', 'UCs: 1']);
    await premir(ENTER); await premir(ENTER);
    await acabar(nucleo);
    return { premir, quadro: () => semCor(a.lastFrame()), pedidos: f.pedidos, fechar: () => a.unmount() };
}

for (const [colunas, linhas] of [[80, 24], [100, 30], [140, 46]]) {
    test(`560: a proposta abre na semana, com a hora H e o campo do «sim» (${colunas}×${linhas})`, async () => {
        const t = await ateAProposta({ colunas, linhas });
        const q = t.quadro();
        for (const r of [/Hora H: 2027-02-01 14:00/, /seg(?:unda)?\s+ter(?:ça)?\s+qua(?:rta)?/, /09\s+▌? ?AMII TP1/, /\*Fís PL2/, /\* já inscrito/, /sai Desenho/, /de fora: Química/, /Escreve sim e carrega em Enter para guardar(?: a configuração)?: ▏/, /d detalhes/]) assert.match(q, r);
        assert.doesNotMatch(q, /nenhuma preferência pesou|config\.proposto\.json|configs\/anteriores/);
        assert.ok(q.split('\n').length <= linhas);
        t.fechar();
    });
}

test('560: «d» abre os detalhes, as setas percorrem-nos e o Esc volta à semana; o «sim» continua a guardar', async () => {
    const t = await ateAProposta({ colunas: 80, linhas: 24 });
    await t.premir('d');
    assert.match(t.quadro(), /sem aulas à sexta/);
    assert.match(t.quadro(), /alternativas: TP2, TP3/);
    for (let i = 0; i < 30; i++) await t.premir(BAIXO);
    assert.match(t.quadro(), /configs\/anteriores/, 'chega ao fim');
    assert.match(t.quadro(), /- Desenho: T: T1/);
    await t.premir(ESC);
    assert.match(t.quadro(), /AMII TP1/);
    for (const c of 'sim') await t.premir(c);
    await t.premir(ENTER);
    assert.deepEqual(t.pedidos.at(-1).argumentos, ['--aplicar']);
    t.fechar();
});

test('560: na paleta, o autopiloto sem argumentos abre o ecrã do iA; com argumentos corre como os outros comandos', async () => {
    for (const [escrito, comIA] of [['autopiloto', true], ['autopiloto --listar', false]]) {
        const lancados = [];
        const a = render(h(App, { semMovimento: true, lancarAutopiloto: () => ({ cancelar() {}, pid: 1 }), lancarComando: p => { lancados.push(p.nome); return { parar() {}, escrever() {} }; } }));
        const pausa = () => new Promise(r => setTimeout(r, 60));
        await pausa();
        a.stdin.write('/'); await pausa();
        for (const c of escrito) { a.stdin.write(c); await new Promise(r => setTimeout(r, 5)); }
        await pausa(); a.stdin.write('\r'); await pausa(); await pausa();
        const q = a.lastFrame().replace(/\u001B\[[0-9;]*m/g, '');
        assert.equal(/iA · site real/.test(q), comIA, q);
        assert.deepEqual(lancados, comIA ? [] : ['autopiloto']);
        a.unmount();
    }
});

test('560: o resumo do resultado diz-se no singular e no plural, e a cor acompanha o que aconteceu', () => {
    const item = situacao => ({ uc: 'A', turmas: ['TP1'], situacao, detalhe: '' });
    const linhaDe = (situacoes, inscritas) => {
        const itens = situacoes.map(item);
        const quadro = render(h(EcraResultado, { modo: 'simulacao', hora: '12:00', colunas: 110, linhas: 36, resultado: { erro: null, semana: [], porCacar: 0, inscritas, itens } })).lastFrame();
        return quadro.split('\n').find(l => /Tens turma|simulação:/.test(l));
    };
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(';');
    for (const [situacoes, inscritas, frase, cor] of [
        [['inscrito'], 1, 'Tens turma na tua UC.', ASPETO.sucesso],
        [['inscrito', 'inscrito'], 2, 'Tens turma nas tuas 2 UCs.', ASPETO.sucesso],
        [['inscrito', 'sem turma'], 1, 'Tens turma em 1 de 2 UCs.', ASPETO.aviso],
        [['sem turma'], 0, 'Tens turma em 0 de 1 UC.', ASPETO.aviso],
        [['simulado'], 0, 'Foi uma simulação: nada ficou gravado.', ASPETO.dados]
    ]) {
        const l = linhaDe(situacoes, inscritas);
        assert.ok(semCor(l).includes(frase), `${frase}: ${l}`);
        assert.ok(l.includes(rgb(cor)), `${frase}: a cor`);
    }
});

test('570: na proposta, as setas escolhem a cadeira de que se veem as aulas e o plano B, sem passar das pontas', async () => {
    const f = await ateAProposta({ colunas: 140, linhas: 45 });
    const titulo = () => /╭─ (Análise Matemática II|Física) ─+ turma/.exec(f.quadro())?.[1];
    assert.equal(titulo(), 'Análise Matemática II');
    await f.premir('\u001B[A'); assert.equal(titulo(), 'Análise Matemática II', 'a primeira');
    await f.premir('\u001B[B'); assert.equal(titulo(), 'Física');
    await f.premir('\u001B[B'); assert.equal(titulo(), 'Física', 'a última');
    await f.premir('\u001B[A'); assert.equal(titulo(), 'Análise Matemática II');
    f.fechar();
});
