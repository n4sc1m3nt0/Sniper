'use strict';
// C5.4j (AN-M4): os tipos davam menos garantia do que parece: `@types/node@26` com `engines: node >=22`, e `noImplicitAny` desligado em tudo.
// 1) `@types/node` fixado à linha 22 (versão exata, no `package.json` e no lockfile); 2) `tsconfig.estrito.json` liga o `noImplicitAny` só
// nos ficheiros que já estão limpos (a lista só cresce, por fatias) e o `npm run check` corre-o. Sem rede nem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { etapas } = require('../scripts/check');

const RAIZ = path.join(__dirname, '..');
const lerJson = (/** @type {string} */ caminho) => JSON.parse(fs.readFileSync(path.join(RAIZ, caminho), 'utf8'));
const TSC = path.join(RAIZ, 'node_modules', 'typescript', 'bin', 'tsc');
const tsc = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [TSC, ...args], { cwd: RAIZ, encoding: 'utf8' });

test('C5.4j: `@types/node` está fixado à linha 22, em versão exata, no `package.json`, no lockfile e instalado', () => {
    const versao = lerJson('package.json').devDependencies['@types/node'];
    assert.match(versao, /^22\.\d+\.\d+$/, 'sem ^ nem ~: exata');
    assert.equal(lerJson('package-lock.json').packages['node_modules/@types/node'].version, versao);
    assert.equal(lerJson('node_modules/@types/node/package.json').version, versao);
    assert.equal(lerJson('package.json').engines.node, '>=22');
});

test('C5.4j: `tsconfig.estrito.json` herda o `tsconfig.json`, liga o `noImplicitAny` e lista só ficheiros que existem (de `lock.js` a `otimizador.js`, por fatias)', () => {
    const e = lerJson('tsconfig.estrito.json');
    assert.equal(e.extends, './tsconfig.json');
    assert.equal(e.compilerOptions.noImplicitAny, true);
    assert.deepEqual(e.include, []);
    for (const f of ['src/lock.js', 'src/modo.js', 'src/estado.js', 'src/config.js', 'src/maquinaEstados.js', 'src/relogio.js', 'src/estadoHttp.js', 'src/resiliencia.js', 'src/posmortem.js', 'src/diagnostico.js', 'src/heartbeat.js', 'src/evidencia.js', 'src/limpar.js', 'src/horarios.js', 'src/retrato.js', 'src/nucleo.js', 'src/login.js', 'src/otimizador.js']) assert.ok(e.files.includes(f), f); // j-1: lock e modo; j-2: o estado e o que ele carrega; j-3: relogio, estadoHttp e resiliencia (os que não arrastam outros); j-4: posmortem, diagnostico e heartbeat; j-5: evidencia e limpar; j-6: horarios e retrato; j-7: nucleo, login e otimizador
    for (const f of e.files) assert.ok(fs.existsSync(path.join(RAIZ, f)), `${f} existe`);
    assert.equal(lerJson('tsconfig.json').compilerOptions.noImplicitAny, undefined, 'o resto fica como estava: o estrito é por ficheiros');
});

test('C5.4j: os ficheiros da lista passam o `tsc` estrito', () => {
    const r = tsc('-p', 'tsconfig.estrito.json');
    assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('C5.4j: a configuração estrita morde: um parâmetro sem tipo falha nela (e passa na normal)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54j-'));
    try {
        fs.writeFileSync(path.join(pasta, 'a.js'), 'function f(x) { return x; }\nf(1);\n');
        const base = { allowJs: true, checkJs: true, noEmit: true, module: 'Node16', moduleResolution: 'Node16', skipLibCheck: true, strict: false, types: [], typeRoots: [] };
        fs.writeFileSync(path.join(pasta, 'normal.json'), JSON.stringify({ compilerOptions: base, files: ['a.js'] }));
        fs.writeFileSync(path.join(pasta, 'estrita.json'), JSON.stringify({ compilerOptions: { ...base, noImplicitAny: true }, files: ['a.js'] }));
        assert.equal(tsc('-p', path.join(pasta, 'normal.json')).status, 0);
        const r = tsc('-p', path.join(pasta, 'estrita.json'));
        assert.equal(r.status, 1);
        assert.match(r.stdout, /TS7006/);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('C5.4j: o `npm run check` corre o `tsc` estrito logo a seguir ao dos tipos JSDoc', () => {
    const nomes = etapas().map(e => e.nome);
    const i = nomes.indexOf('Tipos JSDoc');
    assert.ok(i >= 0 && nomes[i + 1] === 'Tipos JSDoc estritos');
    const e = etapas()[i + 1];
    assert.deepEqual(e.args, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.estrito.json']);
    assert.equal(e.comando, process.execPath);
});

test('C5.4j-7: os tipos do `otimizador.js` já não dizem `any` nas escolhas, nas soluções nem no resultado (só nos dados que o ficheiro não controla)', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, 'src', 'otimizador.js'), 'utf8').split('\n');
    const comAny = linhas.map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => /^\s*(\/\*\*|\*)/.test(l) && /\bany\b/.test(l));
    assert.deepEqual(comAny, [], 'JSDoc do otimizador com `any`: ' + comAny.map(x => x.n).join(', '));
});

test('C5.4j-8: os 44 ficheiros de `src/` que já passavam o `noImplicitAny` (e só importam ficheiros que também passam) estão na lista estrita, sem mexer em código', () => {
    const limpos = [
    'src/alertasDoVigia.js',
    'src/aplicarProposta.js',
    'src/cadeiasDeRecurso.js',
    'src/calendario.js',
    'src/calendarioIcs.js',
    'src/ciclos.js',
    'src/configurar-cli.js',
    'src/configurar.js',
    'src/custosDoDia.js',
    'src/datasLista.js',
    'src/diagnosticoHost.js',
    'src/diferencaDeRetratos.js',
    'src/email.js',
    'src/ensaioEstado.js',
    'src/erros.js',
    'src/escritaPrivada.js',
    'src/espacoDeProcura.js',
    'src/esperaArranque.js',
    'src/estado-cli.js',
    'src/fonteBrowser.js',
    'src/fonteReplay.js',
    'src/hostMacos.js',
    'src/ics-cli.js',
    'src/indisponiveis.js',
    'src/leitorIcs.js',
    'src/ler-plataforma-cli.js',
    'src/lerPlataforma.js',
    'src/linhasDoResultado.js',
    'src/listarTurmas.js',
    'src/medir-espaco-cli.js',
    'src/pausaEntreRondas.js',
    'src/processos.js',
    'src/prontidao.js',
    'src/prontidaoEstado.js',
    'src/propostaVsRetrato.js',
    'src/relatorio.js',
    'src/respostaDoGravar.js',
    'src/retratosGuardados.js',
    'src/rotacaoLog.js',
    'src/saidas.js',
    'src/selecaoDeUCs.js',
    'src/turmaNaLista.js',
    'src/turmasDaPagina.js',
    'src/warmup.js'
    ];
    const e = lerJson('tsconfig.estrito.json');
    for (const f of limpos) assert.ok(e.files.includes(f), f);
    assert.equal(new Set(e.files).size, e.files.length, 'sem repetidos');
});

test('C5.4j-9: `vigia.js`, `vigiaCore.js`, `exportarPagina.js` e `notificacoes.js` (que o `vigia.js` importa) estão na lista estrita', () => {
    const e = lerJson('tsconfig.estrito.json');
    for (const f of ['src/vigia.js', 'src/vigiaCore.js', 'src/exportarPagina.js', 'src/notificacoes.js']) assert.ok(e.files.includes(f), f);
});

test('C5.4j-10: `deriva.js`, `otimizar.js` e `shutdown.js` estão na lista estrita', () => {
    const e = lerJson('tsconfig.estrito.json');
    for (const f of ['src/deriva.js', 'src/otimizar.js', 'src/shutdown.js']) assert.ok(e.files.includes(f), f);
});

test('C5.4j-11: `proposta.js` e os que dependem dela (`autopiloto.js`, `autopiloto-cli.js`, `vigiaLeituras.js`, `vigia-plataforma-cli.js`) estão na lista estrita', () => {
    const e = lerJson('tsconfig.estrito.json');
    for (const f of ['src/autopiloto-cli.js', 'src/autopiloto.js', 'src/proposta.js', 'src/vigia-plataforma-cli.js', 'src/vigiaLeituras.js']) assert.ok(e.files.includes(f), f);
});


test('C5.4j-12: os sete de 6 a 8 erros (`cicloDeInscricao.js`, `hostGuard.js`, `inscricaoPorOpcoes.js`, `pontosControlo.js`, `preflight.js`, `testarFluxoSemelhante.js`, `verificar.js`) e `prontidao-cli.js`, que só esperava por eles, estão na lista estrita', () => {
    const e = lerJson('tsconfig.estrito.json');
    for (const f of ['src/cicloDeInscricao.js', 'src/hostGuard.js', 'src/inscricaoPorOpcoes.js', 'src/pontosControlo.js', 'src/preflight.js', 'src/testarFluxoSemelhante.js', 'src/verificar.js', 'src/prontidao-cli.js']) assert.ok(e.files.includes(f), f);
});

test('C5.4j-13: os cinco de 10 erros (`agendar.js`, `ensaioCaos.js`, `estadoAgendador.js`, `latencia.js`, `telemetria.js`) estão na lista estrita', () => {
    const e = lerJson('tsconfig.estrito.json');
    for (const f of ['src/agendar.js', 'src/ensaioCaos.js', 'src/estadoAgendador.js', 'src/latencia.js', 'src/telemetria.js']) assert.ok(e.files.includes(f), f);
});

test('C5.4j-14: `inscricaoPorPerfis.js`, `capturar.js` e `anonimizar.js` estão na lista estrita', () => {
    const e = lerJson('tsconfig.estrito.json');
    for (const f of ['src/inscricaoPorPerfis.js', 'src/capturar.js', 'src/anonimizar.js']) assert.ok(e.files.includes(f), f);
});

test('C5.4j-15: `inscrever.js` está na lista estrita e, com ele, todos os ficheiros de `src/` (um ficheiro novo entra na lista ou este teste falha)', () => {
    const e = lerJson('tsconfig.estrito.json');
    assert.ok(e.files.includes('src/inscrever.js'));
    const deSrc = fs.readdirSync(path.join(RAIZ, 'src')).filter(f => f.endsWith('.js')).map(f => `src/${f}`);
    const fora = deSrc.filter(f => !e.files.includes(f));
    assert.deepEqual(fora, [], `fora da lista estrita: ${fora.join(', ')}`);
});
