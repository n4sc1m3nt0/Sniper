const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ler = (/** @type {string} */ ficheiro) => fs.readFileSync(path.join(__dirname, '..', 'docs', ficheiro), 'utf8');
const plist = ler('pt.inforestudante.bot.agendar.plist');
const doc = ler('AUTOMACAO-MACOS.md');

const MARCADORES = ['/CAMINHO/ABSOLUTO/node', '/CAMINHO/ABSOLUTO/inforestudante-bot', '/CAMINHO/DA/HOME'];

// A3 (ronda 71, achado; ronda 74): no Mac do dono, com os logs do launchd dentro de ~/Documents o
// `launchctl bootstrap` falhou com «Input/output error» (5); com os logs fora dessa pasta carregou.

test('A3: os logs do launchd ficam em ~/Library/Logs/inforestudante-bot, fora da pasta do projeto', () => {
    const caminhos = [...plist.matchAll(/<key>(?:StandardOutPath|StandardErrorPath)<\/key>\s*<string>([^<]+)<\/string>/g)].map(m => m[1]);
    assert.equal(caminhos.length, 2, 'stdout e stderr');
    for (const c of caminhos) assert.ok(c.startsWith('/CAMINHO/DA/HOME/Library/Logs/inforestudante-bot/'), c);
});

test('A3: o plist só tem os três marcadores que o documento manda trocar', () => {
    let resto = plist;
    for (const marcador of MARCADORES) resto = resto.split(marcador).join('/x');
    assert.ok(!resto.includes('CAMINHO'), 'sobrou um marcador que o comando do documento não troca');
    const linhaSed = doc.split('\n').find(l => l.startsWith('sed -e'));
    assert.ok(linhaSed, 'o documento tem o comando sed');
    for (const marcador of MARCADORES) assert.ok(linhaSed.includes(`s#${marcador}#`), `o comando sed do documento não troca ${marcador}`);
});

test('A3: o documento cria a pasta dos logs antes de carregar o agente', () => {
    const criar = doc.indexOf('mkdir -p ~/Library/Logs/inforestudante-bot');
    assert.ok(criar > 0);
    assert.ok(criar < doc.indexOf('launchctl bootstrap gui/'), 'o comando, não a menção no texto');
});

test('A3: o documento avisa das pastas protegidas do macOS e do erro visto', () => {
    assert.match(doc, /~\/Documents/);
    assert.match(doc, /Input\/output error/);
});

test('A3: os logs do launchd que o documento manda ver são os do plist', () => {
    assert.match(doc, /~\/Library\/Logs\/inforestudante-bot\/launchd\.stdout\.log/);
    assert.match(doc, /~\/Library\/Logs\/inforestudante-bot\/launchd\.stderr\.log/);
    assert.match(plist, /launchd\.stdout\.log/);
    assert.match(plist, /launchd\.stderr\.log/);
});
