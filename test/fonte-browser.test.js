'use strict';
// I2c-2 (C3.10): a fonte de leitura com o browser. Aqui não há Chromium: testa-se a lógica com os ajudantes injetados (como o `lerContaReal`),
// e a ligação aos ajudantes reais (`nucleo.js`, `horarios.js`) só se vê a correr no Mac do dono (gate G-15: `npm run ler-plataforma`).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fonteBrowser } = require('../src/fonteBrowser');
const { lerPlataforma } = require('../src/lerPlataforma');
const { montarRetrato } = require('../src/retrato');

const RAIZ = path.join(__dirname, '..');
const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const LISTA = ler('lista.html');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const PAGINAS = FICHEIROS.map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }));
const livre = () => ({ ativo: false });
const UC = { codigo: '01000010', nome: 'Análise Matemática I', posicao: 1 };

/**
 * Uma «página» de brincadeira: só tem `content()`, que devolve a lista ou a página da UC em que se «entrou» (`definir`). O registo dos acessos
 * fica fora do proxy, para a própria sonda não contar como acesso.
 */
function paginaFalsa() {
    /** @type {Set<string>} */
    const acessos = new Set();
    const estado = { atual: 0 };
    const page = /** @type {any} */ (new Proxy({}, {
        get(_alvo, nome) {
            acessos.add(String(nome));
            if (nome === 'content') return async () => (estado.atual === 0 ? LISTA : PAGINAS[estado.atual - 1].html);
            return undefined;
        }
    }));
    return { page, acessos, definir: (/** @type {number} */ n) => { estado.atual = n; }, atual: () => estado.atual };
}

/** Ajudantes injetados que registam a ordem das chamadas. `estados[n]` é o estado devolvido à n-ésima UC. */
function ajudantes(/** @type {ReturnType<typeof paginaFalsa>} */ falsa, { estados = /** @type {Record<number, string>} */ ({}), entrada = true } = {}) {
    /** @type {string[]} */
    const ordem = [];
    let n = 0;
    return {
        ordem,
        opcoes: /** @type {any} */ ({
            esperar: async (/** @type {number} */ ms) => { ordem.push(`esperar:${ms}`); },
            log: () => {},
            garantirLista: async () => { ordem.push('garantirLista'); },
            entrar: async (/** @type {any} */ _page, /** @type {{ nome: string }} */ uc) => { n++; ordem.push(`entrar:${uc.nome}`); falsa.definir(n); return entrada; },
            classificar: async () => { ordem.push('classificar'); return estados[n] ?? 'inscricoes_abertas'; },
            obterFeed: async () => { ordem.push('feed'); return PAGINAS[falsa.atual() - 1].feed; }
        })
    };
}

test('a lista é o HTML da página em que a sessão já está', async () => {
    const falsa = paginaFalsa();
    assert.equal(await fonteBrowser(falsa.page, ajudantes(falsa).opcoes).lista(), LISTA);
});

test('por cada UC: volta à lista, entra pelo nome, vê o estado da página, lê o HTML e o feed, e só depois espera', async () => {
    const falsa = paginaFalsa();
    const { ordem, opcoes } = ajudantes(falsa);
    const lida = await fonteBrowser(falsa.page, opcoes).pagina(UC);
    assert.deepEqual(ordem, ['garantirLista', 'entrar:Análise Matemática I', 'classificar', 'feed', 'esperar:2000']);
    assert.deepEqual(lida, PAGINAS[0]);
});

test('a pausa entre UCs é a que se pede (por omissão 2 s, como o configurar)', async () => {
    const falsa = paginaFalsa();
    const { ordem, opcoes } = ajudantes(falsa);
    await fonteBrowser(falsa.page, { ...opcoes, pausaMs: 750 }).pagina(UC);
    assert.equal(ordem.at(-1), 'esperar:750');
});

test('se a página da UC não abre, falha com o seu motivo e não lê o feed', async () => {
    const falsa = paginaFalsa();
    const { ordem, opcoes } = ajudantes(falsa, { entrada: false });
    await assert.rejects(fonteBrowser(falsa.page, opcoes).pagina(UC), { motivo: 'pagina-nao-abriu' });
    assert.ok(!ordem.includes('feed'));
});

test('sessão expirada, múltiplos separadores e serviço indisponível falham com esse motivo e não pedem o feed', async () => {
    for (const estado of ['sessao_expirada', 'multiplos_separadores', 'servico_indisponivel']) {
        const falsa = paginaFalsa();
        const { ordem, opcoes } = ajudantes(falsa, { estados: { 1: estado } });
        const page = estado === 'servico_indisponivel' ? /** @type {any} */ ({ content: async () => '<p>Serviço indisponível</p>' }) : falsa.page; // R564: com turmas na página, é só um aviso
        await assert.rejects(fonteBrowser(page, opcoes).pagina(UC), { motivo: estado });
        assert.ok(!ordem.includes('feed'), estado);
    }
});

test('só lê: com os ajudantes injetados, a fonte só toca em page.content()', async () => {
    const falsa = paginaFalsa();
    const fonte = fonteBrowser(falsa.page, ajudantes(falsa).opcoes);
    await fonte.lista();
    await fonte.pagina(UC);
    assert.deepEqual([...falsa.acessos], ['content']);
});

test('ligada ao lerPlataforma: lê as 10 UCs e o retrato é o das fixtures', async () => {
    const falsa = paginaFalsa();
    const { ordem, opcoes } = ajudantes(falsa);
    const r = await lerPlataforma({ fonte: fonteBrowser(falsa.page, opcoes), agendadorAtivo: livre });
    assert.equal(r.estado, 'completo');
    assert.deepEqual(r.retrato, montarRetrato({ listaHtml: LISTA, paginas: PAGINAS }));
    assert.equal(ordem.filter(o => o.startsWith('esperar')).length, 10);
});

test('ligada ao lerPlataforma: à sessão expirada na 3.ª UC para, e não abre as seguintes', async () => {
    const falsa = paginaFalsa();
    const { ordem, opcoes } = ajudantes(falsa, { estados: { 3: 'sessao_expirada' } });
    const r = await lerPlataforma({ fonte: fonteBrowser(falsa.page, opcoes), agendadorAtivo: livre });
    assert.deepEqual({ estado: r.estado, motivo: r.motivo }, { estado: 'parcial', motivo: 'sessao_expirada' });
    assert.equal(ordem.filter(o => o.startsWith('entrar')).length, 3);
});

test('sem ajudantes injetados, construir a fonte não toca na página (a ligação real vê-se no Mac, G-15)', () => {
    const falsa = paginaFalsa();
    const fonte = fonteBrowser(falsa.page);
    assert.equal(typeof fonte.lista, 'function');
    assert.equal(typeof fonte.pagina, 'function');
    assert.equal(falsa.acessos.size, 0);
});

test('a CLI recusa com o agendador ativo, não grava nem inscreve, e não arranca só por ser carregada', () => {
    const codigo = fs.readFileSync(path.join(RAIZ, 'src', 'ler-plataforma-cli.js'), 'utf8');
    assert.match(codigo, /recusarSeAgendadorAtivo\('ler-plataforma'\)/);
    assert.ok(!/require\(['"]\.\/(inscrever|gravar)/.test(codigo));
    assert.ok(!/writeFile|appendFile|mkdirSync/.test(codigo), 'só imprime: a pasta retratos/ depende da D210');
    assert.match(codigo, /require\.main === module/);
    assert.equal(typeof require('../src/ler-plataforma-cli').main, 'function');
});

test('o script do package.json existe', () => {
    assert.equal(JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).scripts['ler-plataforma'], 'node src/ler-plataforma-cli.js');
});
