'use strict';
// C5.4h4 (AN-M3): limiar mínimo de cobertura por ficheiro. Corre os testes da raiz com a cobertura do Node (relatório lcov, que dá linhas e
// ramos por ficheiro) e compara cada ficheiro de `cobertura.limiares.json` com o que mediu. Só gera falha, nunca baixa um limiar: `--escrever`
// só os sobe. O `npm run check` corre isto no lugar do primeiro passo, por isso é uma só corrida da suite.
// C5.4h4b: `--cli` faz o mesmo para a `cli/` (testes corridos na pasta dela, ficheiros `cli/src/*` do mesmo `cobertura.limiares.json`); sem `--cli`
// só contam os limiares da raiz e com `--cli` só os da `cli/`, e o CI corre cada um uma só vez.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

/** @typedef {{ linhas: number, ramos: number, ramosCobertos?: number }} Limiar D395: `ramosCobertos` é o mínimo de ramos cobertos (não oscila); `ramos` fica em % (informativo quando o outro existe) */

const RAIZ = path.join(__dirname, '..');
const LIMIARES = path.join(RAIZ, 'cobertura.limiares.json');
const GLOB = 'test/**/*.test.js'; // a mesma da raiz: os testes da `cli/` não entram (D86)
const PASTA_CLI = path.join(RAIZ, 'cli');
const GLOB_CLI = 'test/**/*.test.js'; // relativa à `cli/`
const ARGS_CLI = ['--test-timeout=60000', '--import', './test/ajudas/cwd-isolado.js']; // as do `npm --prefix cli test` (um teste prova que não se separam)

/**
 * @param {string} texto lcov
 * @param {boolean} [daCli] o lcov é de uma corrida na `cli/`: só ficam os `src/` dela, com o prefixo `cli/` (o núcleo que os testes carregam não conta)
 * @returns {Record<string, { linhas: [number, number], ramos: [number, number] }>} por ficheiro: [cobertas, totais]
 */
function lerLcov(texto, daCli = false) {
    /** @type {Record<string, { linhas: [number, number], ramos: [number, number] }>} */
    const medido = {};
    /** @type {any} */
    let atual = null;
    for (const linha of texto.split(/\r?\n/)) {
        const [chave, ...resto] = linha.split(':');
        const valor = resto.join(':');
        if (chave === 'SF') atual = !daCli ? (medido[valor] = { linhas: [0, 0], ramos: [0, 0] }) : valor.startsWith('src/') ? (medido[`cli/${valor}`] = { linhas: [0, 0], ramos: [0, 0] }) : null;
        else if (!atual) continue;
        else if (chave === 'LF') atual.linhas[1] = Number(valor);
        else if (chave === 'LH') atual.linhas[0] = Number(valor);
        else if (chave === 'BRF') atual.ramos[1] = Number(valor);
        else if (chave === 'BRH') atual.ramos[0] = Number(valor);
        else if (linha === 'end_of_record') atual = null;
    }
    return medido;
}

/** Nada por cobrir (total 0) conta como 100 %. @param {[number, number]} par */
const percentagem = ([cobertas, total]) => (total === 0 ? 100 : (100 * cobertas) / total);

/** D393: o total de ramos que o Node mede oscila de corrida para corrida; os ramos toleram um ramo (ou 1 ponto, o que for maior). As linhas não toleram nada. */
function tolerancia(/** @type {{ ramos: [number, number] }} */ m, /** @type {'linhas' | 'ramos'} */ tipo) {
    return tipo === 'ramos' ? Math.max(1, m.ramos[1] ? 100 / m.ramos[1] : 0) : 0;
}

/** @param {ReturnType<typeof lerLcov>} medido @param {Record<string, Limiar>} limiares @returns {string[]} */
function avaliar(medido, limiares) {
    /** @type {string[]} */
    const falhas = [];
    for (const [ficheiro, minimo] of Object.entries(limiares)) {
        const m = medido[ficheiro];
        if (!m) { falhas.push(`${ficheiro}: sem cobertura medida (apagado, renomeado ou já nenhum teste o carrega)`); continue; }
        // D395: o total de ramos que o V8 reporta oscila (158 ou 160) em ramos sem acertos, mas os cobertos não: com `ramosCobertos` é isso que conta
        // a folga é a da D393 (1 ramo ou 1 %), mas nos cobertos: há ramos que dependem da temporização e só aparecem em parte das corridas da suite inteira
        if (typeof minimo.ramosCobertos === 'number') {
            const folga = Math.max(1, Math.floor(minimo.ramosCobertos / 100));
            // R588 (D523): o V8 também conta menos ramos numa corrida do que noutra; com todos cobertos não há teste que falte. As linhas continuam exatas
            const todos = m.ramos[1] > 0 && m.ramos[0] === m.ramos[1];
            if (!todos && m.ramos[0] + folga < minimo.ramosCobertos) falhas.push(`${ficheiro}: ramos cobertos ${m.ramos[0]} < ${minimo.ramosCobertos} (tolerância ${folga})`);
        }
        for (const tipo of /** @type {Array<'linhas' | 'ramos'>} */ (typeof minimo.ramosCobertos === 'number' ? ['linhas'] : ['linhas', 'ramos'])) {
            const p = percentagem(m[tipo]);
            if (p + tolerancia(m, tipo) + 1e-9 < minimo[tipo]) falhas.push(`${ficheiro}: ${tipo} ${p.toFixed(1)} % < ${minimo[tipo].toFixed(1)} %`);
        }
    }
    return falhas;
}

/** Os limiares novos: o maior entre o que havia e o que se mediu (a uma casa decimal, para baixo); acrescenta os ficheiros de `src/`. */
function subir(/** @type {ReturnType<typeof lerLcov>} */ medido, /** @type {Record<string, Limiar>} */ limiares) {
    const baixo = (/** @type {number} */ p) => Math.floor(p * 10 + 1e-9) / 10;
    /** @type {Record<string, Limiar>} */
    const novo = { ...limiares };
    for (const [ficheiro, m] of Object.entries(medido)) {
        if (!/^(?:cli\/)?src\//.test(ficheiro)) continue;
        const antes = limiares[ficheiro] || { linhas: 0, ramos: 0 };
        novo[ficheiro] = { linhas: Math.max(antes.linhas, baixo(percentagem(m.linhas))), ramos: Math.max(antes.ramos, baixo(percentagem(m.ramos))), ramosCobertos: Math.max(antes.ramosCobertos || 0, m.ramos[0]) };
    }
    return Object.fromEntries(Object.entries(novo).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** @param {string[]} argv @param {(mensagem: string) => void} [dizer] @param {typeof spawnSync} [correr] quem corre os testes (injetável, para os provar sem correr a suite) @returns {number} o código de saída */
function main(argv, dizer = console.log, correr = spawnSync) {
    const valorDe = (/** @type {string} */ opcao) => (argv.includes(opcao) ? argv[argv.indexOf(opcao) + 1] : undefined);
    const ficheiroLimiares = valorDe('--limiares') || LIMIARES;
    const daCli = argv.includes('--cli');
    /** @type {Record<string, Limiar>} */
    let limiares;
    /** @type {Record<string, Limiar>} */
    let outros = {}; // os da outra corrida: `--escrever` não lhes toca
    try {
        const j = JSON.parse(fs.readFileSync(ficheiroLimiares, 'utf8'));
        if (j.versao !== 1 || !j.ficheiros || typeof j.ficheiros !== 'object') throw new Error('falta `versao: 1` ou `ficheiros`');
        limiares = Object.fromEntries(Object.entries(j.ficheiros).filter(([nome]) => nome.startsWith('cli/') === daCli)); // cada corrida só responde pelos seus
        outros = Object.fromEntries(Object.entries(j.ficheiros).filter(([nome]) => nome.startsWith('cli/') !== daCli));
    } catch (err) {
        dizer(`Ficheiro de limiares inválido (${path.basename(ficheiroLimiares)}): ${/** @type {Error} */ (err).message}`);
        return 1;
    }

    let ficheiroLcov = valorDe('--lcov');
    if (!ficheiroLcov) {
        const pastaTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-cobertura-'));
        ficheiroLcov = path.join(pastaTmp, 'cobertura.lcov');
        const r = correr(process.execPath, ['--test', ...(daCli ? ARGS_CLI : []), '--experimental-test-coverage', '--test-reporter=spec', '--test-reporter-destination=stdout',
            '--test-reporter=lcov', `--test-reporter-destination=${ficheiroLcov}`, daCli ? GLOB_CLI : GLOB], { cwd: daCli ? PASTA_CLI : RAIZ, stdio: 'inherit' });
        if (r.error) { dizer(`Não foi possível correr os testes: ${r.error.message}`); return 1; }
        if (r.status !== 0) return r.status || 1; // testes vermelhos: não se avalia a cobertura
    }
    let medido;
    try { medido = lerLcov(fs.readFileSync(ficheiroLcov, 'utf8'), daCli); } catch (err) { dizer(`Não foi possível ler o relatório de cobertura: ${/** @type {Error} */ (err).message}`); return 1; }

    if (argv.includes('--escrever')) {
        // R545: os testes da raiz também carregam ficheiros da `cli/`; o que essa corrida mediu deles não vale, e regravava-lhes os limiares
        const novo = subir(Object.fromEntries(Object.entries(medido).filter(([nome]) => nome.startsWith('cli/') === daCli)), limiares);
        const todos = Object.fromEntries(Object.entries({ ...outros, ...novo }).sort(([a], [b]) => (a < b ? -1 : 1)));
        fs.writeFileSync(ficheiroLimiares, `${JSON.stringify({ versao: 1, ficheiros: todos }, null, 2)}\n`);
        dizer(`Limiares regravados (só sobem): ${Object.keys(novo).length} ficheiro(s).`);
        return 0;
    }
    const falhas = avaliar(medido, limiares);
    if (falhas.length) {
        dizer(`Cobertura abaixo do limiar em ${falhas.length} caso(s):`);
        for (const f of falhas) dizer(`  ${f}`);
        dizer('Escreve testes para o que perdeu cobertura. Os limiares só sobem (`node scripts/cobertura.js --escrever`); baixar um é mudar uma regra e pede o `ok` do dono.');
        return 1;
    }
    dizer(`Cobertura por ficheiro: ${Object.keys(limiares).length} ficheiro(s) cumprem o limiar.`);
    return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { lerLcov, percentagem, avaliar, subir, main, GLOB, GLOB_CLI, ARGS_CLI };
