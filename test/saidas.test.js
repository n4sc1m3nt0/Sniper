'use strict';
// B3 (audit R85, D79): o horário (.ics), o relatório e a otimização trazem dados pessoais (UCs, turmas, salas).
// Por omissão vão para `outputs/`, que a policy do Chicla e o .gitignore já protegem, e não para a raiz,
// onde um `make-delivery` os levaria num zip.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { caminhoSaida, PASTA_SAIDAS } = require('../src/saidas');

const RAIZ = path.join(__dirname, '..');

function pastaTemporaria() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'saidas-'));
}

test('caminhoSaida cria outputs/ e devolve o caminho lá dentro', () => {
    const pasta = pastaTemporaria();
    try {
        assert.equal(PASTA_SAIDAS, 'outputs');
        const caminho = caminhoSaida('x.md', pasta);
        assert.equal(caminho, path.join(pasta, 'outputs', 'x.md'));
        assert.ok(fs.statSync(path.join(pasta, 'outputs')).isDirectory());
        assert.equal(caminhoSaida('y.md', pasta), path.join(pasta, 'outputs', 'y.md'), 'chamar duas vezes não falha');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o relatório escreve em outputs/ e não deixa nada novo na raiz', () => {
    const pasta = pastaTemporaria();
    try {
        fs.writeFileSync(path.join(pasta, 'resultado-123.json'), '[]');
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', 'relatorio.js')], { cwd: pasta, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr + r.stdout);
        assert.deepEqual(fs.readdirSync(pasta).sort(), ['outputs', 'resultado-123.json']);
        assert.deepEqual(fs.readdirSync(path.join(pasta, 'outputs')), ['relatorio-123.md']);
        assert.match(r.stdout, /outputs[\\/]relatorio-123\.md/);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o otimizar e o relatório escolhem o destino por caminhoSaida (guarda contra voltar à raiz)', () => {
    for (const ficheiro of ['otimizar.js', 'relatorio.js', 'ics-cli.js']) {
        const codigo = fs.readFileSync(path.join(RAIZ, 'src', ficheiro), 'utf8');
        assert.match(codigo, /caminhoSaida/, `${ficheiro} tem de usar caminhoSaida`);
    }
    const otimizar = fs.readFileSync(path.join(RAIZ, 'src', 'otimizar.js'), 'utf8');
    assert.doesNotMatch(otimizar, /const destino = `otimizacao-/, 'o otimizar não pode escrever na raiz');
});

test('outputs/ está na policy e no .gitignore', () => {
    const politica = JSON.parse(fs.readFileSync(path.join(RAIZ, 'chicla.policy.json'), 'utf8'));
    assert.ok([...(politica.paths || []), ...(politica.names || [])].some(x => x.replace(/\/$/, '') === 'outputs'));
    assert.match(fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8'), /^\/outputs\/$/m);
});

// ---- R90: resultado-*.json, pedidos-*.json e execucao-*.log também vão para outputs/ ----
const { ficheirosDeSaida } = require('../src/saidas');
const { listarAntigos } = require('../src/limpar');
const { recolherFicheiros } = require('../src/diagnostico');

/** @param {string} pasta @param {string[]} nomes */
function criar(pasta, nomes, conteudo = 'x') {
    for (const nome of nomes) {
        fs.mkdirSync(path.dirname(path.join(pasta, nome)), { recursive: true });
        fs.writeFileSync(path.join(pasta, nome), conteudo);
    }
}

test('ficheirosDeSaida junta outputs/ e a raiz (ficheiros antigos), sem falhar se outputs/ não existir', () => {
    const pasta = pastaTemporaria();
    try {
        assert.deepEqual(ficheirosDeSaida(pasta, /^resultado-/), []);
        criar(pasta, ['resultado-1.json', 'outputs/resultado-2.json', 'outputs/horario.ics', 'outro.json']);
        assert.deepEqual(ficheirosDeSaida(pasta, /^resultado-.*\.json$/).map(f => path.relative(pasta, f)).sort(),
            ['outputs/resultado-2.json', 'resultado-1.json']);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o relatório lê o resultado, o log e os pedidos de outputs/ e escreve lá', () => {
    const pasta = pastaTemporaria();
    try {
        criar(pasta, ['outputs/resultado-77.json'], JSON.stringify([{ uc: 'UC do teste', sucesso: true, turma: 'TP1' }]));
        criar(pasta, ['outputs/execucao-77.log'], '2026-11-23T10:00:00.000Z arrancou\n');
        criar(pasta, ['outputs/pedidos-77.json'], JSON.stringify([{ metodo: 'GET', caminho: '/lista', duracaoMs: 40, status: 200 }]));
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', 'relatorio.js')], { cwd: pasta, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr + r.stdout);
        const texto = fs.readFileSync(path.join(pasta, 'outputs', 'relatorio-77.md'), 'utf8');
        assert.match(texto, /UC do teste/);
        assert.match(texto, /arrancou/, 'leu o log de outputs/');
        assert.match(texto, /Pedidos medidos: 1/, 'leu os pedidos de outputs/');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o limpar varre outputs/ pelos padrões e nunca apaga o horario.ics nem o que é recente', () => {
    const pasta = pastaTemporaria();
    try {
        criar(pasta, ['outputs/resultado-1.json', 'outputs/execucao-1.log', 'outputs/pedidos-1.json', 'outputs/relatorio-1.md',
            'outputs/otimizacao-1.json', 'outputs/horario.ics', 'outputs/resultado-novo.json', 'execucao-velho.log']);
        const velhos = ['outputs/resultado-1.json', 'outputs/execucao-1.log', 'outputs/pedidos-1.json', 'outputs/relatorio-1.md',
            'outputs/otimizacao-1.json', 'outputs/horario.ics', 'execucao-velho.log'];
        for (const f of velhos) fs.utimesSync(path.join(pasta, f), new Date(0), new Date(0));
        const encontrados = listarAntigos(pasta, 30, Date.now()).map(f => path.relative(pasta, f)).sort();
        assert.deepEqual(encontrados, ['execucao-velho.log', 'outputs/execucao-1.log', 'outputs/otimizacao-1.json', 'outputs/pedidos-1.json', 'outputs/relatorio-1.md', 'outputs/resultado-1.json']);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o diagnóstico recolhe resultado, pedidos e log de outputs/, mas não o horario.ics', () => {
    const pasta = pastaTemporaria();
    try {
        criar(pasta, ['outputs/resultado-1.json', 'outputs/pedidos-1.json', 'outputs/execucao-1.log', 'outputs/horario.ics', 'agendador.log']);
        const recolhidos = recolherFicheiros(pasta).map(f => path.relative(pasta, f)).sort();
        assert.deepEqual(recolhidos, ['agendador.log', 'outputs/execucao-1.log', 'outputs/pedidos-1.json', 'outputs/resultado-1.json']);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('guarda: a inscrição escreve os três ficheiros por caminhoSaida e o ensaio-caos lê por ficheirosDeSaida', () => {
    const inscrever = fs.readFileSync(path.join(RAIZ, 'src', 'inscrever.js'), 'utf8');
    for (const prefixo of ['execucao-', 'resultado-', 'pedidos-']) {
        assert.match(inscrever, new RegExp('caminhoSaida\\(`' + prefixo), `inscrever.js tem de escrever ${prefixo}* por caminhoSaida`);
        assert.doesNotMatch(inscrever, new RegExp('(?:writeFileSync|appendFileSync)\\(`' + prefixo), `inscrever.js não pode escrever ${prefixo}* na raiz`);
        for (const nome of ['inscricaoPorPerfis.js', 'inscricaoPorOpcoes.js']) { // R367, R368: as rotas saíram de inscrever.js
            const rota = fs.readFileSync(path.join(RAIZ, 'src', nome), 'utf8');
            assert.doesNotMatch(rota, new RegExp('(?:writeFileSync|appendFileSync)\\(`' + prefixo), `${nome} não pode escrever ${prefixo}* na raiz`);
        }
    }
    assert.match(fs.readFileSync(path.join(RAIZ, 'src', 'ensaioCaos.js'), 'utf8'), /ficheirosDeSaida/);
});
