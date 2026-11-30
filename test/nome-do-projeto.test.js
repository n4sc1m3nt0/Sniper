const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gerarIcs } = require('../src/calendario');

// R135: o projeto chama-se UC-Sniper (D143). «InforEstudante» continua a ser o nome da plataforma
// (URLs, variáveis INFORESTUDANTE_*, «verifica à mão no InforEstudante»); o que não pode voltar é o
// nome antigo do BOT. O histórico (CHANGELOG, ROADMAP, arquivos, auditorias, mockups) fica como foi escrito.

const RAIZ = path.join(__dirname, '..');
const NOME_ANTIGO = /inforestudante[-. ]bot|bot[-. ]inforestudante|INFORESTUDANTE_BOT/i;
const FICHEIROS_VIVOS = /\.(?:js|mjs|json|md|plist)$/;
const IGNORAR = [/^node_modules\//, /^cli\/node_modules\//, /^docs\/archive\//, /^docs\/mockup\//, /^docs\/AUDIT-RONDA-/, /^test\/fixtures\//,
    /^CHANGELOG\.md$/, /^ROADMAP\.md$/, /^FILES\./, /package-lock\.json$/, /^UC_SNIPER_PROJECT_STATUS-\d+\.md$/, /^test\/nome-do-projeto\.test\.js$/];

function ficheirosVivos() {
    const lista = [];
    (function visitar(pasta) {
        for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
            const rel = path.relative(RAIZ, path.join(pasta, item.name)).split(path.sep).join('/');
            if (item.isDirectory()) { if (item.name !== '.git' && !IGNORAR.some(r => r.test(`${rel}/`))) visitar(path.join(pasta, item.name)); }
            else if (FICHEIROS_VIVOS.test(item.name) && !IGNORAR.some(r => r.test(rel))) lista.push(rel);
        }
    })(RAIZ);
    return lista.sort();
}

test('o nome antigo do bot não aparece em nenhum ficheiro vivo (exceto o sufixo dos UID do .ics, que tem de ficar estável)', () => {
    const achados = [];
    for (const rel of ficheirosVivos()) {
        fs.readFileSync(path.join(RAIZ, rel), 'utf-8').split(/\r?\n/).forEach((linha, i) => {
            if (NOME_ANTIGO.test(linha) && !/UID:/.test(linha)) achados.push(`${rel}:${i + 1}: ${linha.trim().slice(0, 100)}`);
        });
    }
    assert.deepEqual(achados, []);
});

test('os pacotes chamam-se uc-sniper e uc-sniper-cli', () => {
    assert.equal(JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf-8')).name, 'uc-sniper');
    assert.equal(JSON.parse(fs.readFileSync(path.join(RAIZ, 'cli', 'package.json'), 'utf-8')).name, 'uc-sniper-cli');
});

test('o modelo do launchd tem o nome novo e o ficheiro antigo já não existe', () => {
    assert.ok(fs.existsSync(path.join(RAIZ, 'docs', 'pt.uc-sniper.agendar.plist')));
    assert.ok(!fs.existsSync(path.join(RAIZ, 'docs', 'pt.inforestudante.bot.agendar.plist')));
    assert.match(fs.readFileSync(path.join(RAIZ, 'docs', 'pt.uc-sniper.agendar.plist'), 'utf-8'), /<string>pt\.uc-sniper\.agendar<\/string>/);
});

test('o .ics é produzido por uc-sniper, mas os UID mantêm o sufixo antigo para um novo import atualizar e não duplicar (D145)', () => {
    const ics = gerarIcs([{ id: '9', uc: 'Cálculo', turma: 'TP1', sala: 'B1', inicio: '2027-02-15 09:00', fim: '2027-02-15 11:00' }],
        { agora: new Date('2026-11-30T10:00:00Z') });
    assert.match(ics, /PRODID:-\/\/uc-sniper\/\/horario\/\/PT/);
    assert.match(ics, /UID:9-20270215T090000@inforestudante-bot/);
});

test('os títulos das notificações e do pacote de diagnóstico dizem UC-Sniper (as mensagens «verifica à mão no InforEstudante» ficam, é a plataforma)', () => {
    const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(RAIZ, f), 'utf-8');
    assert.match(ler('src/agendar.js'), /\$\{prefixoModo\}UC-Sniper: à espera de condições/);
    assert.match(ler('src/agendar.js'), /\$\{prefixoModo\}UC-Sniper: VERMELHO, não vai inscrever/);
    assert.match(ler('src/pontosControlo.js'), /\$\{prefixoModo\}UC-Sniper \$\{ponto\}/);
    assert.match(ler('src/preflight.js'), /Teste preflight UC-Sniper/);
    assert.match(ler('src/diagnostico.js'), /Pacote de diagnóstico UC-Sniper\./);
    for (const f of ['src/agendar.js', 'src/pontosControlo.js', 'src/preflight.js', 'src/diagnostico.js']) {
        assert.doesNotMatch(ler(f), /(?:\}|: |preflight |diagnóstico )InforEstudante(?:[:.]| \$\{ponto\}|\s*['`])/, f);
    }
});
