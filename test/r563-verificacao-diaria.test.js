'use strict';
// R563 (D492): a verificação diária. Enquanto houver turmas, horários ou datas por publicar no semestre a preparar, o Mac lê a conta uma vez por
// dia (só leitura) e avisa. Aqui nada toca no sistema: o launchctl, as pastas, o aviso e a leitura são injetados.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ETIQUETA, porPublicar, gerarPlist, ativar, desativar, lerVerificacao, verificar, textoDaVerificacao } = require('../src/verificacaoDiaria');
const { vigiarLeituras, textoDoAviso } = require('../src/vigiaLeituras');
const { guardarRetrato, lerUltimoRetrato } = require('../src/retratosGuardados');
const { principal } = require('../src/verificacao-diaria-cli');

const HOJE = new Date('2026-12-28T12:00:00Z');
const AMANHA = new Date('2026-12-29T12:00:00Z');
const dh = (/** @type {string} */ s) => ({ dia: s.slice(0, 10), hora: s.slice(11) });
const turma = (/** @type {string} */ codigo, horario = /** @type {string | null} */ ('seg 09:00–11:00')) => ({ codigo, id: codigo, aulas: 1, vagas: 10, estado: 'sem-coluna', horario, docentes: [], eventos: [] });
const uc = (/** @type {any} */ o) => ({ codigo: '01000068', nome: 'Álgebra', regime: '2.º Semestre', inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00'), pagina: true, turmas: [turma('TP1')], ...o });
const retrato = (/** @type {any[]} */ ...ucs) => /** @type {any} */ ({ ucs, datas: {}, avisos: [] });
const PPP = { codigo: '01000085', nome: 'Programação' };
const antes = retrato(uc({}), uc({ ...PPP, turmas: [], porPublicar: true }));
const depois = retrato(uc({}), uc({ ...PPP }));

function mundo(falha = '') {
    const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r563-')));
    /** @type {string[]} */
    const comandos = [];
    const casa = path.join(base, 'casa'), raiz = path.join(base, 'sniper & cia'), pasta = path.join(raiz, 'retratos', 'padrao');
    fs.mkdirSync(pasta, { recursive: true });
    const sistema = { plataforma: 'darwin', casa, raiz, uid: 501, node: '/usr/local/bin/node', executar: (/** @type {string} */ c, /** @type {string[]} */ a) => { comandos.push([c, ...a].join(' ')); return { status: a.includes(falha) ? 1 : 0 }; } };
    return { sistema, pasta, comandos, plist: path.join(casa, 'Library', 'LaunchAgents', `${ETIQUETA}.plist`), fim: () => fs.rmSync(base, { recursive: true, force: true }) };
}

test('563: o que falta publicar: turmas, horários e datas do semestre a preparar; o semestre fechado não conta', () => {
    assert.deepEqual(porPublicar(antes, HOJE), { turmas: ['Programação'], datas: [] });
    assert.deepEqual(porPublicar(depois, HOJE), { turmas: [], datas: [] });
    assert.deepEqual(porPublicar(retrato(uc({ turmas: [turma('T1', null)], inicio: null, fim: null })), HOJE), { turmas: ['Álgebra'], datas: ['Álgebra'] });
    assert.deepEqual(porPublicar(retrato(uc({ pagina: false, turmas: [] })), HOJE), { turmas: ['Álgebra'], datas: [] }, 'por ler: não se sabe, continua a verificar');
    assert.deepEqual(porPublicar(retrato(uc({ regime: '1.º Semestre', inicio: dh('2026-09-16 14:00'), fim: dh('2026-11-30 10:00'), turmas: [] })), HOJE), { turmas: [], datas: [] });
    assert.deepEqual(porPublicar(null, HOJE), { turmas: [], datas: [] });
});

test('563: ativar escreve o agente e carrega-o, sem o correr logo; desativar tira tudo; só no macOS', () => {
    const m = mundo();
    try {
        assert.equal(lerVerificacao({ sistema: m.sistema, pasta: m.pasta }).ativa, false);
        assert.deepEqual(ativar(m.sistema), { ok: true });
        const texto = fs.readFileSync(m.plist, 'utf8');
        assert.match(texto, /sniper &amp; cia\/src\/verificacao-diaria-cli\.js<\/string>\s*<string>--correr<\/string>/);
        assert.match(texto, /StartCalendarInterval/);
        assert.doesNotMatch(texto, /RunAtLoad|KeepAlive|agendar\.js|inscrever/);
        assert.deepEqual(m.comandos, [`launchctl bootout gui/501/${ETIQUETA}`, `launchctl bootstrap gui/501 ${m.plist}`]);
        assert.equal(lerVerificacao({ sistema: m.sistema, pasta: m.pasta }).ativa, true);
        assert.equal(lerVerificacao({ sistema: { ...m.sistema, raiz: '/outra' }, pasta: m.pasta }).ativa, false, 'o agente de outra pasta não é o desta');
        assert.deepEqual(desativar(m.sistema), { ok: true });
        assert.equal(fs.existsSync(m.plist), false);
        assert.deepEqual(ativar({ ...m.sistema, plataforma: 'linux' }), { ok: false, motivo: 'só no macOS' });
        assert.equal(desativar({ ...m.sistema, plataforma: 'linux' }).ok, false);
        assert.throws(() => gerarPlist({ node: 'node', raiz: '/a', casa: '/b' }), /absoluto/);
        assert.equal(ativar({ ...m.sistema, node: 'node' }).ok, false);
    } finally { m.fim(); }
});

test('563: se o macOS recusar o agente, não fica um ficheiro a dizer que está ativa', () => {
    const m = mundo('bootstrap');
    try {
        assert.equal(ativar(m.sistema).ok, false);
        assert.equal(fs.existsSync(m.plist), false);
    } finally { m.fim(); }
});

const leitura = (/** @type {any} */ r) => /** @type {any} */ (async () => ({ estado: 'completo', lidoEm: 'x', retrato: r }));

test('563: quando saem as turmas avisa uma vez, mesmo sem notificações configuradas; se o aviso falhar, volta a tentar', async () => {
    const m = mundo();
    try {
        guardarRetrato(antes, { pasta: m.pasta, agora: HOJE });
        /** @type {string[]} */
        const avisos = [];
        let entrega = false;
        const vigiar = () => vigiarLeituras({ config: {}, pasta: m.pasta, agora: () => AMANHA, ler: leitura(depois), semVagas: true, avisar: async (_c, titulo, corpo) => { avisos.push(`${titulo}\n${corpo}`); return entrega; } });
        assert.equal((await vigiar()).guardado, false);
        entrega = true;
        assert.equal((await vigiar()).guardado, true);
        await vigiar();
        assert.equal(avisos.length, 2);
        assert.match(avisos[1], /UC 01000085: foram publicadas as turmas/);
        assert.doesNotMatch(avisos[1], /Programação/, 'o nome não sai da máquina');
    } finally { m.fim(); }
});

test('563: a verificação diária não fala de vagas; essas são de outra ferramenta', async () => {
    const m = mundo();
    try {
        guardarRetrato(retrato(uc({ turmas: [{ ...turma('TP1'), vagas: 0, estado: 'sem-vagas' }] })), { pasta: m.pasta, agora: HOJE });
        const config = { notificacao: { ativa: true }, unidadesCurriculares: [{ codigo: '01000068', nome: 'Álgebra', opcoes: ['TP1'] }] };
        const pedir = (/** @type {boolean} */ so) => vigiarLeituras({ config, pasta: m.pasta, agora: () => AMANHA, ler: leitura(retrato(uc({}))), semVagas: so, avisar: async () => false });
        assert.ok((await pedir(false)).alertas.length > 0, 'o vigia de sempre continua a avisar da vaga');
        assert.deepEqual((await pedir(true)).alertas, []);
    } finally { m.fim(); }
});

const resultado = (/** @type {any} */ o) => ({ estado: 'completo', motivo: null, alertas: [], ...o });

test('563: uma leitura boa por dia chega; uma falha tenta-se à hora seguinte; um login recusado só no dia seguinte', async () => {
    const m = mundo();
    try {
        let lidas = 0;
        const correr = (/** @type {Date} */ agora, /** @type {() => any} */ vigiar) => verificar({ sistema: m.sistema, pasta: m.pasta, agora: () => agora, avisar: async () => true, vigiar: async () => { lidas++; return vigiar(); } });
        guardarRetrato(antes, { pasta: m.pasta, agora: HOJE });
        ativar(m.sistema);
        assert.equal((await correr(HOJE, () => { throw new Error('net::ERR_INTERNET_DISCONNECTED'); })).estado, 'falhou');
        assert.equal((await correr(HOJE, () => resultado({}))).estado, 'ok');
        assert.match(textoDaVerificacao(lerVerificacao({ sistema: m.sistema, pasta: m.pasta })), /^ativa · última leitura a 28\/12$/);
        assert.equal((await correr(HOJE, () => resultado({}))).estado, 'ja-feita');
        assert.equal(lidas, 2);
        await correr(AMANHA, () => { throw new Error('O site não aceitou o login'); });
        assert.equal((await correr(AMANHA, () => resultado({}))).estado, 'ja-feita', 'não se insiste num login recusado');
        assert.equal(lidas, 3);
        assert.match(textoDaVerificacao(lerVerificacao({ sistema: m.sistema, pasta: m.pasta })), /ativa · última leitura sem sucesso a 29\/12/);
    } finally { m.fim(); }
});

test('563: três dias seguidos sem conseguir ler avisam uma vez, para o silêncio não parecer «sem novidades»', async () => {
    for (const [motivo, frase] of [['agendador-ativo', /suspensa/], ['lista-falhou', /credenciais/]]) {
        const m = mundo();
        try {
            /** @type {string[]} */
            const avisos = [];
            for (const dia of [28, 29, 30, 30, 31]) await verificar({ sistema: m.sistema, pasta: m.pasta, agora: () => new Date(`2026-12-${dia}T12:00:00Z`), avisar: async (_t, corpo) => { avisos.push(corpo); return true; }, vigiar: async () => resultado({ estado: 'recusado', motivo }) });
            assert.equal(avisos.length, 1);
            assert.match(avisos[0], /** @type {RegExp} */ (frase));
        } finally { m.fim(); }
    }
});

test('563, R566: abertas as inscrições, a verificação desliga-se sozinha; com o aviso por entregar, continua', async () => {
    const m = mundo();
    try {
        ativar(m.sistema);
        const correr = (/** @type {Date} */ agora, /** @type {any} */ r) => verificar({ sistema: m.sistema, pasta: m.pasta, agora: () => agora, avisar: async () => true, vigiar: async () => resultado(r) });
        guardarRetrato(antes, { pasta: m.pasta, agora: HOJE });
        await correr(HOJE, {});
        assert.ok(fs.existsSync(m.plist));
        guardarRetrato(depois, { pasta: m.pasta, agora: AMANHA });
        const abertas = new Date('2027-02-02T12:00:00Z');
        assert.equal((await correr(abertas, { alertas: [{ motivo: 'turmas-publicadas' }], guardadoMotivo: 'aviso-nao-entregue' })).terminou, false);
        assert.ok(fs.existsSync(m.plist), 'o aviso ainda não chegou');
        assert.equal((await correr(abertas, {})).terminou, true);
        assert.equal(fs.existsSync(m.plist), false);
    } finally { m.fim(); }
});

test('563: o comando mostra o estado e só muda alguma coisa com «sim»', async () => {
    const m = mundo();
    try {
        const pedir = async (/** @type {string} */ resposta, argv = /** @type {string[]} */ ([]), sistema = m.sistema) => {
            /** @type {string[]} */
            const linhas = [];
            await principal(argv, { sistema, pasta: m.pasta, escrever: l => { linhas.push(l); }, perguntar: async () => resposta });
            return linhas.join('\n');
        };
        assert.match(await pedir('não'), /inativa[\s\S]*Nada foi alterado/);
        assert.equal(fs.existsSync(m.plist), false);
        assert.match(await pedir('sim'), /A verificação diária está ativa/);
        assert.ok(fs.existsSync(m.plist));
        await pedir('');
        assert.ok(fs.existsSync(m.plist));
        assert.match(await pedir('sim'), /desativada/);
        assert.equal(fs.existsSync(m.plist), false);
        await pedir('', ['--ativar']);
        assert.ok(fs.existsSync(m.plist));
        await pedir('', ['--desativar']);
        assert.equal(fs.existsSync(m.plist), false);
        const linux = { ...m.sistema, plataforma: 'linux' };
        assert.match(await pedir('sim', [], linux), /indisponível neste computador/);
        await assert.rejects(pedir('', ['--ativar'], linux), /Não foi possível ativar/);
    } finally { m.fim(); }
});

test('563: a leitura do iA fica como ponto de partida, para uma publicação logo a seguir não passar despercebida', async () => {
    const { prepararProposta } = require('../src/autopiloto');
    const DIR = path.join(__dirname, 'fixtures', 'real');
    const ler = (/** @type {string} */ n) => fs.readFileSync(path.join(DIR, n), 'utf8');
    const paginas = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r563-'));
    try {
        await prepararProposta(/** @type {any} */ ({ pasta, agora: () => HOJE, agendadorAtivo: () => ({ ativo: false }), fonte: { lista: async () => ler('lista.html'), pagina: async (/** @type {any} */ u) => ({ html: ler(paginas[u.posicao - 1]), feed: JSON.parse(ler(paginas[u.posicao - 1].replace('.html', '-feed.json'))) }) } }));
        const { retrato: guardado } = lerUltimoRetrato({ pasta: path.join(pasta, 'retratos', 'padrao') });
        assert.deepEqual(porPublicar(guardado, HOJE).turmas, ['Princípios de Programação Procedimental', 'Tópicos de Física Moderna']);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('563: as mensagens das publicações são impessoais', () => {
    assert.equal(textoDoAviso(/** @type {any} */ ({ uc: '01000085', motivo: 'turmas-publicadas' })), 'UC 01000085: foram publicadas as turmas; corre o iA outra vez para atualizar o horário');
});
