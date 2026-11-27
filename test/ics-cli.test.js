const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { executar } = require('../src/ics-cli');

const REAIS = path.join(__dirname, 'fixtures', 'real');
const AGORA = new Date('2026-11-26T22:30:15Z');

/** Corre o comando numa pasta temporária e devolve o que ele escreveu e disse. */
function correr(/** @type {string[]} */ args, /** @type {(pasta: string) => void} */ preparar = () => {}) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ics-cli-'));
    /** @type {string[]} */ const dito = [];
    try {
        preparar(pasta);
        const codigo = executar(args.map(a => a.replace('<pasta>', pasta)), {
            agora: AGORA, cwd: pasta, log: m => dito.push(m), erro: m => dito.push(m)
        });
        const ficheiros = fs.readdirSync(pasta);
        return { codigo, dito: dito.join('\n'), ficheiros, ler: (/** @type {string} */ f) => fs.readFileSync(path.join(pasta, f), 'utf-8') };
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

test('lê todos os *-feed.json de uma pasta e escreve outputs/horario.ics (B3: fora da raiz)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ics-cli-'));
    try {
        const dito = [];
        const codigo = executar([REAIS], { agora: AGORA, cwd: pasta, log: m => dito.push(m), erro: m => dito.push(m) });
        assert.equal(codigo, 0);
        const ics = fs.readFileSync(path.join(pasta, 'outputs', 'horario.ics'), 'utf-8');
        assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
        const n = (ics.match(/BEGIN:VEVENT/g) || []).length;
        assert.ok(n > 0);
        assert.match(dito.join('\n'), new RegExp(`${n} aulas`));
        assert.deepEqual(fs.readdirSync(pasta), ['outputs']);
        assert.deepEqual(fs.readdirSync(path.join(pasta, 'outputs')), ['horario.ics']);
        assert.match(dito.join('\n'), /outputs[\\/]horario\.ics/);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('aceita ficheiros e --saida; não escreve nada fora do ficheiro pedido', () => {
    const r = correr([path.join(REAIS, '06-analise-matematica-ii-feed.json'), '--saida', 'meu.ics']);
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.ficheiros, ['meu.ics']);
});

test('recusa uma saída que não termina em .ics (não pisa config.json nem outros ficheiros)', () => {
    const r = correr([REAIS, '--saida', 'config.json'], pasta => fs.writeFileSync(path.join(pasta, 'config.json'), '{"x":1}'));
    assert.equal(r.codigo, 2);
    assert.match(r.dito, /\.ics/);
    assert.deepEqual(r.ficheiros, ['config.json']);
});

test('sem caminhos e sem pasta capturas/: explica o uso e sai com 2', () => {
    const r = correr([]);
    assert.equal(r.codigo, 2);
    assert.match(r.dito, /capturas|uso/i);
    assert.deepEqual(r.ficheiros, []);
});

test('um JSON inválido pára tudo e não escreve calendário', () => {
    const r = correr(['<pasta>/mau-feed.json'], pasta => fs.writeFileSync(path.join(pasta, 'mau-feed.json'), '{não é json'));
    assert.equal(r.codigo, 1);
    assert.match(r.dito, /mau-feed\.json/);
    assert.deepEqual(r.ficheiros, ['mau-feed.json']);
});

test('feeds sem nenhuma aula inscrita: diz porquê, sai com 1 e não escreve um calendário vazio', () => {
    const r = correr(['<pasta>/vazio-feed.json'], pasta => fs.writeFileSync(path.join(pasta, 'vazio-feed.json'), JSON.stringify([{ id: '1', start: '2027-02-15 09:00', end: '2027-02-15 11:00', className: '' }])));
    assert.equal(r.codigo, 1);
    assert.match(r.dito, /inscrit/i);
    assert.deepEqual(r.ficheiros, ['vazio-feed.json']);
});

test('um caminho que não existe é erro de uso, não falha em silêncio', () => {
    const r = correr(['<pasta>/nao-existe']);
    assert.equal(r.codigo, 2);
    assert.match(r.dito, /nao-existe/);
});

test('o package.json tem o script `ics`', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf-8'));
    assert.equal(pkg.scripts.ics, 'node src/ics-cli.js');
});

test('um JSON inválido ao lado de um válido também pára tudo: nada é escrito', () => {
    const r = correr([path.join(REAIS, '06-analise-matematica-ii-feed.json'), '<pasta>/mau-feed.json'], pasta => fs.writeFileSync(path.join(pasta, 'mau-feed.json'), '[1,'));
    assert.equal(r.codigo, 1);
    assert.deepEqual(r.ficheiros, ['mau-feed.json']);
});

test('sem argumentos usa a captura mais recente de capturas/AAAA-MM-DD_HHMMSS/', () => {
    const feed = path.join(REAIS, '06-analise-matematica-ii-feed.json');
    const vazio = JSON.stringify([{ id: '1', start: '2027-02-15 09:00', end: '2027-02-15 11:00', className: '' }]);
    const r = correr([], pasta => {
        const antiga = path.join(pasta, 'capturas', '2026-11-24_090000');
        const nova = path.join(pasta, 'capturas', '2026-11-26_100000');
        fs.mkdirSync(antiga, { recursive: true });
        fs.mkdirSync(nova, { recursive: true });
        fs.writeFileSync(path.join(antiga, 'x-feed.json'), vazio);
        fs.copyFileSync(feed, path.join(nova, '06-feed.json'));
    });
    assert.equal(r.codigo, 0, r.dito);
    assert.match(r.dito, /1 ficheiro/);
    assert.ok(r.ficheiros.includes('outputs'));
});

test('capturas/ sem nenhuma captura com feeds: erro de uso', () => {
    const r = correr([], pasta => fs.mkdirSync(path.join(pasta, 'capturas', '2026-11-26_100000'), { recursive: true }));
    assert.equal(r.codigo, 2);
    assert.match(r.dito, /capturar/);
});
