import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas } from './ajudas/abrir-turmas.js';

// R224 (U8, D237): o Enter do arranque, no primeiro arranque (com boas-vindas), leva ao primeiro passo por fazer: credenciais (fica, com uma nota),
// turmas, ensaio e, no fim, o estado. O Esc das turmas e do ensaio volta ao arranque ou ao estado. Só `--arranque` (sem boas-vindas) fica como estava.
// Nenhum teste lança nada a sério: lançador, leitor e escritor são falsos (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { trilhoDoEcra } = await import('../src/trilho.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const SEM_PALAVRA = { existe: true, utilizador: true, palavraPasse: false };
const SEM_PROPOSTA = { erro: 'Ainda não há config.proposto.json.', grupos: [], jaPreenchidas: 0 };
const POR_ESCOLHER = { erro: null, grupos: [{ uc: 'Física', tipo: 'T', oferta: ['T1', 'T2'] }], jaPreenchidas: 0 };
const FEITA = { erro: null, grupos: [], jaPreenchidas: 1 };

function montar({ credenciais = COMPLETAS, proposta = FEITA, boasVindas = { turmasPorEscolher: 0 }, ...extra } = {}) {
    const a = render(h(App, {
        arranque: credenciais, boasVindas, semMovimento: true,
        escreverCredenciais: () => ({}), relerCredenciais: () => credenciais,
        lerTurmas: () => proposta, lancarEnsaio: () => ({ cancelar() {}, pid: 1 }), lancarConfigurar: () => ({ cancelar() {}, pid: 1 }), ...extra
    }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, premir };
}
const noArranque = async m => { for (let i = 0; i < 4; i++) await m.premir(ENTER); // R326 (U14a): quatro páginas
    assert.match(m.quadro(), /Credenciais/, 'das boas-vindas ao arranque'); };

test('trilhoDoEcra: turmas, ensaio e configurar abertos a partir do arranque dizem de onde vêm', () => {
    assert.deepEqual(trilhoDoEcra({ ecra: 'turmas', anterior: 'arranque' }), ['Arranque', 'Turmas']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'ensaio', anterior: 'arranque' }), ['Arranque', 'Ensaio']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'configurar', anterior: 'arranque' }), ['Arranque', 'Turmas', 'Configurar']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'turmas', anterior: null }), ['Estado', 'Turmas']);
});

test('sem as credenciais completas o Enter do arranque vai ao Estado em demonstração, sem nota a bloquear (R327, U14b-1, D307)', async () => {
    const m = montar({ credenciais: SEM_PALAVRA });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.quadro(), /Alvos/);
        assert.match(m.quadro(), /DEMONSTRAÇÃO/);
        assert.doesNotMatch(m.quadro(), /primeiro as credenciais/i);
    } finally { m.a.unmount(); }
});

for (const [nome, proposta] of [['sem proposta', SEM_PROPOSTA], ['com grupos por escolher', POR_ESCOLHER]]) {
    test(`credenciais feitas, turmas ${nome}: o Enter do arranque abre as turmas e o Esc volta ao arranque`, async () => {
        const m = montar({ proposta });
        try {
            await noArranque(m);
            await m.premir(ENTER);
            assert.match(m.quadro(), /Arranque › Turmas/);
            await m.premir(ESC);
            assert.match(m.quadro(), /Credenciais/, 'o Esc volta ao arranque, não ao estado');
            assert.doesNotMatch(m.quadro(), /Alvos/);
        } finally { m.a.unmount(); }
    });
}

test('conta e turmas feitas: o Enter do arranque abre o ensaio e o Esc dele termina no estado', async () => {
    const m = montar({ proposta: FEITA });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.quadro(), /Ensaio · site real/);
        assert.match(m.quadro(), /Arranque › Ensaio/);
        await m.premir(ESC);
        assert.match(m.quadro(), /Alvos/, 'o onboarding acabou: estado');
    } finally { m.a.unmount(); }
});

test('o arranque do primeiro arranque mostra a barra de passos; só com --arranque (sem boas-vindas) não, e o Enter vai ao estado como antes', async () => {
    const com = montar({ proposta: POR_ESCOLHER, boasVindas: { turmasPorEscolher: 1 } });
    try { await noArranque(com); assert.match(com.quadro(), /Passo 2 de 4/); } finally { com.a.unmount(); }
    const so = montar({ boasVindas: null, proposta: POR_ESCOLHER });
    try {
        assert.match(so.quadro(), /Credenciais/);
        assert.doesNotMatch(so.quadro(), /PASSO \d DE/);
        await so.premir(ENTER);
        assert.match(so.quadro(), /Alvos/);
    } finally { so.a.unmount(); }
});

test('depois do onboarding, o `t` do estado abre as turmas com o trilho do estado (nada fica do arranque)', async () => {
    const m = montar({ proposta: POR_ESCOLHER, boasVindas: { turmasPorEscolher: 1 } });
    try {
        await noArranque(m);
        await m.premir(ENTER); // turmas, a partir do arranque
        await m.premir(ESC); // arranque
        await m.premir(ESC); // boas-vindas
        await m.premir('s'); // salta: estado
        assert.match(m.quadro(), /Alvos/);
        await abrirTurmas(m.premir);
        assert.match(m.quadro(), /Estado › Turmas/);
        await m.premir(ESC); await m.premir(ESC); // R325: das Configurações ao Estado
        assert.match(m.quadro(), /Alvos/, 'o Esc volta ao estado, não ao arranque');
    } finally { m.a.unmount(); }
});

test('571: com a conta e as turmas prontas e sem ensaio nem iA, o Enter do arranque abre o ecrã principal', async () => {
    const m = montar({ lancarEnsaio: undefined });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.quadro(), /Alvos/);
        assert.doesNotMatch(m.quadro(), /Credenciais/);
    } finally { m.a.unmount(); }
});
