const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// O arranque de uma sessão do Claude Code (CLAUDE.md §2): o hook mostra o ramo, o `git status` e o essencial do ESTADO.md.
// R483 (D404): já não procura `SNIPER_PROJECT_STATUS-N.md`; o ficheiro é o ESTADO.md (`test/r483-sem-chicla.test.js` vê o resto).
const { resumoDoEstado, precisaDeInstalar, ESTADO } = require('../scripts/claude-inicio');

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

test('o ficheiro de estado é o ESTADO.md', () => {
    assert.equal(ESTADO, 'ESTADO.md');
    assert.ok(fs.existsSync(path.join(RAIZ, ESTADO)));
});

test('resumoDoEstado dá a versão, só a entrada «Last updated» mais recente e as decisões em aberto com a próxima tarefa', () => {
    const texto = [
        '# Estado do projeto', '', 'Texto de abertura.', '', '**Current version:** v1 (round 3)', '',
        '**Last updated (round 3):** a nova.', '', '**Last updated (round 2):** a velha.', '', '## Snapshot', '', '- Done: x', '',
        '## Next up', '', '**Open decisions (R3): nenhuma.** **Próxima tarefa:** a seguinte.', '', '## Gates', '', '| G |'
    ].join('\n');
    const resumo = resumoDoEstado(texto);
    assert.match(resumo, /\*\*Current version:\*\* v1 \(round 3\)/);
    assert.match(resumo, /a nova\./);
    assert.match(resumo, /Próxima tarefa:\*\* a seguinte\./);
    assert.doesNotMatch(resumo, /a velha/);
    assert.doesNotMatch(resumo, /## Snapshot|Done: x|\| G \|/);
});

test('resumoDoEstado do ficheiro verdadeiro é curto e tem a versão, a última ronda e a próxima tarefa', () => {
    const resumo = resumoDoEstado(fs.readFileSync(path.join(RAIZ, ESTADO), 'utf8'));
    assert.match(resumo, /^\*\*Current version:\*\*/m);
    assert.match(resumo, /Last updated \(round \d+\)/);
    assert.match(resumo, /Open decisions/);
    assert.ok(resumo.length < 20000, `${resumo.length} caracteres`);
});

test('precisaDeInstalar só quando faltam as dependências de desenvolvimento (o typescript) em node_modules', () => {
    const vistos = [];
    assert.equal(precisaDeInstalar(RAIZ, f => { vistos.push(f); return true; }), false);
    assert.equal(precisaDeInstalar(RAIZ, () => false), true);
    assert.equal(vistos[0], path.join(RAIZ, 'node_modules', 'typescript', 'package.json'));
});

