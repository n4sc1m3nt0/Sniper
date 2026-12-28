'use strict';
// R562 (D491): uma cadeira que o iA não consegue propor nunca some nem leva o motivo errado. «Por publicar» só se diz quando é o site que o
// diz; uma página sem turmas e sem essa frase é uma página que o sniper não reconheceu. Páginas reais (test/fixtures/real).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { horariosPorPublicar } = require('../src/turmasDaPagina');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { fonteBrowser } = require('../src/fonteBrowser');
const { linhasDoAutopiloto } = require('../src/autopiloto');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = (/** @type {string} */ nome) => fs.readFileSync(path.join(DIR, nome), 'utf8');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const PAGINAS = FICHEIROS.map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }));
const AGORA = new Date('2026-12-28T18:55:00Z');
const PPP = '01000085';
const SEGUNDO_SEMESTRE = ['01000068', '01000096', '01000079', PPP, '01000103'];
const semAFrase = (/** @type {string} */ html) => html.replace(/ainda não se encontram disponíveis/g, 'mudaram de sítio');
const retratoCom = (/** @type {(html: string, i: number) => string} */ mudar = h => h) => montarRetrato({ listaHtml: ler('lista.html'), paginas: PAGINAS.map((p, i) => ({ ...p, html: mudar(p.html, i) })) });
const resultado = (/** @type {any} */ retrato) => { const proposta = propostaDeTurmas(retrato, { agora: AGORA, ucs: SEGUNDO_SEMESTRE }); return /** @type {any} */ ({ estado: proposta.estado, lidoEm: 'x', retrato, caminho: 'c', proposta }); };

test('562: só as páginas 09 e 10 dizem que os horários ainda não estão disponíveis', () => {
    assert.deepEqual(FICHEIROS.filter((_, i) => horariosPorPublicar(PAGINAS[i].html)).map(f => f.slice(0, 2)), ['09', '10']);
    assert.equal(horariosPorPublicar(null), false);
});

test('562: a cadeira por publicar diz-se com o motivo do site; sem a frase dele, diz-se que a página não foi reconhecida', () => {
    const motivo = (/** @type {any} */ r) => propostaDeTurmas(r, { agora: AGORA, ucs: SEGUNDO_SEMESTRE }).excluidas.find(x => x.uc === 'Princípios de Programação Procedimental')?.motivo;
    assert.equal(motivo(retratoCom()), 'sem-turmas');
    assert.equal(motivo(retratoCom(semAFrase)), 'pagina-desconhecida');
});

test('562: cada cadeira pedida ou tem turma ou tem uma linha FORA com o porquê; as que não se pediram não fazem barulho', () => {
    const linhas = linhasDoAutopiloto(resultado(retratoCom()));
    assert.deepEqual(linhas.filter(l => l.startsWith('FORA ')), [
        'FORA PPP | Princípios de Programação Procedimental | o site ainda não publicou as turmas',
        'FORA TFM | Tópicos de Física Moderna | o site ainda não publicou as turmas'
    ]);
    const deFora = linhas.find(l => / de fora: /.test(l)) ?? '';
    assert.match(deFora, /^2 UCs de fora: Princípios/);
    assert.doesNotMatch(deFora, /já fecharam/);
    assert.match(linhasDoAutopiloto(resultado(retratoCom(semAFrase))).join('\n'), /FORA PPP \| .* \| a página mudou e o sniper não reconheceu as turmas/);
});

test('562: a leitura volta a olhar para uma página que não reconhece, e se continuar assim guarda uma cópia dela', async () => {
    const boa = PAGINAS[5].html;
    const correr = async (/** @type {string[]} */ respostas) => {
        let lidas = 0;
        /** @type {string[]} */
        const guardadas = [];
        const page = /** @type {any} */ ({ content: async () => respostas[Math.min(lidas++, respostas.length - 1)] });
        const fonte = fonteBrowser(page, /** @type {any} */ ({ esperar: async () => {}, garantirLista: async () => {}, entrar: async () => true, classificar: async () => 'desconhecido', obterFeed: async () => [], guardarPagina: (/** @type {string} */ codigo) => { guardadas.push(codigo); } }));
        const { html } = await fonte.pagina({ codigo: PPP, nome: 'x', posicao: 1 });
        return { html, lidas, guardadas };
    };
    const estranha = semAFrase(PAGINAS[8].html);
    assert.deepEqual(await correr([estranha, boa]), { html: boa, lidas: 2, guardadas: [] });
    assert.deepEqual(await correr([estranha]), { html: estranha, lidas: 2, guardadas: [PPP] });
    assert.deepEqual(await correr([PAGINAS[8].html]), { html: PAGINAS[8].html, lidas: 1, guardadas: [] }, 'por publicar: não há nada para esperar');
    assert.deepEqual(await correr([boa]), { html: boa, lidas: 1, guardadas: [] });
});

test('562: a cópia da página fica em debug/, fechada aos outros; não poder guardar não pára a leitura', async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r562-'));
    const antes = process.cwd();
    const estranha = semAFrase(PAGINAS[8].html);
    const fonte = fonteBrowser(/** @type {any} */ ({ content: async () => estranha }), /** @type {any} */ ({ esperar: async () => {}, garantirLista: async () => {}, entrar: async () => true, classificar: async () => 'desconhecido', obterFeed: async () => [] }));
    const uc = { codigo: PPP, nome: 'x', posicao: 1 };
    process.chdir(pasta);
    try {
        await fonte.pagina(uc);
        const copia = path.join('debug', `pagina-${PPP}.html`);
        assert.equal(fs.readFileSync(copia, 'utf8'), estranha);
        assert.equal(fs.statSync(copia).mode & 0o777, 0o600);
        fs.rmSync('debug', { recursive: true });
        fs.writeFileSync('debug', 'um ficheiro no lugar da pasta');
        assert.equal((await fonte.pagina(uc)).html, estranha);
    } finally {
        process.chdir(antes);
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
