import { test } from 'node:test';
import assert from 'node:assert/strict';

// R311 (U12a, D268): o leitor puro das sequências SGR do rato (`ESC [ < b ; x ; y M|m`). Sem terminal, sem Ink, sem ficheiros.
// Coordenadas inventadas. As posições do terminal começam em 1.
const m = await import('../src/rato.js');

const seq = (b, x, y, fim = 'M') => `\u001B[<${b};${x};${y}${fim}`;

test('botão esquerdo: carregar e largar, com a posição (começa em 1)', () => {
    assert.deepEqual(m.lerEventoDeRato(seq(0, 12, 7)), { tipo: 'carrega', botao: 'esquerdo', x: 12, y: 7, shift: false, alt: false, ctrl: false });
    assert.deepEqual(m.lerEventoDeRato(seq(0, 12, 7, 'm')), { tipo: 'solta', botao: 'esquerdo', x: 12, y: 7, shift: false, alt: false, ctrl: false });
});

test('os outros botões: meio e direito', () => {
    assert.equal(m.lerEventoDeRato(seq(1, 1, 1))?.botao, 'meio');
    assert.equal(m.lerEventoDeRato(seq(2, 1, 1))?.botao, 'direito');
});

test('a roda: 64 para cima, 65 para baixo, 66 e 67 de lado; sem botão', () => {
    assert.deepEqual(m.lerEventoDeRato(seq(64, 5, 9)), { tipo: 'roda', direcao: 'cima', x: 5, y: 9, shift: false, alt: false, ctrl: false });
    assert.equal(m.lerEventoDeRato(seq(65, 5, 9))?.direcao, 'baixo');
    assert.equal(m.lerEventoDeRato(seq(66, 5, 9))?.direcao, 'esquerda');
    assert.equal(m.lerEventoDeRato(seq(67, 5, 9))?.direcao, 'direita');
    assert.equal(m.lerEventoDeRato(seq(64, 5, 9))?.botao, undefined, 'a roda não é um botão');
});

test('as teclas modificadoras: shift 4, alt 8, ctrl 16 (somam-se), também na roda', () => {
    assert.deepEqual(m.lerEventoDeRato(seq(0 + 4, 3, 3)), { tipo: 'carrega', botao: 'esquerdo', x: 3, y: 3, shift: true, alt: false, ctrl: false });
    assert.deepEqual(m.lerEventoDeRato(seq(0 + 8, 3, 3)), { tipo: 'carrega', botao: 'esquerdo', x: 3, y: 3, shift: false, alt: true, ctrl: false });
    assert.deepEqual(m.lerEventoDeRato(seq(0 + 16, 3, 3)), { tipo: 'carrega', botao: 'esquerdo', x: 3, y: 3, shift: false, alt: false, ctrl: true });
    assert.deepEqual(m.lerEventoDeRato(seq(0 + 4 + 16, 3, 3)), { tipo: 'carrega', botao: 'esquerdo', x: 3, y: 3, shift: true, alt: false, ctrl: true });
    assert.deepEqual(m.lerEventoDeRato(seq(65 + 8, 3, 3)), { tipo: 'roda', direcao: 'baixo', x: 3, y: 3, shift: false, alt: true, ctrl: false });
});

test('o movimento (bit 32) lê-se como movimento, para quem o recebe o poder ignorar', () => {
    assert.equal(m.lerEventoDeRato(seq(32, 4, 4))?.tipo, 'movimento');
    assert.equal(m.lerEventoDeRato(seq(35, 4, 4))?.tipo, 'movimento', 'movimento sem botão carregado');
    assert.equal(m.lerEventoDeRato(seq(32, 4, 4))?.botao, 'esquerdo');
});

test('o que não é uma sequência de rato válida dá null e nunca lança', () => {
    const maus = [
        '', 'a', 'q', '\u001B', '\u001B[', '\u001B[A', '\u001B[<', '\u001B[<0;1;1', // incompleto
        seq(0, 0, 5), seq(0, 5, 0), // as posições começam em 1
        seq(128, 1, 1), seq(999, 1, 1), // fora do que se sabe ler
        seq(64, 1, 1, 'm'), seq(65, 1, 1, 'm'), // a roda nunca se «larga»
        seq(3, 4, 4), seq(3, 4, 4, 'm'), // «nenhum botão» só existe no movimento
        seq(32, 4, 4, 'm'), seq(64 + 32, 4, 4), // o movimento não se «larga»; a roda não se move
        seq(0, 1, 1) + 'x', 'x' + seq(0, 1, 1), // lixo à volta: um só evento por texto
        '\u001B[<a;1;1M', '\u001B[<0;1M', '\u001B[<0;1;1;1M', '\u001B[<-1;1;1M', '\u001B[<0;1;1X',
        '\u001B[<0;999999;1M', '\u001B[0;1;1M', // coordenada absurda; faltou o `<`
        null, undefined, 42, {}, [],
    ];
    for (const texto of maus) assert.equal(m.lerEventoDeRato(texto), null, `devia dar null: ${JSON.stringify(texto)}`);
});

test('extrair: vários eventos de um bloco, na ordem, e o resto fica como estava', () => {
    const bloco = 'a' + seq(0, 2, 3) + 'b' + seq(64, 4, 5) + seq(0, 2, 3, 'm') + 'cd';
    const r = m.extrairEventosDeRato(bloco);
    assert.deepEqual(r.eventos.map(e => e.tipo), ['carrega', 'roda', 'solta']);
    assert.equal(r.resto, 'abcd');
    assert.equal(r.pendente, '');
});

test('extrair: um bloco sem rato fica intacto e sem eventos', () => {
    for (const t of ['', 'q', 'abc', '\u001B[A', '\u001B[B', '\r', '\u007F']) {
        assert.deepEqual(m.extrairEventosDeRato(t), { eventos: [], resto: t, pendente: '' }, JSON.stringify(t));
    }
});

test('extrair: o Esc sozinho, ou com `[`, é uma tecla e nunca se engole', () => {
    assert.deepEqual(m.extrairEventosDeRato('\u001B'), { eventos: [], resto: '\u001B', pendente: '' });
    assert.deepEqual(m.extrairEventosDeRato('\u001B['), { eventos: [], resto: '\u001B[', pendente: '' });
    assert.deepEqual(m.extrairEventosDeRato('x\u001B'), { eventos: [], resto: 'x\u001B', pendente: '' });
});

test('extrair: uma sequência cortada no fim do bloco fica pendente (e sai do resto); a outra metade completa-a', () => {
    const a = m.extrairEventosDeRato('q' + '\u001B[<0;12');
    assert.deepEqual(a, { eventos: [], resto: 'q', pendente: '\u001B[<0;12' });
    const b = m.extrairEventosDeRato(a.pendente + ';7M' + 'z');
    assert.deepEqual(b.eventos, [{ tipo: 'carrega', botao: 'esquerdo', x: 12, y: 7, shift: false, alt: false, ctrl: false }]);
    assert.equal(b.resto, 'z');
    assert.equal(b.pendente, '');
    for (const corte of ['\u001B[<', '\u001B[<0', '\u001B[<0;', '\u001B[<0;1;', '\u001B[<0;1;1']) {
        assert.equal(m.extrairEventosDeRato(corte).pendente, corte, `pendente: ${JSON.stringify(corte)}`);
    }
});

test('extrair: lixo que parece rato mas não é válido sai do resto, sem evento (nunca vira teclas)', () => {
    const r = m.extrairEventosDeRato('a' + seq(0, 0, 0) + 'b' + seq(200, 1, 1) + 'c');
    assert.deepEqual(r.eventos, []);
    assert.equal(r.resto, 'abc', 'as sequências inválidas não chegam ao resto como teclas');
});

test('extrair: um pendente que não acaba nunca cresce sem fim (limite) e depois deixa de ser pendente', () => {
    const longo = '\u001B[<' + '1;'.repeat(40);
    const r = m.extrairEventosDeRato('k' + longo);
    assert.equal(r.pendente, '', 'passou o limite: não é um rato que se espere ver completo');
    assert.equal(r.resto, 'k', 'e também não vira teclas: sai tudo o que parecia rato');
    assert.deepEqual(r.eventos, []);
    const noLimite = '\u001B[<' + '1;'.repeat(9); // 3 + 18 = 21 carateres: ainda cabe
    assert.equal(m.extrairEventosDeRato(noLimite).pendente, noLimite, 'dentro do limite continua pendente');
});

test('extrair: não lança com entradas que não são texto', () => {
    for (const x of [null, undefined, 42, {}, []]) assert.deepEqual(m.extrairEventosDeRato(x), { eventos: [], resto: '', pendente: '' });
});

test('as sequências que ligam e desligam o rato vêm do mesmo módulo e batem com as da app', async () => {
    const app = await import('../src/app.js');
    assert.equal(m.ATIVAR_RATO, app.ATIVAR_RATO);
    assert.equal(m.DESATIVAR_RATO, app.DESATIVAR_RATO);
    assert.ok(m.ATIVAR_RATO.includes('?1000h') && m.ATIVAR_RATO.includes('?1006h'));
    assert.ok(!/\?100[23]/.test(m.ATIVAR_RATO), 'nunca se liga o movimento (D268: sem hover)');
});
