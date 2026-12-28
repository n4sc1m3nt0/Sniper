'use strict';
// P5c-1 (C3.11, D270): o ficheiro `prontidao.estado.json` guarda o último resultado de cada medida que a vista da prontidão não faz sozinha
// (sessão, cadeias de recurso, alertas, proposta) e a vista lê-o. Só estados e contagens, com a data; nunca dados pessoais.
// Quem escreve estas medidas (preflight, verificar, ler-plataforma) é a P5c-2.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { caminhoDasMedidas, guardarMedida, lerMedidas, medidasParaEntradas, NOME_DO_FICHEIRO } = require('../src/prontidaoEstado');
const { avaliarProntidao } = require('../src/prontidao');
const { reunirEntradas, correr } = require('../src/prontidao-cli');

const AGORA = new Date('2026-12-06T10:00:00.000Z');
const HOST_OK = { ok: true, verificacoes: [{ nome: 'Corrente', ok: true, detalhe: 'ligado à corrente' }] };

/** @param {(dir: string) => void | Promise<void>} fn */
async function numaPasta(fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-prontidao-'));
    try { await fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('o ficheiro chama-se prontidao.estado.json e fica na raiz dada', () => {
    assert.equal(NOME_DO_FICHEIRO, 'prontidao.estado.json');
    assert.equal(caminhoDasMedidas('/algures'), path.join('/algures', 'prontidao.estado.json'));
});

test('sem ficheiro não há medidas (nada é inventado)', () => numaPasta(dir => {
    assert.deepEqual(lerMedidas(caminhoDasMedidas(dir)), {});
}));

test('guarda uma medida com a data e lê-a de volta', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    guardarMedida('sessao', { valida: true }, { caminho, agora: AGORA });
    assert.deepEqual(lerMedidas(caminho), { sessao: { valida: true, medidoEm: AGORA.toISOString() } });
}));

test('guardar uma medida não apaga as outras e a mais recente de cada uma ganha', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    guardarMedida('sessao', { valida: true }, { caminho, agora: AGORA });
    guardarMedida('proposta', { bate: false }, { caminho, agora: AGORA });
    guardarMedida('sessao', { valida: false }, { caminho, agora: new Date('2026-12-06T11:00:00.000Z') });
    const m = lerMedidas(caminho);
    assert.deepEqual(Object.keys(m).sort(), ['proposta', 'sessao']);
    assert.equal(m.sessao.valida, false);
    assert.equal(m.sessao.medidoEm, '2026-12-06T11:00:00.000Z');
    assert.equal(m.proposta.bate, false);
}));

test('só entram os campos conhecidos: credenciais e nomes nunca chegam ao disco', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    guardarMedida('sessao', { valida: true, utilizador: 'a12345', password: 'segredo', cookie: 'abc' }, { caminho, agora: AGORA });
    guardarMedida('alertas', { canais: [{ canal: 'ntfy', ok: true, topico: 'privado-xyz' }], email: 'eu@uc.pt' }, { caminho, agora: AGORA });
    const bruto = fs.readFileSync(caminho, 'utf8');
    for (const proibido of ['a12345', 'segredo', 'abc', 'privado-xyz', 'eu@uc.pt']) assert.ok(!bruto.includes(proibido), `não devia conter ${proibido}`);
    assert.deepEqual(lerMedidas(caminho).alertas.canais, [{ canal: 'ntfy', ok: true }]);
}));

test('uma medida inválida lança e não escreve nada', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    assert.throws(() => guardarMedida('sessao', { valida: 'sim' }, { caminho, agora: AGORA }), /sessao/);
    assert.throws(() => guardarMedida('cadeias', { seguro: true, combinacoes: -1, contraInscritas: 0, semAulas: 0 }, { caminho, agora: AGORA }), /cadeias/);
    assert.throws(() => guardarMedida('alertas', { canais: [{ canal: '', ok: true }] }, { caminho, agora: AGORA }), /alertas/);
    assert.throws(() => guardarMedida('relogio', { sincronizado: true }, { caminho, agora: AGORA }), /relogio/);
    assert.equal(fs.existsSync(caminho), false);
}));

test('o que está no ficheiro e não passa a validação fica de fora: «false» escrito como texto nunca vira verde', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    fs.writeFileSync(caminho, JSON.stringify({
        versao: 1,
        medidas: {
            sessao: { valida: 'false', medidoEm: AGORA.toISOString() },
            proposta: { bate: true, medidoEm: 'ontem' },
            cadeias: { seguro: true, combinacoes: 0, contraInscritas: 0, semAulas: 0, medidoEm: AGORA.toISOString() },
            desconhecida: { x: 1, medidoEm: AGORA.toISOString() },
        },
    }));
    assert.deepEqual(Object.keys(lerMedidas(caminho)), ['cadeias']);
}));

test('um ficheiro ilegível lança com o nome do ficheiro (quem lê decide: fica por ver)', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    fs.writeFileSync(caminho, '{ não é json');
    assert.throws(() => lerMedidas(caminho), /prontidao\.estado\.json/);
    fs.writeFileSync(caminho, JSON.stringify({ versao: 1, medidas: [] }));
    assert.throws(() => lerMedidas(caminho), /prontidao\.estado\.json/);
}));

test('escrever sobre um ficheiro ilegível recomeça do zero em vez de falhar', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    fs.writeFileSync(caminho, '{ não é json');
    guardarMedida('proposta', { bate: true }, { caminho, agora: AGORA });
    assert.deepEqual(Object.keys(lerMedidas(caminho)), ['proposta']);
}));

test('a escrita vai para o disco antes do rename, a pasta depois, e o ficheiro é só do dono', () => numaPasta(dir => {
    const caminho = caminhoDasMedidas(dir);
    const eventos = [];
    const originais = { open: fs.openSync, fsync: fs.fsyncSync, rename: fs.renameSync };
    const caminhos = new Map();
    fs.openSync = (p, ...resto) => { const fd = originais.open(p, ...resto); caminhos.set(fd, String(p)); return fd; };
    fs.fsyncSync = fd => { eventos.push(['fsync', caminhos.get(fd)]); return originais.fsync(fd); };
    fs.renameSync = (a, b) => { eventos.push(['rename', String(a), String(b)]); return originais.rename(a, b); };
    try { guardarMedida('sessao', { valida: true }, { caminho, agora: AGORA }); } finally {
        fs.openSync = originais.open; fs.fsyncSync = originais.fsync; fs.renameSync = originais.rename;
    }
    const iRename = eventos.findIndex(e => e[0] === 'rename');
    const iTemp = eventos.findIndex(e => e[0] === 'fsync' && /\.tmp$/.test(e[1]));
    const iPasta = eventos.findIndex(e => e[0] === 'fsync' && e[1] === dir);
    assert.ok(iRename >= 0 && iTemp >= 0 && iTemp < iRename, `o temporário vai para o disco antes do rename: ${JSON.stringify(eventos)}`);
    assert.ok(iPasta > iRename, `a pasta é sincronizada depois do rename: ${JSON.stringify(eventos)}`);
    if (process.platform !== 'win32') assert.equal(fs.statSync(caminho).mode & 0o777, 0o600);
    assert.deepEqual(fs.readdirSync(dir), [NOME_DO_FICHEIRO], 'não fica nenhum temporário');
}));

test('as medidas guardadas viram as entradas da avaliação, com as contagens como listas do mesmo tamanho', () => {
    const entradas = /** @type {any} */ (medidasParaEntradas({
        sessao: { valida: true, medidoEm: AGORA.toISOString() },
        cadeias: { seguro: false, combinacoes: 2, contraInscritas: 1, semAulas: 0, medidoEm: AGORA.toISOString() },
        alertas: { canais: [{ canal: 'ntfy', ok: true }], medidoEm: AGORA.toISOString() },
        proposta: { bate: false, medidoEm: AGORA.toISOString() },
    }, { agora: AGORA }));
    assert.deepEqual(entradas.sessao, { valida: true });
    assert.equal(entradas.cadeias.seguro, false);
    assert.equal(entradas.cadeias.combinacoes.length, 2);
    assert.equal(entradas.cadeias.contraInscritas.length, 1);
    assert.equal(entradas.cadeias.semAulas.length, 0);
    assert.deepEqual(entradas.alertas, [{ canal: 'ntfy', ok: true }]);
    assert.deepEqual(entradas.proposta, { bate: false });
    const r = avaliarProntidao({ ...entradas });
    const por = Object.fromEntries(r.itens.map(i => [i.id, i]));
    assert.equal(por.sessao.estado, 'verde');
    assert.equal(por.cadeias.estado, 'vermelho');
    assert.match(por.cadeias.detalhe, /3 combinações/);
    assert.equal(por.alertas.estado, 'verde');
    assert.equal(por.proposta.estado, 'vermelho');
});

test('sem medidas, as entradas ficam vazias (por ver)', () => {
    assert.deepEqual(medidasParaEntradas({}), {});
});

test('a vista junta as medidas guardadas às que mede na hora', async () => {
    const e = await reunirEntradas({
        env: { INFORESTUDANTE_USER: 'x', INFORESTUDANTE_PASS: 'y' },
        sincronizar: async () => ({ sincronizado: true, offsetMs: 40 }),
        inspecionar: () => HOST_OK,
        lerMedidas: () => ({ sessao: { valida: true, medidoEm: AGORA.toISOString() } }), agora: AGORA,
    });
    assert.deepEqual(Object.keys(e).sort(), ['ambiente', 'datas', 'host', 'relogio', 'sessao']); // P5c-3b: `datas` só serve o detalhe
    assert.deepEqual(e.sessao, { valida: true });
});

test('o que a vista mede na hora nunca é trocado por uma medida guardada', async () => {
    const e = await reunirEntradas({
        env: { INFORESTUDANTE_USER: '', INFORESTUDANTE_PASS: '' },
        sincronizar: async () => ({ sincronizado: true, offsetMs: 40 }),
        inspecionar: () => HOST_OK,
        lerMedidas: () => ({ ambiente: { utilizador: true, password: true }, relogio: { offsetMs: 0 } }),
    });
    assert.deepEqual(e.ambiente, { utilizador: false, password: false });
    assert.equal(e.relogio.offsetMs, 40);
});

test('um ficheiro de medidas ilegível deixa essas medidas por ver, não derruba a vista', async () => {
    const e = await reunirEntradas({
        env: {}, sincronizar: async () => ({ sincronizado: true, offsetMs: 0 }), inspecionar: () => HOST_OK,
        lerMedidas: () => { throw new Error('prontidao.estado.json ilegível'); },
    });
    assert.deepEqual(Object.keys(e).sort(), ['ambiente', 'host', 'relogio']);
});

test('com as quatro medidas guardadas e tudo verde, a vista chega a «go» (código 0)', async () => {
    const linhas = [];
    const medidas = {
        sessao: { valida: true, medidoEm: AGORA.toISOString() },
        cadeias: { seguro: true, combinacoes: 0, contraInscritas: 0, semAulas: 0, medidoEm: AGORA.toISOString() },
        alertas: { canais: [{ canal: 'ntfy', ok: true }], medidoEm: AGORA.toISOString() },
        proposta: { bate: true, medidoEm: AGORA.toISOString() },
    };
    const codigo = await correr({
        env: { INFORESTUDANTE_USER: 'x', INFORESTUDANTE_PASS: 'y' },
        sincronizar: async () => ({ sincronizado: true, offsetMs: 0 }), inspecionar: () => HOST_OK, lerMedidas: () => medidas, agora: AGORA, escrever: l => linhas.push(l),
    });
    assert.equal(codigo, 0, linhas.join('\n'));
    assert.match(linhas.join('\n'), /GO/);
});

test('por omissão a vista lê o ficheiro da raiz dada', async () => numaPasta(async dir => {
    guardarMedida('sessao', { valida: false }, { caminho: caminhoDasMedidas(dir), agora: AGORA });
    const e = await reunirEntradas({ env: {}, raiz: dir, agora: AGORA, sincronizar: async () => ({ sincronizado: true, offsetMs: 0 }), inspecionar: () => HOST_OK });
    assert.deepEqual(e.sessao, { valida: false });
}));
