'use strict';
// Beta D6 (decisão 17 da R440): mais formatos de código de turma, só o que o universo sintético (D5) mostrar. O formato novo é o «T/TP»
// (teórico-prática), visto na fixture real 08-estatistica (T/TP1 a T/TP4, caixa com alt="T/TP"). Até aqui uma UC com T/TP e outro tipo ficava
// de fora do iA («tipo-sem-perfil»), os perfis recusavam o tipo «T/TP», e a lista de inscrições lia «T/TP1» como «TP1»: numa UC só de T/TP,
// com a turma já gravada, o bot desistia por ver «TP1» fora das opções. Estes testes passam pelo universo, pelo leitor da página real (fixture
// 08) e pela reconciliação com a lista.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-d6-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const { gerarUniverso, fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { validarConfig } = require('../src/config');
const { propostaDeConfig } = require('../src/configurar');
const { codigoDoPerfilNaLista } = require('../src/turmaNaLista');
const { lerTurmasDaPagina } = require('../src/turmasDaPagina');

const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);
const FIXTURE_08 = path.join(__dirname, 'fixtures', 'real', '08-estatistica.html');

test('D6: o universo mostra o formato T/TP, com outro tipo na mesma UC, e nunca ao lado de T ou TP (como no site real)', () => {
    const ucs = SEEDS.flatMap(gerarUniverso);
    const tipos = (/** @type {typeof ucs[number]} */ uc) => uc.tabelas.map(t => t.tipo);
    assert.ok(ucs.some(uc => tipos(uc).includes('T/TP') && tipos(uc).length > 1), 'nenhuma UC com T/TP e outro tipo');
    assert.ok(ucs.some(uc => tipos(uc).includes('T/TP') && tipos(uc).length === 1), 'nenhuma UC só de T/TP');
    assert.ok(ucs.every(uc => !(tipos(uc).includes('T/TP') && (tipos(uc).includes('T') || tipos(uc).includes('TP')))));
    for (const uc of ucs.filter(u => tipos(u).includes('T/TP'))) {
        assert.ok(uc.tabelas.find(t => t.tipo === 'T/TP')?.turmas.every(t => /^T\/TP\d+$/.test(t.codigo)), uc.nome);
    }
});

test('D6 (propriedade): uma UC com T/TP e outro tipo entra na proposta, com perfis por tipo, e a configuração escrita valida', () => {
    let comTTP = 0;
    for (const seed of SEEDS) {
        const ucs = gerarUniverso(seed);
        const p = propostaDeTurmas(/** @type {any} */ (montarRetrato(fonteDoUniverso(ucs))));
        assert.ok(!p.excluidas.some((/** @type {any} */ e) => e.motivo === 'tipo-sem-perfil'), `seed ${seed}: ${JSON.stringify(p.excluidas)}`);
        if (p.estado !== 'ok') continue;
        const config = { diaExecucao: '2027-02-15', notificacao: { ativa: false }, unidadesCurriculares: p.config?.unidadesCurriculares };
        assert.doesNotThrow(() => validarConfig(config), `seed ${seed}`);
        for (const uc of ucs.filter(u => u.tabelas.length > 1 && u.tabelas.some(t => t.tipo === 'T/TP'))) {
            comTTP++;
            const escrita = /** @type {any} */ (p.config?.unidadesCurriculares.find(u => u.nome === uc.nome));
            assert.deepEqual(Object.keys(escrita.perfis).sort(), uc.tabelas.map(t => t.tipo).sort(), `seed ${seed}`);
            assert.ok(escrita.perfis['T/TP'].every((/** @type {string} */ c) => /^T\/TP\d+$/.test(c)), `seed ${seed}`);
        }
    }
    assert.ok(comTTP > 0, 'nenhuma proposta com T/TP e outro tipo: a propriedade não foi exercida');
});

test('D6: os perfis aceitam o tipo T/TP com as turmas dele, e continuam a recusar o que não é do tipo', () => {
    const base = { diaExecucao: '2027-02-15', notificacao: { ativa: false } };
    assert.doesNotThrow(() => validarConfig({ ...base, unidadesCurriculares: [{ nome: 'Alfa', perfis: { 'T/TP': ['T/TP2', 'T/TP1'], PL: ['PL1'] } }] }));
    for (const perfis of [{ 'T/TP': ['TP1'] }, { TP: ['T/TP1'] }, { 'T/tp': ['T/tp1'] }, { 'T/': ['T/1'] }, { '/TP': ['/TP1'] }, { 'T.TP': ['TXTP1'] }]) {
        assert.throws(() => validarConfig({ ...base, unidadesCurriculares: [{ nome: 'Alfa', perfis }] }), JSON.stringify(perfis));
    }
});

test('D6: a lista de inscrições lê «T/TP1» inteiro, e nunca como «TP1»', () => {
    assert.equal(codigoDoPerfilNaLista('PL2 e T/TP3', 'T/TP'), 'T/TP3');
    assert.equal(codigoDoPerfilNaLista('PL2 e T/TP3', 'PL'), 'PL2');
    assert.equal(codigoDoPerfilNaLista('PL2 e T/TP3', 'TP'), undefined);
    assert.equal(codigoDoPerfilNaLista('PL2 e T/TP3', 'T'), undefined);
});

test('D6 (fixture real 08): os códigos que o leitor tira da página de Estatística dão perfis válidos, sem aviso, e a lista lê-os inteiros', () => {
    const lida = lerTurmasDaPagina(fs.readFileSync(FIXTURE_08, 'utf8'));
    assert.deepEqual(lida.avisos, []);
    const codigos = lida.turmas.map(x => x.codigo);
    assert.deepEqual(codigos, ['T/TP1', 'T/TP2', 'T/TP3', 'T/TP4']);
    const lista = [{ codigo: '1', nome: 'Estatística', regime: '', turmasGravadas: '', inicio: '', fim: '' }];
    const { config, avisos } = propostaDeConfig(lista, [{ codigo: '1', nome: 'Estatística', estado: 'inscricoes_abertas', turmas: [...codigos, 'PL1'] }]);
    assert.deepEqual(avisos, []);
    assert.deepEqual(Object.keys(/** @type {any} */ (config.unidadesCurriculares[0]).perfis), ['T/TP', 'PL']);
    const escolhida = { nome: 'Estatística', perfis: { 'T/TP': [codigos[2], codigos[0]], PL: ['PL1'] } };
    assert.doesNotThrow(() => validarConfig({ diaExecucao: '2027-02-15', notificacao: { ativa: false }, unidadesCurriculares: [escolhida] }));
    assert.equal(codigoDoPerfilNaLista(`PL1 e ${codigos[2]}`, 'T/TP'), 'T/TP3');
});

// A reconciliação antes da primeira gravação (`inscrever.js`), com página e lista falsas: nada se grava.
const nucleo = /** @type {any} */ (require('../src/nucleo'));
let naLista = '';
/** @type {string[]} */
const tentadas = [];
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async () => true;
nucleo.guardarScreenshot = async () => {};
nucleo.guardarHtml = async () => {};
nucleo.turmasNaLista = async () => naLista;
nucleo.linhasDaTurma = async (/** @type {any} */ page, /** @type {string} */ codigo) => { tentadas.push(codigo); return []; };
const { executarInscricao } = require('../src/inscrever');
const correr = (/** @type {any} */ uc) => executarInscricao({}, uc, () => {}, {}, { estado: { versao: 1, atualizadoEm: null, ucs: {} }, persistir: false });

test('D6: numa UC só de T/TP com a turma já na lista, o bot confirma-a e não desiste nem grava outra vez', async () => {
    naLista = 'T/TP3';
    tentadas.length = 0;
    const r = await correr({ nome: 'Estatística', opcoes: ['T/TP3', 'T/TP1'] });
    assert.equal(r.desistir, undefined, JSON.stringify(r));
    assert.deepEqual([r.fase, r.sucesso, r.turma], ['confirmada', true, 'T/TP3']);
    assert.deepEqual(tentadas, []);
});

test('D6: com perfis T/TP e PL e só a PL na lista, o bot não vê turmas fora das opções e segue para a T/TP', async () => {
    naLista = 'PL2';
    tentadas.length = 0;
    const r = await correr({ nome: 'Estatística', perfis: { 'T/TP': ['T/TP1'], PL: ['PL2'] }, opcoes: ['T/TP1', 'PL2'] });
    assert.notEqual(r.desistir, true, JSON.stringify(r));
    assert.ok(tentadas.includes('T/TP1'), JSON.stringify(tentadas));
});

test('D6: uma turma de outro tipo na lista ainda trava a gravação (a regra D26 não afrouxa com o formato novo)', async () => {
    naLista = 'T/TP9';
    tentadas.length = 0;
    const r = await correr({ nome: 'Estatística', opcoes: ['T/TP3'] });
    assert.equal(r.desistir, true);
    assert.match(String(r.motivo), /T\/TP9/);
});
