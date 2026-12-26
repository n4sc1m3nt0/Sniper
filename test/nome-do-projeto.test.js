const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gerarIcs } = require('../src/calendario');
const { seguidosPeloGit } = require('./ajudas/git');

// R135: o projeto chama-se Sniper (D143). «InforEstudante» continua a ser o nome da plataforma
// (URLs, variáveis INFORESTUDANTE_*, «verifica à mão no InforEstudante»); o que não pode voltar é o
// nome antigo do BOT. O histórico (CHANGELOG, ROADMAP, arquivos, auditorias, mockups) fica como foi escrito.

const RAIZ = path.join(__dirname, '..');
const NOME_ANTIGO = /inforestudante[-. ]bot|bot[-. ]inforestudante|INFORESTUDANTE_BOT/i;
const FICHEIROS_VIVOS = /\.(?:js|mjs|json|md|plist)$/;
const IGNORAR = [/^node_modules\//, /^cli\/node_modules\//, /^docs\/archive\//, /^docs\/mockup\//, /^docs\/AUDIT-RONDA-/, /^test\/fixtures\//,
    /^CHANGELOG\.md$/, /^ROADMAP\.md$/, /package-lock\.json$/, /^ESTADO\.md$/, /^test\/nome-do-projeto\.test\.js$/];

// R483: só o que o git segue; a pasta de trabalho do dono tem configurações e registos dele (fora do git) que não contam.
function ficheirosVivos() {
    return seguidosPeloGit('.').filter(rel => FICHEIROS_VIVOS.test(path.basename(rel)) && !IGNORAR.some(r => r.test(rel))).sort();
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

test('os pacotes chamam-se sniper e sniper-cli', () => {
    assert.equal(JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf-8')).name, 'sniper');
    assert.equal(JSON.parse(fs.readFileSync(path.join(RAIZ, 'cli', 'package.json'), 'utf-8')).name, 'sniper-cli');
});

test('o modelo do launchd tem o nome novo e o ficheiro antigo já não existe', () => {
    assert.ok(fs.existsSync(path.join(RAIZ, 'docs', 'pt.sniper.agendar.plist')));
    assert.ok(!fs.existsSync(path.join(RAIZ, 'docs', 'pt.inforestudante.bot.agendar.plist')));
    assert.match(fs.readFileSync(path.join(RAIZ, 'docs', 'pt.sniper.agendar.plist'), 'utf-8'), /<string>pt\.sniper\.agendar<\/string>/);
});

test('o .ics é produzido por sniper, mas os UID mantêm o sufixo antigo para um novo import atualizar e não duplicar (D145)', () => {
    const ics = gerarIcs([{ id: '9', uc: 'Cálculo', turma: 'TP1', sala: 'B1', inicio: '2027-02-15 09:00', fim: '2027-02-15 11:00' }],
        { agora: new Date('2026-11-30T10:00:00Z') });
    assert.match(ics, /PRODID:-\/\/sniper\/\/horario\/\/PT/);
    assert.match(ics, /UID:9-20270215T090000@inforestudante-bot/);
});

test('os títulos das notificações e do pacote de diagnóstico dizem Sniper (as mensagens «verifica à mão no InforEstudante» ficam, é a plataforma)', () => {
    const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(RAIZ, f), 'utf-8');
    assert.match(ler('src/cicloAgendado.js'), /avisar\('sniper: falta uma condição'/);
    assert.match(ler('src/cicloAgendado.js'), /avisar\('sniper: o bot parou — faz à mão já'/);
    assert.match(ler('src/pontosControlo.js'), /\$\{prefixoModo\}sniper \$\{ponto\}/);
    assert.match(ler('src/preflight.js'), /Teste preflight sniper/);
    assert.match(ler('src/diagnostico.js'), /Pacote de diagnóstico sniper\./);
    for (const f of ['src/agendar.js', 'src/cicloAgendado.js', 'src/pontosControlo.js', 'src/preflight.js', 'src/diagnostico.js']) {
        assert.doesNotMatch(ler(f), /(?:\}|: |preflight |diagnóstico )InforEstudante(?:[:.]| \$\{ponto\}|\s*['`])/, f);
    }
});
