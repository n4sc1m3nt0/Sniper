const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// O arranque de uma sessão do Claude Code: o hook corre as verificações do CLAUDE.md §1 e mostra o início do ficheiro de estado.
const { resumoDoEstado, ficheiroDeEstado, precisaDeInstalar } = require('../scripts/claude-inicio');

const RAIZ = path.join(__dirname, '..');

test('.claude/settings.json é JSON válido e liga os dois hooks a ficheiros que existem', () => {
    const definicoes = JSON.parse(fs.readFileSync(path.join(RAIZ, '.claude', 'settings.json'), 'utf8'));
    const comandos = [];
    for (const lista of Object.values(definicoes.hooks)) {
        for (const grupo of lista) for (const hook of grupo.hooks) comandos.push(hook.command);
    }
    assert.ok(comandos.some(c => c.includes('scripts/claude-inicio.js')), 'SessionStart');
    assert.ok(comandos.some(c => c.includes('scripts/claude-guarda.js')), 'PreToolUse');
    assert.match(definicoes.hooks.PreToolUse[0].matcher, /Bash/);
    assert.match(definicoes.hooks.PreToolUse[0].matcher, /Read/);
    for (const ficheiro of ['scripts/claude-inicio.js', 'scripts/claude-guarda.js']) assert.ok(fs.existsSync(path.join(RAIZ, ficheiro)), ficheiro);
    assert.deepEqual(definicoes.permissions.deny, ['Read(./.env)', 'Read(./auth.json)'], 'R474: só as credenciais ficam fechadas');
});

test('ficheiroDeEstado escolhe o N maior, mesmo com 99 e 100', () => {
    assert.equal(ficheiroDeEstado(['SNIPER_PROJECT_STATUS-99.md', 'SNIPER_PROJECT_STATUS-100.md', 'README.md']), 'SNIPER_PROJECT_STATUS-100.md');
    assert.equal(ficheiroDeEstado(['README.md']), null);
});

test('resumoDoEstado dá as instruções e só a entrada «Last updated» mais recente', () => {
    const texto = [
        '# Project status', '', '## Instructions', '', '1. Ler.', '', '**Current version:** v1', '', '**Fingerprint:** seq=3 · x',
        '', '**Last updated (round 3):** a nova.', '', '**Last updated (round 2):** a velha.', '', '## Snapshot'
    ].join('\n');
    const resumo = resumoDoEstado(texto);
    assert.match(resumo, /## Instructions/);
    assert.match(resumo, /1\. Ler\./);
    assert.match(resumo, /\*\*Fingerprint:\*\* seq=3/);
    assert.match(resumo, /a nova\./);
    assert.doesNotMatch(resumo, /a velha/);
    assert.doesNotMatch(resumo, /## Snapshot/);
});

test('resumoDoEstado do ficheiro verdadeiro é curto (o ficheiro inteiro tem centenas de KB)', () => {
    const nome = ficheiroDeEstado(fs.readdirSync(RAIZ));
    assert.ok(nome);
    const resumo = resumoDoEstado(fs.readFileSync(path.join(RAIZ, nome), 'utf8'));
    assert.match(resumo, /Last updated \(round \d+\)/);
    assert.ok(resumo.length < 20000, `${resumo.length} caracteres`);
});

test('precisaDeInstalar só quando falta o chicla em node_modules', () => {
    assert.equal(precisaDeInstalar(RAIZ, () => true), false);
    assert.equal(precisaDeInstalar(RAIZ, () => false), true);
});
