const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const N = require('../scripts/notas-email.js');
const { rondasDoChangelog } = require('../src/historico-releases.js');

// R547 (D476): o que se publica (as notas do email, as notas completas e os títulos da página Releases) lê-se por quem usa o sniper.
// Quem pediu, quem aprovou e como se trabalha no projeto não aparecem lá.
const RAIZ = path.join(__dirname, '..');
const PRIMEIRA_PUBLICADA = 491;

test('547: reconhece as expressões internas e deixa passar as palavras parecidas', () => {
    for (const mau of ['publicada a pedido do dono', 'O dono: «força»', 'Painel do Dono', 'a pedido de alguém', 'o CLAUDE.md §4', 'é do agente', 'quatro agentes', 'aceite com `ok`']) {
        assert.equal(N.expressoesInternas(mau).length > 0, true, mau);
    }
    for (const bom of ['cada pedido do `instalar.sh`', 'o LaunchAgent do Mac', 'abandonou a página', '`scripts/dados-do-dono.js`', 'o User-Agent', 'um agendador', 'está ok']) {
        assert.deepEqual(N.expressoesInternas(bom), [], bom);
    }
});

test('547: diz a linha e o texto, para se achar logo', () => {
    assert.deepEqual(N.expressoesInternas('bom\n- feito a pedido do dono, hoje'), ['linha 2: «- feito a pedido do dono, hoje»']);
    assert.throws(() => N.exigirNotasPublicaveis('- do dono', 'As notas X'), /As notas X.*linha 1/s);
    assert.doesNotThrow(() => N.exigirNotasPublicaveis('- limpo', 'As notas X'));
});

test('547: nenhuma nota de email tem expressões internas', () => {
    for (const f of fs.readdirSync(path.join(RAIZ, N.PASTA)).filter(x => /^\d.*\.md$/.test(x))) {
        assert.deepEqual(N.expressoesInternas(fs.readFileSync(path.join(RAIZ, N.PASTA, f), 'utf8')), [], f);
    }
});

test('547: as notas falam a língua de quem usa: sem rondas, decisões, ficheiros de código nem a primeira pessoa', () => {
    for (const f of fs.readdirSync(path.join(RAIZ, N.PASTA)).filter(x => /^\d.*\.md$/.test(x))) {
        const [texto] = fs.readFileSync(path.join(RAIZ, N.PASTA, f), 'utf8').split(`## ${N.TECNICOS}`);
        assert.doesNotMatch(texto, /\b(?:D|R|G-?)\d+\b|\bronda|\b(?:UCs?|mock|commit|CI|CHANGELOG|mutantes?)\b|\.(?:js|mjs|yml)\b|\b(?:Corri|Testei|Mudei|Corrigi)\b/i, f);
        assert.ok(N.notasParaPublicar(RAIZ, f.slice(0, -3)).titulo.length <= 80, f);
    }
});

test('549: cada versão tem detalhes técnicos, sem os códigos nem a maneira de trabalhar do projeto', () => {
    for (const f of fs.readdirSync(path.join(RAIZ, N.PASTA)).filter(x => /^\d.*\.md$/.test(x))) {
        const { tecnicos } = N.notasParaPublicar(RAIZ, f.slice(0, -3)).notas;
        assert.ok(tecnicos.length > 0, `${f}: falta a secção «${N.TECNICOS}»`);
        for (const t of tecnicos) assert.doesNotMatch(t, /\b(?:[DR]\d{3}|G-?\d+)\b|\brondas? \d|\bregra \d|\b(?:CHANGELOG|ROADMAP|mutantes?|Corri|Testei|Mudei|Corrigi)\b/i, f);
    }
});

test('547: o registo do projeto também não tem expressões internas nas versões publicadas', () => {
    const rondas = rondasDoChangelog(fs.readFileSync(path.join(RAIZ, 'CHANGELOG.md'), 'utf8')).filter(r => r.ronda >= PRIMEIRA_PUBLICADA);
    assert.ok(rondas.length > 0);
    for (const r of rondas) assert.deepEqual(N.expressoesInternas(r.texto), [], `ronda ${r.ronda}`);
});
