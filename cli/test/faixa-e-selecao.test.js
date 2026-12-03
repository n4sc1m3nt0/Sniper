import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R135 (2.ª parte, D148): faixa de veredicto, linha selecionada e o ecrã `--fundos` para o dono ver os fundos no Terminal
// do Mac (docs/PLANO-CLI-NOVA.md, tabela de peças). Sem cor, os fundos desaparecem e ficam o `▍`, o `›` e o texto.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FaixaVeredicto, LinhaSelecionada } = await import('../src/componentes.js');
const { EcraFundos, AppFundos } = await import('../src/ecra-fundos.js');
const { aplicarTema } = await import('../src/tema.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const quadro = el => render(el).lastFrame();
const faixa = props => quadro(h(FaixaVeredicto, { largura: 60, texto: 'Tudo certo', contagem: '5 de 5', ...props }));
const com = (opcoes, fn) => { aplicarTema(opcoes); try { return fn(); } finally { aplicarTema({ cores: '24', tema: 'escuro' }); } };

// [tom, tinta do ▍ (papel), fundo da faixa] no escuro a 24 bits (os do mockup)
const TONS = [
    ['sucesso', '38;2;169;216;160', '48;2;29;42;32'],
    ['aviso', '38;2;235;203;134', '48;2;45;40;25'],
    ['erro', '38;2;238;156;160', '48;2;47;31;34'],
    ['info', '38;2;156;197;238', '48;2;27;38;51']
];

for (const [tom, tinta, fundo] of TONS) {
    test(`faixa ${tom}: ▍ na cor do estado, fundo da faixa na linha inteira, texto à esquerda e contagem à direita`, () => {
        const crua = faixa({ tom });
        const limpa = semCor(crua);
        assert.equal(limpa.length, 60, 'a faixa ocupa a largura toda');
        assert.match(limpa, /^▍ Tudo certo\s+5 de 5 $/);
        assert.ok(crua.includes(`${tinta}m▍`), 'o ▍ na cor do estado');
        assert.ok(crua.includes(`${fundo}m`), 'o fundo do estado');
        assert.ok(crua.indexOf(`${fundo}m`) < crua.indexOf('▍'), 'o fundo começa antes do ▍ (linha inteira)');
    });
}

test('faixa: um texto comprido corta-se com … e a contagem fica sempre visível', () => {
    const limpa = semCor(faixa({ tom: 'aviso', texto: 'x'.repeat(200) }));
    assert.equal(limpa.length, 60);
    assert.match(limpa, /^▍ x+… +5 de 5 $/);
});

test('faixa: sem contagem a linha continua inteira; um tom desconhecido nunca se desenha', () => {
    const limpa = semCor(faixa({ tom: 'sucesso', contagem: undefined }));
    assert.equal(limpa.length, 60);
    assert.match(limpa, /^▍ Tudo certo +$/);
    assert.throws(() => FaixaVeredicto({ tom: 'azul', texto: 'x', largura: 40 }), /tom desconhecido: azul/);
});

test('faixa: a 256 cores o escuro não pinta fundo, só o ▍ (a 256 cores o cubo não tem tons escuros com tinta)', () => {
    com({ cores: '256', tema: 'escuro' }, () => {
        const crua = faixa({ tom: 'sucesso' });
        assert.ok(!crua.includes('48;'), 'nenhum fundo');
        assert.ok(crua.includes('38;5;151m▍'), 'o ▍ a 256 cores (151)');
        assert.match(semCor(crua), /^▍ Tudo certo\s+5 de 5\s*$/);
    });
});

test('faixa: no claro a 256 cores o fundo é pintado (194 no sucesso)', () => {
    com({ cores: '256', tema: 'claro' }, () => {
        assert.ok(faixa({ tom: 'sucesso' }).includes('48;5;194m'));
    });
});

test('faixa: sem cor os fundos desaparecem e fica legível só com ▍ e texto', () => {
    com({ cores: '0', tema: 'escuro' }, () => {
        for (const [tom] of TONS) {
            const crua = faixa({ tom });
            assert.ok(!/\u001B\[/.test(crua), `${tom}: nenhum código de cor`);
            assert.match(crua, /^▍ Tudo certo\s+5 de 5$/);
        }
    });
});

const linha = props => quadro(h(LinhaSelecionada, { largura: 50, nome: 'Análise Matemática I', detalhe: 'TP2', ...props }));

test('linha selecionada: › e fundo da seleção na linha inteira', () => {
    const crua = linha({ selecionada: true });
    const limpa = semCor(crua);
    assert.equal(limpa.length, 50);
    assert.match(limpa, /^› Análise Matemática I {2}TP2 +$/);
    assert.ok(crua.includes('48;2;37;36;46m'), 'fundo #25242E');
    assert.ok(crua.includes('38;2;185;180;242m›'), '› na identidade');
});

test('linha não selecionada: sem › e sem fundo, no mesmo sítio', () => {
    const crua = linha({ selecionada: false });
    assert.match(semCor(crua), /^ {2}Análise Matemática I {2}TP2$/);
    assert.ok(!crua.includes('48;'), 'sem fundo');
});

test('linha selecionada: um nome comprido corta-se e nunca passa da largura', () => {
    const limpa = semCor(linha({ selecionada: true, nome: 'n'.repeat(200) }));
    assert.equal(limpa.length, 50);
    assert.match(limpa, /^› n+…/);
});

test('linha selecionada: sem cor continua marcada com › (legível sem o fundo)', () => {
    com({ cores: '0', tema: 'escuro' }, () => {
        const crua = linha({ selecionada: true });
        assert.ok(!/\u001B\[/.test(crua));
        assert.match(crua, /^› Análise Matemática I {2}TP2$/);
    });
});

test('ecrã de fundos: as quatro faixas e uma só linha selecionada, dentro do terminal, a dizer que é demonstração', () => {
    for (const [colunas, linhas] of [[60, 20], [95, 30], [120, 30]]) {
        const crua = quadro(h(EcraFundos, { colunas, linhas, modo: 'simulacao', versao: '2.0.138' })).split('\n');
        const texto = semCor(crua.join('\n'));
        assert.equal(crua.length, linhas, `${colunas}x${linhas}: altura do terminal`);
        crua.forEach((l, i) => assert.ok(semCor(l).length <= colunas, `linha ${i + 1} a ${colunas}x${linhas}`));
        assert.match(texto, /demonstração/i);
        assert.match(texto, /nada daqui é estado real/);
        for (const tom of ['sucesso', 'aviso', 'erro', 'informação']) assert.match(texto, new RegExp(`faixa de ${tom}`, 'i'));
        assert.equal(texto.split('›').length - 1, 1, 'uma só linha selecionada');
        assert.match(texto, /simulação ●/, 'o modo aparece como em todos os ecrãs');
    }
});

test('ecrã de fundos: nenhuma faixa diz «confirmada» nem mostra uma contagem a fingir estado real', () => {
    const texto = semCor(quadro(h(EcraFundos, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '1' })));
    assert.doesNotMatch(texto, /confirmad/i);
    assert.doesNotMatch(texto, /\d+ de \d+/);
});

test('--fundos: é uma opção sem valor e o resto continua como estava', () => {
    assert.equal(lerArgumentos(['--fundos']).fundos, true);
    assert.equal(lerArgumentos([]).fundos, false);
    assert.match(lerArgumentos(['--fundos', '--tema', 'claro']).erro, /já não existe/, 'o --tema deixou de existir na T7 (D182)');
    assert.match(lerArgumentos(['--nao-existe']).erro, /--fundos/);
});

test('--fundos: a app mostra o ecrã de fundos e sai com q', async () => {
    const { lastFrame, stdin } = render(h(AppFundos, { modo: 'simulacao', versao: '2.0.138' }));
    assert.match(semCor(lastFrame()), /Fundos/);
    assert.match(semCor(lastFrame()), /q sai/);
    stdin.write('q');
});

test('--fundos: a entrada desenha o ecrã de fundos em vez do estado, e sem a opção desenha o estado', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async argv => {
        const escolhidos = [];
        const falso = { waitUntilExit: async () => {}, unmount() {} };
        await executar({ estiloAntigo: true,
            argv, env: { TERM: 'xterm-256color' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            renderizar: () => falso,
            criarElemento: () => { escolhidos.push('estado'); return null; },
            criarElementoFundos: () => { escolhidos.push('fundos'); return null; }
        });
        return escolhidos;
    };
    assert.deepEqual(await correr(['--fundos']), ['fundos']);
    assert.deepEqual(await correr([]), ['estado']);
});
