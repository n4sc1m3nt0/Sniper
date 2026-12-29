'use strict';
// I4b-1 (C3.10): o fluxo do autopiloto sem ecrã nem browser: ler a plataforma, propor e escrever só a `config.proposto.json`.
// A fonte é a das fixtures reais, em memória. Nada toca no config.json (regra 2) nem na rede (regra 3).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { prepararProposta, linhasDoAutopiloto } = require('../src/autopiloto');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const fonte = (extra = {}) => ({
    lista: async () => ler('lista.html'),
    pagina: async uc => {
        const f = FICHEIROS[uc.posicao - 1];
        return { html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) };
    },
    ...extra
});
const livre = () => ({ ativo: false });
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-autopiloto-'));
const UCS = ['01000068', '01000079'];

test('ler, propor e escrever só a config.proposto.json (a proposta é a config da proposta, sem mais nada na pasta)', async () => {
    const dir = pasta();
    const r = await prepararProposta({ fonte: fonte(), ucs: UCS, pasta: dir, agendadorAtivo: livre });
    assert.equal(r.estado, 'ok');
    assert.equal(r.caminho, path.join(dir, 'config.proposto.json'));
    assert.deepEqual(JSON.parse(fs.readFileSync(r.caminho ?? '', 'utf8')), r.proposta?.config);
    assert.deepEqual(fs.readdirSync(dir).sort(), ['config.proposto.json', 'outputs', 'retratos']); // R526 (itens 7 e 11): o universo do ensaio e o calendário, fora do git
    assert.deepEqual(fs.readdirSync(path.join(dir, 'retratos')), ['padrao', 'universo-do-ia.json']);
});

test('leitura incompleta falha fechado: não propõe nem escreve (uma UC por ler podia sobrepor-se)', async () => {
    const dir = pasta();
    const falha = fonte({ pagina: async uc => { if (uc.posicao === 2) throw Object.assign(new Error('x'), { motivo: 'sessao_expirada' }); return fonte().pagina(uc); } });
    const r = await prepararProposta({ fonte: falha, ucs: UCS, pasta: dir, agendadorAtivo: livre });
    assert.deepEqual([r.estado, r.motivo, r.proposta, r.caminho], ['leitura-incompleta', 'sessao_expirada', null, null]);
    assert.deepEqual(fs.readdirSync(dir), []);
});

test('agendador ativo: recusa sem pedir nada à fonte', async () => {
    let pedidos = 0;
    const f = fonte({ lista: async () => { pedidos++; return ''; } });
    const r = await prepararProposta({ fonte: f, ucs: UCS, pasta: pasta(), agendadorAtivo: () => ({ ativo: true, pid: 1 }) });
    assert.deepEqual([r.estado, r.motivo, pedidos], ['leitura-incompleta', 'agendador-ativo', 0]);
});

test('P2b3: as 10 UCs de uma vez já não são recusadas à partida: escreve só a config.proposto.json', async () => {
    const dir = pasta();
    const r = await prepararProposta({ fonte: fonte(), pasta: dir, agendadorAtivo: livre }); // as 10 UCs de uma vez
    assert.equal(r.estado, 'ok');
    assert.equal(r.proposta?.procuraCompleta, true);
    assert.deepEqual(fs.readdirSync(dir).sort(), ['config.proposto.json', 'outputs', 'retratos']); // R526 (itens 7 e 11): o universo do ensaio e o calendário, fora do git
    assert.deepEqual(fs.readdirSync(path.join(dir, 'retratos')), ['padrao', 'universo-do-ia.json']);
    assert.doesNotMatch(linhasDoAutopiloto(r).join('\n'), /Procura incompleta/);
});

test('P2b3: proposta recusada: não escreve ficheiro nenhum', async () => {
    const dir = pasta();
    const r = await prepararProposta({ fonte: fonte(), pasta: dir, agendadorAtivo: livre, orcamento: 1, inscritas: [] });
    if (r.estado === 'recusada') { assert.equal(r.caminho, null); assert.deepEqual(fs.readdirSync(dir), []); }
    else assert.equal(r.estado, 'ok');
});

test('as linhas dizem a turma, o horário, as vagas e as alternativas de cada escolha', async () => {
    const r = await prepararProposta({ fonte: fonte(), ucs: UCS, pasta: pasta(), agendadorAtivo: livre, agora: () => new Date('2026-09-10T12:00:00Z') }); // R525: uma data fixa (antes das inscrições do 1.º semestre); com o relógio verdadeiro, as UCs fechadas ficam de fora
    const texto = linhasDoAutopiloto(r).join('\n');
    for (const e of r.proposta?.escolhas ?? []) {
        assert.ok(texto.includes(`${e.uc} ${e.tipo}: ${e.codigo}`), e.uc);
        assert.ok(texto.includes(e.horario ?? 'sem horário'));
    }
    assert.match(texto, /vagas \d+/);
    assert.match(texto, /alternativas: /);
    assert.doesNotMatch(texto, /UCs? de fora/); // Beta D3: as outras 8 da lista não foram marcadas; já não se listam (eram ruído)
});

test('P2b3: procura incompleta (orçamento esgotado): as linhas dizem-no e dizem como completar a procura', async () => {
    const r = await prepararProposta({ fonte: fonte(), pasta: pasta(), agendadorAtivo: livre, orcamento: 1 });
    assert.equal(r.proposta?.procuraCompleta, false);
    const texto = linhasDoAutopiloto(r).join('\n');
    assert.match(texto, /Procura incompleta/);
    assert.match(texto, /Com menos UCs/);
});

test('leitura incompleta: as linhas dizem o motivo e que nada foi escrito', async () => {
    const r = await prepararProposta({ fonte: fonte(), ucs: UCS, pasta: pasta(), agendadorAtivo: () => ({ ativo: true, pid: 1 }) });
    const texto = linhasDoAutopiloto(r).join('\n');
    assert.match(texto, /o agendador está em execução/);
    assert.match(texto, /Nada foi escrito/);
});

test('proposta recusada: as linhas mostram quem se sobrepõe e que nada foi escrito', () => {
    const escolhas = [{ uc: 'Alfa', tipo: 'TP', codigo: 'TP1', horario: 'seg 09:00–11:00', vagas: 3, estado: 'livre', motivos: ['1.ª opção'], alternativas: [] }];
    const sobreposicoes = [{ a: 'Alfa TP1', b: 'Beta TP1', dia: 'seg', horaA: '09:00–11:00', horaB: '10:00–12:00', vezes: 12, primeira: '2026-09-14' }];
    const texto = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'recusada', lidoEm: '', retrato: null, caminho: null, proposta: { estado: 'recusada', escolhas, sobreposicoes, config: null, excluidas: [] } })).join('\n');
    assert.match(texto, /Alfa TP1 × Beta TP1: seg 09:00–11:00 \/ 10:00–12:00 \(12×, desde 2026-09-14\)/);
    assert.match(texto, /Nada foi escrito/);
});

test('576: uma turma com duas aulas por semana diz cada motivo uma só vez', () => {
    const escolhas = [{ uc: 'Alfa', tipo: 'TP', codigo: 'TP1', horario: 'seg 09:00–11:00, qua 09:00–11:00', vagas: 9, estado: 'livre', motivos: ['dentro de janela preferida', 'dentro de janela preferida'], alternativas: [] }];
    const texto = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'recusada', lidoEm: '', retrato: null, caminho: null, proposta: { estado: 'recusada', escolhas, sobreposicoes: [], config: null, excluidas: [] } })).join('\n');
    assert.equal(texto.split('dentro de janela preferida').length - 1, 1, texto);
});

test('--ucs: aceita as duas formas, recusa o que não é um código e vale undefined sem a opção', () => {
    const { ucsDosArgumentos } = require('../src/autopiloto-cli');
    assert.deepEqual(ucsDosArgumentos(['--ucs', '01000068,01000079']), ['01000068', '01000079']);
    assert.deepEqual(ucsDosArgumentos(['--ucs=01000068']), ['01000068']);
    assert.equal(ucsDosArgumentos([]), undefined);
    assert.throws(() => ucsDosArgumentos(['--ucs', 'abc']), /códigos de UC/);
    assert.throws(() => ucsDosArgumentos(['--ucs']), /códigos de UC/);
});

// ---- I4b-2a: só a lista de UCs (para o ecrã escolher antes da leitura completa) ----
const { listarUcs, linhasDaListaDeUcs } = require('../src/autopiloto');

test('I4b-2a: listarUcs lê só a lista (nunca pede uma página de UC) e devolve código e nome', async () => {
    let paginas = 0;
    const r = await listarUcs({ fonte: fonte({ pagina: async () => { paginas++; throw new Error('não devia ler'); } }), agendadorAtivo: livre });
    assert.equal(r.estado, 'ok');
    assert.equal(paginas, 0);
    assert.ok(r.ucs.length >= 2);
    assert.ok(r.ucs.every(u => /^\d{8}$/.test(u.codigo) && u.nome));
    assert.ok(r.ucs.some(u => u.codigo === '01000068'));
});

test('I4b-2a: com o agendador ativo recusa sem pedir a lista; sem tabela falha fechado', async () => {
    let pedidos = 0;
    const contar = fonte({ lista: async () => { pedidos++; return ler('lista.html'); } });
    assert.deepEqual(await listarUcs({ fonte: contar, agendadorAtivo: () => ({ ativo: true }) }), { estado: 'recusado', motivo: 'agendador-ativo', ucs: [] });
    assert.equal(pedidos, 0);
    assert.deepEqual(await listarUcs({ fonte: fonte({ lista: async () => '<html></html>' }), agendadorAtivo: livre }), { estado: 'falhou', motivo: 'sem-tabela', ucs: [] });
    assert.deepEqual(await listarUcs({ fonte: fonte({ lista: async () => { throw new Error('http://x?token=1'); } }), agendadorAtivo: livre }), { estado: 'falhou', motivo: 'lista-falhou', ucs: [] });
});

test('I4b-2a: as linhas da lista são «UC código nome» (uma por linha) e acabam com o total; o nome nunca traz quebras de linha', () => {
    const linhas = linhasDaListaDeUcs([{ codigo: '01000068', nome: 'Análise\nMatemática I' }, { codigo: '01000079', nome: 'Estatística' }]);
    assert.deepEqual(linhas, ['UC 01000068 Análise Matemática I', 'UC 01000079 Estatística', 'UCs: 2']);
});

// ---- I4b-2b: o diff em linhas e o «sim» que escreve o config.json (sempre em pastas temporárias) ----
const { linhasDoDiff, diffDaProposta, aplicarPropostaEscrita } = require('../src/autopiloto');
const AGORA = new Date('2026-12-05T10:44:00Z');
const ATUAL = { diaExecucao: '2027-02-15', notificacao: { ativa: false }, unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'Velha', opcoes: ['TP9'] }] };
const NOVAS = [{ nome: 'Alfa', opcoes: ['TP2', 'TP1'] }, { nome: 'Beta', perfis: { TP: ['TP1'], PL: ['PL3'] } }];
/** @param {{ atual?: any, proposta?: any }} [opcoes] */
function montar({ atual = ATUAL, proposta = { unidadesCurriculares: NOVAS } } = {}) {
    const dir = pasta();
    const caminho = path.join(dir, 'config.json');
    if (atual !== null) fs.writeFileSync(caminho, `${JSON.stringify(atual, null, 2)}\n`);
    if (proposta !== null) fs.writeFileSync(path.join(dir, 'config.proposto.json'), typeof proposta === 'string' ? proposta : `${JSON.stringify(proposta, null, 2)}\n`);
    return { dir, caminho, copias: path.join(dir, 'configs', 'anteriores') };
}

test('I4b-2b: linhasDoDiff: «DIFF +», «DIFF -», «DIFF ~», «DIFF igual» e «DIFF indisponivel», uma linha cada', () => {
    const { diffDeConfig } = require('../src/aplicarProposta');
    assert.deepEqual(linhasDoDiff(diffDeConfig(ATUAL, { unidadesCurriculares: NOVAS })), ['DIFF + Beta: TP: TP1; PL: PL3', 'DIFF - Velha: TP9', 'DIFF ~ Alfa: TP1 -> TP2, TP1']);
    assert.deepEqual(linhasDoDiff(diffDeConfig(ATUAL, ATUAL)), ['DIFF igual']);
    assert.deepEqual(linhasDoDiff(null), ['DIFF indisponivel']);
    assert.deepEqual(linhasDoDiff(diffDeConfig(undefined, { unidadesCurriculares: [{ nome: 'A\nB', opcoes: ['x'] }] })), ['DIFF + A B: x']);
});

test('I4b-2b: diffDaProposta lê o config.json atual (só leitura); ilegível não dá diff', () => {
    const { caminho } = montar();
    const antes = fs.readFileSync(caminho, 'utf8');
    const d = diffDaProposta({ config: { unidadesCurriculares: NOVAS } }, caminho);
    assert.deepEqual([d?.adicionadas.length, d?.removidas.length, d?.alteradas.length], [1, 1, 1]);
    assert.equal(fs.readFileSync(caminho, 'utf8'), antes);
    const mau = montar();
    fs.writeFileSync(mau.caminho, '{ não é json');
    assert.equal(diffDaProposta({ config: { unidadesCurriculares: NOVAS } }, mau.caminho), null);
    assert.equal(diffDaProposta({ config: null }, caminho), null);
});

test('I4b-2b: aplicarPropostaEscrita escreve o config.json com a cópia da versão anterior e diz onde ficou', () => {
    const m = montar();
    const antes = fs.readFileSync(m.caminho, 'utf8');
    const r = aplicarPropostaEscrita({ pasta: m.dir, caminho: m.caminho, pastaDeCopias: m.copias, agora: AGORA });
    assert.equal(r.escrito, true);
    assert.equal(r.linhas.length, 1);
    assert.match(r.linhas[0], /^Config escrito\. Cópia anterior: .+config-2026-12-05T10-44-00\.json\.$/);
    const escrito = JSON.parse(fs.readFileSync(m.caminho, 'utf8'));
    assert.deepEqual(escrito.unidadesCurriculares.map(u => u.nome), ['Alfa', 'Beta']); // o validarConfig pode acrescentar `opcoes` derivadas dos perfis
    assert.deepEqual(escrito.unidadesCurriculares[1].perfis, NOVAS[1].perfis);
    assert.equal(escrito.diaExecucao, ATUAL.diaExecucao, 'o resto do config.json fica como está');
    assert.equal(fs.readFileSync(path.join(m.copias, 'config-2026-12-05T10-44-00.json'), 'utf8'), antes);
});

test('I4b-2b: aplicarPropostaEscrita falha fechado (nada escrito) sem proposta, com proposta ilegível, vazia ou igual', () => {
    /** @type {[{ atual?: any, proposta?: any }, string][]} */
    const casos = [
        [{ proposta: null }, 'sem-proposta'],
        [{ proposta: '{ não é json' }, 'proposta-ilegivel'],
        [{ proposta: { outra: 1 } }, 'proposta-recusada'],
        [{ proposta: { unidadesCurriculares: ATUAL.unidadesCurriculares } }, 'sem-alteracoes']
    ];
    for (const [opcoes, motivo] of casos) {
        const m = montar(opcoes);
        const antes = fs.readFileSync(m.caminho, 'utf8');
        const r = aplicarPropostaEscrita({ pasta: m.dir, caminho: m.caminho, pastaDeCopias: m.copias, agora: AGORA });
        assert.deepEqual([r.escrito, r.linhas], [false, [`Nada escrito: ${motivo}`]], motivo);
        assert.equal(fs.readFileSync(m.caminho, 'utf8'), antes, `${motivo}: o config.json ficou igual`);
        assert.equal(fs.existsSync(m.copias), false, `${motivo}: sem cópia`);
    }
    const mau = montar();
    fs.writeFileSync(mau.caminho, '{ mau');
    const r = aplicarPropostaEscrita({ pasta: mau.dir, caminho: mau.caminho, pastaDeCopias: mau.copias, agora: AGORA });
    assert.deepEqual([r.escrito, r.linhas], [false, ['Nada escrito: config-ilegivel']]);
    assert.equal(fs.readFileSync(mau.caminho, 'utf8'), '{ mau');
});
