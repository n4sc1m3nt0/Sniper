'use strict';
// R564: o que se pede ao iA nunca desaparece sem explicação, e uma cadeira nunca se confunde com outra de nome parecido. As páginas reais são postas nos
// estados em que o site as pode mostrar (um tipo de turma sem horário, uma cadeira anual, uma tabela que não bate certo, uma página que falha).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { prepararProposta, linhasDoAutopiloto, listarUcs } = require('../src/autopiloto');
const { lerPlataforma } = require('../src/lerPlataforma');
const { fonteBrowser } = require('../src/fonteBrowser');
const { alertasDePublicacao } = require('../src/alertasDePublicacao');
const { porPublicar } = require('../src/verificacaoDiaria');
const { escolherLinhaDaUC } = require('../src/nucleo');
const { ucsDoAlvo } = require('../src/situacao');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = (/** @type {string} */ n) => fs.readFileSync(path.join(DIR, n), 'utf8');
const PAGINAS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const HOJE = new Date('2026-12-28T12:00:00Z');
const livre = () => ({ ativo: false });
const PEDIDAS = ['01000068', '01000096', '01000079', '01000085', '01000103'];
const ARQUITETURA = '01000096';

/** @param {{ lista?: (h: string) => string, pagina?: (h: string, codigo: string) => string, feed?: (e: any[], codigo: string) => any[], falha?: (codigo: string) => void }} [mudar] */
const fonte = ({ lista = h => h, pagina = h => h, feed = e => e, falha = () => {} } = {}) => ({
    lista: async () => lista(ler('lista.html')),
    pagina: async (/** @type {any} */ u) => {
        falha(u.codigo);
        const f = PAGINAS.find(p => ler(p).includes(`- ${u.codigo}`)) ?? '';
        return { html: pagina(ler(f), u.codigo), feed: feed(JSON.parse(ler(f.replace('.html', '-feed.json'))), u.codigo) };
    }
});
/** @param {Parameters<typeof fonte>[0]} [mudar] */
async function propor(mudar, ucs = PEDIDAS) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r564-'));
    try {
        const r = await prepararProposta(/** @type {any} */ ({ pasta, ucs, agora: () => HOJE, agendadorAtivo: livre, fonte: fonte(mudar) }));
        return { r, linhas: linhasDoAutopiloto(r) };
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}
const fora = (/** @type {string[]} */ linhas) => linhas.filter(l => l.startsWith('FORA ')).map(l => l.split(' | ').slice(1).join(': '));

test('564: um tipo de turma ainda sem horário aparece na tabela, em vez de a cadeira ficar só com o outro', async () => {
    const { linhas } = await propor({ feed: (e, c) => (c === ARQUITETURA ? e.filter(x => !/Turma:\s*<\/b>\s*PL/.test(x.text)) : e) });
    assert.ok(linhas.some(l => /^TURMA AC .*\| TP \|/.test(l)));
    assert.ok(fora(linhas).includes('Arquitetura de Computadores (PL): Ainda não foram publicados horários'), linhas.join('\n'));
});

test('564: uma tabela de turmas que não bate certo diz-se, mesmo com a outra lida', async () => {
    const { linhas } = await propor({ pagina: (h, c) => (c === ARQUITETURA ? h.replace(/(<th\b[^>]*>\s*Vagas)/i, '<th>Novo</th>$1') : h) });
    assert.ok(fora(linhas).some(f => /^Arquitetura de Computadores: Algumas turmas não foram reconhecidas/.test(f)), fora(linhas).join('\n'));
});

test('564: horários publicados que não se reconhecem não passam por «ainda não publicados»', async () => {
    const { linhas } = await propor({ feed: (e, c) => (c === ARQUITETURA ? e.map(x => ({ ...x, id: `9${x.id}` })) : e) });
    assert.ok(fora(linhas).some(f => /^Arquitetura de Computadores: O formato dos horários não foi reconhecido/.test(f)), fora(linhas).join('\n'));
});

test('564: uma cadeira anual entra no semestre a preparar, e nunca o decide', () => {
    const uc = (/** @type {string} */ codigo, /** @type {string} */ regime, /** @type {any} */ o = {}) => ({ codigo, regime, inicio: null, fim: null, ...o });
    assert.deepEqual(ucsDoAlvo([uc('1', '2.º Semestre'), uc('2', 'Anual')], HOJE), ['1', '2']);
    const aberta = { inicio: { dia: '2026-12-01', hora: '10:00' }, fim: { dia: '2027-01-20', hora: '10:00' } };
    assert.deepEqual(ucsDoAlvo([uc('1', '2.º Semestre'), uc('2', 'Anual', aberta), uc('3', '1.º Semestre', { fim: { dia: '2026-11-30', hora: '10:00' } })], HOJE), ['1', '2']);
    assert.deepEqual(ucsDoAlvo([uc('2', 'Anual')], HOJE), ['2']);
});

test('564: uma cadeira da lista sem ligação para inscrição continua à vista, com o motivo', async () => {
    const semLigacao = (/** @type {string} */ h) => h.replace(/(<td[^>]*>\s*01000096[\s\S]*?)>\s*Inscrições\s*</, '$1><');
    const lista = await listarUcs({ fonte: /** @type {any} */ (fonte({ lista: semLigacao })), agendadorAtivo: livre, agora: () => HOJE });
    assert.equal(lista.ucs.length, 10);
    assert.match(lista.ucs.find(u => u.codigo === ARQUITETURA)?.nota ?? '', /sem ligação para inscrição/);
    const { linhas } = await propor({ lista: semLigacao, falha: c => { assert.notEqual(c, ARQUITETURA, 'sem ligação não se tenta abrir'); } });
    assert.ok(fora(linhas).includes('Arquitetura de Computadores: Sem ligação para inscrição na lista do site'), fora(linhas).join('\n'));
});

test('564: uma página que falha à primeira lê-se outra vez no fim, e a proposta sai completa', async () => {
    let vezes = 0;
    const { r } = await propor({ falha: c => { if (c === ARQUITETURA && vezes++ === 0) throw new Error('timeout'); } });
    assert.equal(r.estado, 'ok');
    assert.equal(vezes, 2);
});

test('564: se falhar sempre, recusa e diz que cadeira foi, em português; a de outro semestre não trava a proposta', async () => {
    const falhaEm = (/** @type {string} */ alvo) => ({ falha: (/** @type {string} */ c) => { if (c === alvo) throw new Error('timeout'); } });
    const minha = await propor(falhaEm(ARQUITETURA));
    assert.equal(minha.r.estado, 'leitura-incompleta');
    assert.match(minha.linhas.join('\n'), /não foi possível abrir a página de Arquitetura de Computadores\. Nada foi escrito/);
    assert.equal((await propor(falhaEm('01000010'))).r.estado, 'ok');
});

test('564: nenhum código interno chega ao aluno quando a leitura não corre bem', async () => {
    for (const motivo of ['sessao_expirada', 'multiplos_separadores', 'servico_indisponivel']) {
        const { linhas } = await propor({ falha: () => { throw Object.assign(new Error('x'), { motivo }); } });
        assert.doesNotMatch(linhas.join('\n'), /[a-z]_[a-z]|-falhou|sem-tabela/, motivo);
    }
    const { linhas } = await propor({ lista: () => '<html></html>' });
    assert.match(linhas.join('\n'), /a lista de inscrições não foi reconhecida/);
});

test('564: a verificação diária e os avisos contam por tipo de turma', () => {
    const t = (/** @type {string} */ codigo, /** @type {any} */ horario) => ({ codigo, horario, estado: 'sem-coluna' });
    const uc = (/** @type {any[]} */ turmas) => /** @type {any} */ ({ ucs: [{ codigo: '1', nome: 'Alfa', regime: '2.º Semestre', inicio: { dia: '2027-02-01', hora: '10:00' }, fim: { dia: '2027-02-09', hora: '10:00' }, pagina: true, turmas }] });
    const antes = uc([t('TP1', 'seg'), t('PL1', null)]), depois = uc([t('TP1', 'seg'), t('PL1', 'ter')]);
    assert.deepEqual(porPublicar(antes, HOJE).turmas, ['Alfa']);
    assert.deepEqual(porPublicar(depois, HOJE).turmas, []);
    const motivos = (/** @type {any} */ a, /** @type {any} */ b) => alertasDePublicacao({ retratoAnterior: a, retrato: b, agora: HOJE }).map(x => x.motivo);
    assert.deepEqual(motivos(antes, depois), ['horarios-publicados']);
    assert.deepEqual(motivos(uc([t('TP1', 'seg')]), depois), ['turmas-publicadas']);
    assert.deepEqual(motivos(depois, depois), []);
});

test('564: a linha de uma cadeira é a do nome exato; um nome que é o princípio de outro nunca abre a outra', () => {
    const l = (/** @type {string[]} */ ...celulas) => celulas;
    const lista = [l('1', 'Estatística II *'), l('2', 'Estatística'), l('3', 'Programação Orientada a Objetos'), l('4', 'Projeto I'), l('5', 'Projeto II'), l('6', 'Introdução à Física e Resolução de Problemas'), l('7', 'Química 2')];
    const qual = (/** @type {string} */ nome, codigo = /** @type {string | undefined} */ (undefined)) => escolherLinhaDaUC(lista, { nome, codigo });
    assert.equal(qual('Estatística'), 1);
    assert.equal(qual('estatística ii'), 0);
    assert.equal(qual('Projeto'), -1, 'duas possíveis: não se adivinha');
    assert.equal(qual('Química'), -1, 'o que sobra é um número: é outra cadeira');
    assert.equal(qual('Introdução à Física'), 5, 'um nome abreviado que só serve a uma continua a valer');
    assert.equal(qual('Outro nome', '4'), 3, 'com o código, é ele que manda');
    assert.equal(escolherLinhaDaUC([l('4', 'Projeto I'), l('5', 'Projeto II')], { nome: 'Projeto I' }), 0);
});

test('564: com a página à frente, entra na cadeira certa e lê as turmas dela', async () => {
    const { chromium } = require('playwright');
    const { entrarNaPaginaDaUC, turmasNaLista } = require('../src/nucleo');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.route('**/*', r => r.abort());
        const linha = (/** @type {string} */ nome, /** @type {string} */ turmas) => `<tr><td>${nome}</td><td>${turmas}</td><td><a href="#${encodeURIComponent(nome)}">Inscrições</a></td></tr>`;
        await page.setContent(`<table><tr><th>Nome</th><th>Turmas</th><th></th></tr>${linha('Estatística II<sup>*</sup>', 'TP1')}${linha('Estatística', '')}</table>`);
        assert.equal(await turmasNaLista(page, { nome: 'Estatística' }), '', 'a TP1 é da outra: não conta como confirmação');
        assert.equal(await turmasNaLista(page, { nome: 'Estatística II' }), 'TP1');
        assert.equal(await entrarNaPaginaDaUC(page, { nome: 'Estatística' }), true);
        assert.match(decodeURIComponent(page.url()), /#Estatística$/);
        /** @type {string[]} */
        const registo = [];
        await page.setContent(`<table>${linha('Projeto I', '')}${linha('Projeto II', '')}</table>`);
        assert.equal(await entrarNaPaginaDaUC(page, { nome: 'Projeto' }, m => { registo.push(m); }), false);
        assert.match(registo.join(), /não identifica uma única cadeira/);
    } finally { await browser.close(); }
});

test('564: um aviso de manutenção numa página com turmas não pára a leitura; uma sessão que acaba renova-se uma vez', async () => {
    const turmas = ler('07-arquitetura-de-computadores.html');
    const pagina = (/** @type {() => string} */ html) => /** @type {any} */ ({ content: async () => html() });
    const comum = { esperar: async () => {}, garantirLista: async () => {}, entrar: async () => true, obterFeed: async () => [], guardarPagina: () => {} };
    const uc = { codigo: ARQUITETURA, nome: 'Arquitetura de Computadores', posicao: 1 };
    assert.equal((await fonteBrowser(pagina(() => turmas), { ...comum, classificar: async () => 'servico_indisponivel' }).pagina(uc)).html, turmas);
    await assert.rejects(fonteBrowser(pagina(() => '<p>503</p>'), { ...comum, classificar: async () => 'servico_indisponivel' }).pagina(uc), { motivo: 'servico_indisponivel' });
    let renovadas = 0, expirada = true;
    const f = fonteBrowser(pagina(() => turmas), { ...comum, garantirLista: async () => { if (expirada) throw new Error('sessão expirada: o site mandou para a página de login'); }, classificar: async () => 'desconhecido', renovar: async () => { renovadas++; expirada = false; } });
    assert.equal((await f.pagina(uc)).html, turmas);
    expirada = true;
    await assert.rejects(f.pagina(uc), { motivo: 'sessao_expirada' }, 'só uma vez por leitura: não se insiste no login');
    assert.equal(renovadas, 1);
});

test('564: o calendário exportado escapa o ponto e vírgula', () => {
    const { gerarIcs } = require('../src/calendario');
    assert.match(gerarIcs([{ id: '1', uc: 'Lab; A', turma: null, sala: null, inicio: '2027-02-15 09:00', fim: '2027-02-15 11:00' }]), /SUMMARY:Lab\\; A/);
});

test('564: a leitura só repete as que falharam', async () => {
    /** @type {string[]} */
    const pedidas = [];
    const r = await lerPlataforma({ fonte: /** @type {any} */ (fonte({ falha: c => { pedidas.push(c); if (c === ARQUITETURA) throw new Error('x'); } })), agendadorAtivo: livre });
    assert.equal(pedidas.length, 11);
    assert.equal(r.estado, 'parcial');
});

test('564: duas cadeiras com o mesmo nome na lista: a configuração leva o código, e a segunda pedida diz-se', () => {
    const { propostaDeTurmas } = require('../src/proposta');
    const ev = (/** @type {string} */ dia) => ({ inicio: Date.parse(`${dia}T09:00:00`), fim: Date.parse(`${dia}T11:00:00`), inicioStr: `${dia} 09:00`, fimStr: `${dia} 11:00`, titulo: 'aula' });
    const uc = (/** @type {string} */ codigo, /** @type {string} */ regime, /** @type {string} */ dia) => ({ codigo, nome: 'Projeto', regime, inicio: null, fim: null, pagina: true, turmas: [{ codigo: 'TP1', id: codigo, aulas: 1, vagas: 9, estado: 'livre', horario: 'x', docentes: [], eventos: [ev(dia)] }] });
    const retrato = /** @type {any} */ ({ ucs: [uc('01000001', '1.º Semestre', '2027-02-15'), uc('01000002', '2.º Semestre', '2027-02-16')], datas: {}, avisos: [] });
    const uma = propostaDeTurmas(retrato, { agora: HOJE, ucs: ['01000002'] });
    assert.deepEqual(uma.config?.unidadesCurriculares, [{ nome: 'Projeto', codigo: '01000002', opcoes: ['TP1'] }]);
    const duas = propostaDeTurmas(retrato, { agora: HOJE, ucs: ['01000001', '01000002'] });
    assert.equal(duas.config?.unidadesCurriculares.length, 1);
    assert.deepEqual(duas.excluidas, [{ uc: 'Projeto', motivo: 'nome-repetido' }]);
});

test('564: a configuração recusa nomes repetidos e datas impossíveis com uma frase, e aceita um ficheiro com marca de ordem de bytes', () => {
    const { validarConfig, lerConfig } = require('../src/config');
    const base = () => ({ diaExecucao: '2027-02-01', horaExecucao: '14:00', unidadesCurriculares: [/** @type {any} */ ({ nome: 'Alfa', opcoes: ['TP1'] })] });
    assert.throws(() => validarConfig({ ...base(), unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'alfa ', opcoes: ['TP2'] }] }), /nome repetido/);
    for (const dia of ['2027-13-01', '2027-02-31']) {
        const c = base(); c.unidadesCurriculares[0].diaExecucao = dia;
        assert.throws(() => validarConfig(c), /diaExecucao não é uma data válida/, dia);
    }
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r564-'));
    try {
        fs.writeFileSync(path.join(pasta, 'config.json'), `\uFEFF${JSON.stringify(base())}`);
        assert.equal(lerConfig(path.join(pasta, 'config.json')).unidadesCurriculares[0].nome, 'Alfa');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('564: duas cadeiras com as mesmas iniciais têm siglas diferentes, e nenhuma aula se funde com outra', () => {
    const { linhasDoAutopiloto } = require('../src/autopiloto');
    const ev = { inicioStr: '2027-02-15 09:00', fimStr: '2027-02-15 11:00' };
    const nomes = ['Sistemas Digitais', 'Sistemas Distribuídos', 'Física I', 'Física II', 'projeto', 'Projeto'];
    const r = /** @type {any} */ ({
        retrato: { ucs: nomes.map((nome, i) => ({ codigo: String(i), nome, turmas: [{ codigo: 'TP1', estado: 'livre', eventos: [ev] }] })), datas: {}, avisos: [] },
        proposta: { config: null, excluidas: [], sobreposicoes: [], avisos: [], escolhas: nomes.map(uc => ({ uc, tipo: 'TP', codigo: 'TP1', vagas: 9, horario: 'x', docentes: [], alternativas: [], condicionais: [], motivos: [], motivo: '' })) }
    });
    const linhas = linhasDoAutopiloto(r);
    const aulas = linhas.filter(l => l.startsWith('AULA '));
    assert.equal(aulas.length, nomes.length, aulas.join('\n'));
    const siglas = linhas.filter(l => l.startsWith('TURMA ')).map(l => l.slice(6).split(' | ')[0]);
    assert.equal(new Set(siglas).size, nomes.length, siglas.join());
    assert.deepEqual(siglas.slice(0, 4), ['SDig', 'SDis', 'FísI', 'FísII']);
});

test('564: duas cadeiras com o mesmo nome e sem código: nenhuma se abre, e diz-se quantas há; com o código, abre-se a certa', () => {
    const linhas = [['01000001', 'Projeto', '2.º Semestre'], ['01000002', 'Projeto', '2.º Semestre']];
    let quantas = 0;
    assert.equal(escolherLinhaDaUC(linhas, { nome: 'Projeto' }, (/** @type {number} */ n) => { quantas = n; }), -1);
    assert.equal(quantas, 2);
    assert.equal(escolherLinhaDaUC(linhas, { nome: 'Projeto', codigo: '01000002' }), 1);
});

test('564: um registo que não se pode escrever não pára a inscrição', () => {
    const { semParar } = require('../src/escritaPrivada');
    assert.doesNotThrow(() => semParar(() => { throw Object.assign(new Error('sem espaço'), { code: 'ENOSPC' }); }));
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscrever.js'), 'utf8');
    for (const l of fonte.split('\n').filter((/** @type {string} */ x) => /\banexarPrivado\(/.test(x))) assert.match(l, /semParar\(/, l);
});
