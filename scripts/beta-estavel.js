'use strict';
// Beta F4 (decisão 25 da R440): o critério de «beta estável» da secção 6 de `docs/AUDIT-CLI-UX-RONDA-440.md`, num só comando:
// `node scripts/beta-estavel.js`. Diz, critério a critério, «cumpre», «falta» ou «do dono» (o que o agente não pode verificar), e sai com 1
// quando falta algum dos verificáveis. Os comandos correm com DRY_RUN=true no ambiente (regra 1): nenhum toca no site real nem grava.
// O critério e o seu estado estão em `docs/BETA-ESTAVEL.md`.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { lerGarantias, problemasDasGarantias } = require('./garantias');

const RAIZ = path.join(__dirname, '..');
const FASES = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F']);

/**
 * Critério 1: as fases da beta que o cartão C7 do ROADMAP ainda não dá como feitas («(fase X feita)»).
 * @param {string} roadmap o texto do ROADMAP.md
 * @returns {string[]} as letras das fases em falta (todas, se não há cartão C7)
 */
function fasesPorFazer(roadmap) {
    const c7 = roadmap.split(/\r?\n/).find(l => l.startsWith('- **C7**'));
    if (!c7) return FASES.slice();
    return FASES.filter(f => !c7.includes(`(fase ${f} feita)`));
}

/**
 * Critério 4: o registo de `docs/MEDIR-ABERTURA.md` tem a linha do antes e a do depois na tabela.
 * @param {string} texto
 * @returns {{ antes: boolean, depois: boolean }}
 */
function medicaoRegistada(texto) {
    return { antes: /^\| \*\*Antes\*\* \|/m.test(texto), depois: /^\| \*\*Depois\*\* \|.*npm run medir-abertura/m.test(texto) };
}

/**
 * Critérios 2, 3, 5 e 6 que precisam de correr: o check (que corre o ensaio de mudanças, o universo sintético, o ensaio-caos, as garantias e o
 * percurso do aluno novo), os testes da CLI e a sua cobertura.
 */
const COMANDOS = Object.freeze([
    { criterio: 2, nome: 'npm run check', comando: 'npm', args: ['run', 'check'] },
    { criterio: 2, nome: 'npm --prefix cli test', comando: 'npm', args: ['--prefix', 'cli', 'test'] },
    { criterio: 2, nome: 'cobertura da cli', comando: process.execPath, args: ['scripts/cobertura.js', '--cli'] },
    { criterio: 3, nome: 'npm run ensaio-caos', comando: 'npm', args: ['run', 'ensaio-caos'] }
]);

/** O que só o dono pode fazer: fora do alcance do agente, nunca marcado como cumprido aqui. */
const DO_DONO = Object.freeze([
    'G-24: a CLI no Terminal.app, num Mac',
    'G-29: os modos dos ficheiros privados, num Mac',
    'o nome da versão da beta (hoje 2.0.N; por exemplo 2.1.0-beta)'
]);

/**
 * As linhas do resultado, uma por critério verificável, mais as do dono.
 * @param {{ criterio: number, texto: string, cumpre: boolean, detalhe?: string }[]} verificacoes
 * @returns {string[]}
 */
function linhasDoResultado(verificacoes) {
    const linhas = verificacoes.map(v => `${v.cumpre ? 'cumpre' : 'FALTA '}  ${v.criterio}. ${v.texto}${v.detalhe ? ` (${v.detalhe})` : ''}`);
    for (const d of DO_DONO) linhas.push(`do dono ${d}`);
    const faltam = verificacoes.filter(v => !v.cumpre).length;
    linhas.push(faltam ? `Beta ainda não estável: ${faltam} critério(s) por cumprir.` : 'Os critérios verificáveis cumprem-se; falta o que é do dono.');
    return linhas;
}

/** @param {string} relativo */
const ler = relativo => { try { return fs.readFileSync(path.join(RAIZ, relativo), 'utf8'); } catch (_) { return null; } };

function main() {
    /** @type {{ criterio: number, texto: string, cumpre: boolean, detalhe?: string }[]} */
    const verificacoes = [];
    const fases = fasesPorFazer(ler('ROADMAP.md') ?? '');
    verificacoes.push({ criterio: 1, texto: 'as decisões aceites estão feitas (fases A a F do C7)', cumpre: fases.length === 0, ...(fases.length ? { detalhe: `por fazer: ${fases.join(', ')}` } : {}) });
    const env = { ...process.env, DRY_RUN: 'true' };
    for (const c of COMANDOS) {
        console.log(`\n== ${c.nome} ==`);
        const r = spawnSync(c.comando, c.args, { cwd: RAIZ, env, stdio: 'inherit', shell: process.platform === 'win32' });
        verificacoes.push({ criterio: c.criterio, texto: c.nome, cumpre: r.status === 0, ...(r.status === 0 ? {} : { detalhe: `saiu com ${r.status ?? r.signal}` }) });
    }
    const medicao = medicaoRegistada(ler('docs/MEDIR-ABERTURA.md') ?? '');
    verificacoes.push({ criterio: 4, texto: 'medir-abertura registado antes e depois (docs/MEDIR-ABERTURA.md)', cumpre: medicao.antes && medicao.depois });
    const problemas = problemasDasGarantias(lerGarantias(ler('docs/GARANTIAS.md') ?? ''), ler);
    verificacoes.push({ criterio: 5, texto: 'docs/GARANTIAS.md sem promessas sem teste', cumpre: problemas.length === 0, ...(problemas.length ? { detalhe: problemas[0] } : {}) });
    const percurso = ler('test/beta-f4-aluno-novo.test.js');
    verificacoes.push({ criterio: 6, texto: 'o percurso do aluno novo numa pasta vazia é um teste automático (corre no npm run check)', cumpre: percurso !== null && verificacoes.some(v => v.texto === 'npm run check' && v.cumpre) });
    console.log('');
    for (const l of linhasDoResultado(verificacoes.sort((a, b) => a.criterio - b.criterio))) console.log(l);
    process.exitCode = verificacoes.every(v => v.cumpre) ? 0 : 1;
}

if (require.main === module) main();

module.exports = { FASES, fasesPorFazer, medicaoRegistada, COMANDOS, DO_DONO, linhasDoResultado };
