'use strict';
// B2 (audit R85, D79): com um perfil ativo, o estado segue o perfil, para dois semestres (ou dois cursos)
// não partilharem o `estado.json`. ESTADO_PATH continua a mandar. Fica em `configs/`, que a policy e o
// .gitignore já protegem. O bloqueio NÃO segue o perfil: a conta do InforEstudante é a mesma, e a regra 5
// (uma sessão, uma aba) pede que dois perfis não corram ao mesmo tempo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { caminhoEstadoPadrao, carregarEstado, guardarResultado } = require('../src/estado');
const { adquirirLock, recusarSeAgendadorAtivo } = require('../src/lock');

test('estado: sem perfil é estado.json na pasta atual; com perfil é configs/<perfil>.estado.json', () => {
    assert.equal(caminhoEstadoPadrao({}), path.resolve('estado.json'));
    assert.equal(caminhoEstadoPadrao({ INFORESTUDANTE_PERFIL: '' }), path.resolve('estado.json'));
    assert.equal(caminhoEstadoPadrao({ INFORESTUDANTE_PERFIL: '2s-lei' }), path.resolve('configs', '2s-lei.estado.json'));
});

test('estado: ESTADO_PATH ganha ao perfil', () => {
    assert.equal(caminhoEstadoPadrao({ INFORESTUDANTE_PERFIL: '2s', ESTADO_PATH: '/tmp/x/estado.json' }), path.resolve('/tmp/x/estado.json'));
});

test('um perfil inválido também é recusado no estado', () => {
    assert.throws(() => caminhoEstadoPadrao({ INFORESTUDANTE_PERFIL: '../x' }), /INFORESTUDANTE_PERFIL/);
});

/** Corre `corpo` numa pasta temporária, com o ambiente de perfil limpo e restaurado no fim. */
function naPastaTemporaria(corpo) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'perfil-estado-'));
    const antes = process.cwd();
    const guardado = { p: process.env.INFORESTUDANTE_PERFIL, e: process.env.ESTADO_PATH, l: process.env.AGENDADOR_LOCK_PATH };
    try {
        fs.mkdirSync(path.join(pasta, 'configs'));
        process.chdir(pasta);
        delete process.env.INFORESTUDANTE_PERFIL; delete process.env.ESTADO_PATH; delete process.env.AGENDADOR_LOCK_PATH;
        corpo(pasta);
    } finally {
        process.chdir(antes);
        /** @type {Array<[string, string | undefined]>} */
        const repor = [['INFORESTUDANTE_PERFIL', guardado.p], ['ESTADO_PATH', guardado.e], ['AGENDADOR_LOCK_PATH', guardado.l]];
        for (const [chave, valor] of repor) {
            if (valor === undefined) delete process.env[chave]; else process.env[chave] = valor;
        }
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

test('o estado de um perfil não aparece noutro perfil nem sem perfil', () => {
    naPastaTemporaria(pasta => {
        process.env.INFORESTUDANTE_PERFIL = '1s';
        guardarResultado(carregarEstado(), { uc: 'Projeto', turma: 'TP1', sucesso: true }, undefined);
        assert.ok(fs.existsSync(path.join(pasta, 'configs', '1s.estado.json')));
        assert.ok(!fs.existsSync(path.join(pasta, 'estado.json')));
        assert.deepEqual(Object.keys(carregarEstado().ucs), ['Projeto']);

        process.env.INFORESTUDANTE_PERFIL = '2s';
        assert.deepEqual(carregarEstado().ucs, {}, 'o 2.º semestre não herda a UC do 1.º');

        delete process.env.INFORESTUDANTE_PERFIL;
        assert.deepEqual(carregarEstado().ucs, {}, 'sem perfil também não herda');
    });
});

test('o bloqueio é comum a todos os perfis: dois perfis não correm ao mesmo tempo na mesma conta', () => {
    naPastaTemporaria(pasta => {
        process.env.INFORESTUDANTE_PERFIL = '1s';
        const libertar = adquirirLock();
        try {
            assert.ok(fs.existsSync(path.join(pasta, 'agendador.lock')));
            assert.deepEqual(fs.readdirSync(path.join(pasta, 'configs')), []);
            process.env.INFORESTUDANTE_PERFIL = '2s';
            assert.throws(() => adquirirLock(), /Já existe um agendador/);
            assert.throws(() => recusarSeAgendadorAtivo('teste'), /agendador/i);
            delete process.env.INFORESTUDANTE_PERFIL;
            assert.throws(() => adquirirLock(), /Já existe um agendador/);
        } finally {
            libertar();
        }
    });
});
