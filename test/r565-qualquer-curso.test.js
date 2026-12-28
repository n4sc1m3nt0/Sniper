'use strict';
// R565 (D496): o sniper serve qualquer curso. Cursos inventados e muito diferentes (`ajudas/cursos.js`), lidos pelo mesmo caminho que o site.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CURSOS, paginasDoCurso, fonteDoCurso } = require('./ajudas/cursos');
const { prepararProposta, linhasDoAutopiloto, listarUcs, siglaDaUC } = require('../src/autopiloto');
const { validarConfig } = require('../src/config');
const { ucsDoAlvo } = require('../src/situacao');
const { lerTurmasDaPagina } = require('../src/turmasDaPagina');
const { lerDatasDaLista } = require('../src/datasLista');
const { codigosNoTexto, codigoDoPerfilNaLista, listaMostraTurma } = require('../src/turmaNaLista');
const { tipoTurma, interpretarEvento } = require('../src/horarios');
const { universoDoRetrato } = require('../src/universoDoRetrato');
const { lerPreferenciasSimples, paraPreferenciasHorario } = require('../src/preferenciasSimples');
const { otimizarComEstatistica } = require('../src/otimizador');
const { linhaEDaTurma } = require('../src/ensaioEstado');
const { fonteBrowser } = require('../src/fonteBrowser');

const agora = () => new Date('2027-01-10T12:00:00Z');
const agendadorAtivo = () => ({ ativo: false });
/** @param {string} nome @param {Record<string, any>} [mais] @returns {Promise<any>} */
async function propor(nome, mais = {}) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r565-'));
    try { return await prepararProposta({ fonte: fonteDoCurso(paginasDoCurso(CURSOS[nome], mais)), pasta, agora, agendadorAtivo, ...mais }); } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}
const doCurso = (/** @type {string} */ nome) => CURSOS[nome].flatMap(c => Object.keys(c.tipos).map(t => `${c.nome}|${t}`)).sort();
const escolhidas = (/** @type {any} */ r) => r.proposta.escolhas.map((/** @type {any} */ e) => `${e.uc}|${e.tipo}`).sort();

for (const nome of ['medicina', 'blocos', 'posLaboral', 'codigos', 'nomes', 'quinzenal', 'uma']) {
    test(`R565: o curso «${nome}» fica com uma turma de cada tipo em todas as cadeiras, e a configuração é válida`, async () => {
        const r = await propor(nome);
        assert.equal(r.estado, 'ok', linhasDoAutopiloto(r).join('\n'));
        assert.deepEqual(escolhidas(r), doCurso(nome));
        assert.deepEqual(r.proposta.excluidas, []);
        const config = r.proposta.config;
        assert.doesNotThrow(() => validarConfig(structuredClone({ diaExecucao: '2027-02-08', horaExecucao: '10:00', ...config })));
    });
}

test('R565: nenhuma cadeira se perde entre o site e a lista do iA, seja qual for o código', async () => {
    for (const nome of Object.keys(CURSOS)) {
        const r = await listarUcs({ fonte: fonteDoCurso(paginasDoCurso(CURSOS[nome])), agora, agendadorAtivo });
        assert.deepEqual(r.ucs.map(u => u.codigo), CURSOS[nome].map(c => c.codigo), nome);
    }
});

test('R565: trimestres, anuais e cadeiras sem regime entram com o semestre em que decorrem', async () => {
    const r = await listarUcs({ fonte: fonteDoCurso(paginasDoCurso(CURSOS.regimes)), agora, agendadorAtivo });
    assert.deepEqual(r.sugeridas, ['05000001', '05000002', '05000003', '05000004', '05000005']);
    const uc = (/** @type {string} */ codigo, /** @type {string} */ regime, mais = {}) => ({ codigo, regime, ...mais });
    const hoje = agora();
    const abre = { inicio: { dia: '2027-02-01', hora: '10:00' } };
    assert.deepEqual(ucsDoAlvo([uc('a', '1.º Semestre'), uc('b', '2.º Semestre', abre), uc('c', '1.º Trimestre'), uc('d', '3.º Trimestre')], hoje), ['b', 'd']);
    assert.deepEqual(ucsDoAlvo([uc('a', '1.º Trimestre', abre), uc('b', '2.º Trimestre'), uc('c', '2.º Semestre')], hoje), ['a', 'b']);
    assert.deepEqual(ucsDoAlvo([uc('a', '2.º Quadrimestre', abre), uc('b', '3.º Quadrimestre'), uc('c', '2º semestre')], hoje), ['a', 'b', 'c'], 'o 2.º quadrimestre apanha os dois semestres');
    assert.deepEqual(ucsDoAlvo([uc('a', '2.º Semestre', abre), uc('b', '2º semestre'), uc('c', 'Segundo Semestre')], hoje), ['a', 'b', 'c'], 'o mesmo semestre escrito de outra maneira');
    assert.deepEqual(ucsDoAlvo([uc('a', 'Módulo A', abre), uc('b', 'Módulo B')], hoje), ['a', 'b'], 'sem se saber quando decorrem, nenhuma se esconde');
});

test('R565: uma cadeira aberta em que já há turma não esconde o semestre a preparar', async () => {
    const curso = paginasDoCurso(CURSOS.semprAberta);
    assert.equal(lerDatasDaLista(curso.listaHtml).ucs[0].temTurma, true);
    const r = await listarUcs({ fonte: fonteDoCurso(curso), agora, agendadorAtivo });
    assert.deepEqual(r.sugeridas, ['06000002']);
    assert.equal((await propor('semprAberta')).estado, 'ok');
    const so = [{ codigo: 'a', regime: '1.º Semestre', inicio: { dia: '2026-09-14', hora: '10:00' }, temTurma: true }];
    assert.deepEqual(ucsDoAlvo(so, agora()), ['a'], 'sendo a única, continua a contar');
});

test('R565: um semestre que não se conseguiu ler só se ignora quando não calha nas mesmas semanas', async () => {
    const curso = paginasDoCurso(CURSOS.regimes.filter(c => ['05000004', '05000003', '05000006'].includes(c.codigo)));
    const falhaEm = (/** @type {string} */ codigo) => ({ lista: async () => curso.listaHtml, pagina: async (/** @type {any} */ uc) => { if (uc.codigo === codigo) throw new Error('rede'); return curso.paginas[uc.posicao - 1]; } });
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r565-'));
    try {
        const com = (/** @type {string} */ codigo) => prepararProposta({ fonte: falhaEm(codigo), pasta, agora, agendadorAtivo, ucs: ['05000004'] });
        assert.equal((await com('05000006')).estado, 'ok');
        assert.equal((await com('05000003')).estado, 'leitura-incompleta', 'o 4.º trimestre calha no 2.º semestre');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('R565: o tipo de cada turma é o que a página diz, e só sem ele se tira do código', () => {
    const { turmas } = lerTurmasDaPagina(paginasDoCurso([CURSOS.codigos[2]]).paginas[0].html);
    assert.deepEqual(turmas.map(t => [t.codigo, t.tipo]), [['A', 'TP'], ['B', 'TP'], ['PL1.2', 'PL']]);
    const semTipo = lerTurmasDaPagina(paginasDoCurso([CURSOS.codigos[1]]).paginas[0].html.replace(/ alt="[^"]*"/g, ''));
    assert.deepEqual(semTipo.turmas.map(t => t.tipo), ['T', 'TP', 'TP']);
    assert.deepEqual(['TP1', 'T/TP3', 'TP1A', 'PL1.2', 'TP 1', 'tp-2', 'T'].map(tipoTurma), ['TP', 'T/TP', 'TP', 'PL', 'TP', 'TP', 'T']);
});

test('R565: a coluna «Turmas» lê-se com qualquer feitio de código, e uma turma que não se pediu nunca passa despercebida', () => {
    assert.deepEqual(codigosNoTexto('PL9 e TP1'), ['PL9', 'TP1']);
    assert.deepEqual(codigosNoTexto('TP 1 e T'), ['TP 1', 'T']);
    assert.deepEqual(codigosNoTexto('A'), ['A']);
    assert.deepEqual(codigosNoTexto('TP1A e PL1.2'), ['TP1A', 'PL1.2']);
    assert.deepEqual(codigosNoTexto('Lab1 e TP2'), ['Lab1', 'TP2']);
    assert.deepEqual(codigosNoTexto('-'), []);
    assert.deepEqual(codigosNoTexto('01000010 1.º Semestre TP2 16-09-2026 14:00 Inscrições'), ['TP2']);
    assert.deepEqual(codigosNoTexto('01000010 1.º Semestre TP 2 16-09-2026 14:00 Inscrições', ['TP 2']), ['TP 2']);
    assert.deepEqual(codigosNoTexto('2.º Semestre TP1.2 16-09-2026', ['TP1']), ['TP1.2'], '«TP1» não é «TP1.2»');
    assert.equal(codigoDoPerfilNaLista('TP1A e PL2', 'TP'), 'TP1A');
    assert.equal(codigoDoPerfilNaLista('B e PL2', 'TP', ['A', 'B']), 'B');
});

test('R565: uma turma só se dá por confirmada quando a lista mostra o código dela inteiro', () => {
    for (const [codigo, lista] of [['E', 'A e B'], ['PL1', 'PL1.2'], ['TP1', 'T/TP1'], ['T', 'T/TP1'], ['TP1', 'TP10'], ['TP1', '-'], ['TP1', null], ['A', 'Aberta']]) assert.equal(listaMostraTurma(String(codigo), lista), false, `${codigo} em ${lista}`);
    for (const [codigo, lista] of [['E', 'A e E'], ['PL1.2', 'TP1 e PL1.2'], ['TP 1', 'TP 1 e T'], ['T', 'TP 1 e T'], ['tp1', 'TP1'], ['TP2', '1.º Semestre TP2 16-09-2026']]) assert.equal(listaMostraTurma(codigo, lista), true, `${codigo} em ${lista}`);
});

test('R565: o ensaio acha a linha da turma pelo código inteiro, com ou sem nota de rodapé', () => {
    for (const [texto, codigo] of [['PL11) Prof. Dias', 'PL1'], ['TP 1 Prof.', 'TP 1'], ['T Prof.', 'T']]) assert.equal(linhaEDaTurma(texto, codigo), true, texto);
    for (const [texto, codigo] of [['PL11 Prof.', 'PL1'], ['PL1.2 Prof.', 'PL1'], ['T/TP1 Prof.', 'T'], ['TP1 A Silva', 'A']]) assert.equal(linhaEDaTurma(texto, codigo), false, texto);
});

test('R565: uma aula do feed com «TP 1» e um código de cadeira com letras lê-se inteira', () => {
    const e = interpretarEvento({ id: 1, start: '2027-02-08 09:00', end: '2027-02-08 11:00', description: 'Filosofia (Ética) (LET1023)', text: '<b>Turma:</b> TP 1<br/><b>Hora:</b> 09h00' });
    assert.deepEqual([e.turma, e.uc], ['TP 1', 'filosofia (ética)']);
});

test('R565: aulas à mesma hora em semanas diferentes dizem-se, e não são choque', async () => {
    const linhas = linhasDoAutopiloto(await propor('quinzenal'));
    assert.ok(linhas.includes('ALTERNAM seg | QO PL1 | FE PL1'), linhas.join('\n'));
    assert.ok(!linhasDoAutopiloto(await propor('codigos')).some(l => l.startsWith('ALTERNAM')));
});

test('R565: uma sobreposição inevitável prova-se mesmo com centenas de turmas, para se poder aceitar', async () => {
    const r = await propor('inevitavel');
    assert.equal(r.estado, 'recusada');
    assert.equal(r.proposta.inevitavel, true, linhasDoAutopiloto(r).join('\n'));
    assert.equal(r.proposta.sobreposicoes.length, 4);
    const aceite = await propor('inevitavel', { aceitarSobreposicoes: true });
    assert.equal(aceite.estado, 'ok');
    assert.ok(!linhasDoAutopiloto(aceite).some(l => l.startsWith('ALTERNAM')), 'um choque de verdade nunca se diz alternado');
    const evento = (/** @type {number} */ h) => [{ inicio: h * 60, fim: h * 60 + 60, inicioStr: '2027-02-08 08:00', fimStr: '2027-02-08 09:00', titulo: '' }];
    const cursos = Array.from({ length: 9 }, (_, i) => ({ nome: `c${i}`, opcoes: Array.from({ length: 7 }, (_, j) => ({ codigo: `t${j}`, eventos: evento(j) })) }));
    const busca = otimizarComEstatistica(cursos, [], {}, 50);
    assert.equal(busca.completa, false);
    assert.equal(busca.minimoProvado, false, 'sem prova não se diz inevitável');
});

test('R565: as siglas cabem na grelha e distinguem-se, com qualquer nome', () => {
    assert.equal(siglaDaUC('Temas Avançados de Planeamento, Ordenamento do Território e Desenvolvimento Regional'), 'TAPOT');
    assert.equal(siglaDaUC('Anatomia Clínica VII'), 'ACVII');
    assert.equal(siglaDaUC('Opção Livre 12'), 'OL12');
    assert.equal(siglaDaUC('日本語 I'), '日本語I');
    assert.equal(siglaDaUC('Análise Matemática II'), 'AMII');
});

test('R565: o ensaio leva também as turmas de sábado e de domingo', async () => {
    const u = universoDoRetrato((await propor('posLaboral')).retrato);
    assert.deepEqual(u.map(x => x.tabelas.map(t => [t.tipo, t.turmas.map(y => y.horario)])), [[['T', ['Seg 18h-21h']], ['TP', ['Sab 09h-13h', 'Ter 20h-23h']]], [['TP', ['Dom 10h-12h']]]]);
    assert.deepEqual(universoDoRetrato((await propor('codigos')).retrato)[2].tabelas.map(t => t.tipo), ['TP', 'PL']);
});

test('R565: quem tem aulas à noite pode pedi-las', () => {
    const p = paraPreferenciasHorario(lerPreferenciasSimples('livres=;periodo=noite;almoco=nao;buracos=nao'));
    assert.deepEqual(p.janelasPreferidas, [{ inicio: '18:00', fim: '23:59' }]);
});

test('R565: um semestre que ainda vai a meio das semanas lidas lê-se até ao fim', async () => {
    const hoje = new Date();
    const daqui = (/** @type {number} */ dias) => new Date(hoje.getTime() + dias * 86400000).toISOString().slice(0, 10);
    const html = paginasDoCurso([CURSOS.uma[0]]).paginas[0].html;
    const id = /name="visibilidade"[^>]*value="(\d+)"/.exec(html)?.[1];
    const ler = async (/** @type {number} */ ultimaAula) => {
        /** @type {number[]} */
        const pedidas = [];
        const page = /** @type {any} */ ({ content: async () => html });
        const fonte = fonteBrowser(page, { pausaMs: 0, garantirLista: async () => {}, entrar: async () => true, classificar: async () => 'desconhecido', obterFeed: async (/** @type {any} */ _, /** @type {number} */ semanas = 24) => { pedidas.push(semanas); return [{ id, start: `${daqui(ultimaAula)} 09:00`, end: `${daqui(ultimaAula)} 10:00` }]; } });
        await fonte.pagina({ codigo: '1', nome: 'x', posicao: 1 });
        return pedidas;
    };
    assert.deepEqual(await ler(160), [24, 52]);
    assert.deepEqual(await ler(60), [24]);
});
