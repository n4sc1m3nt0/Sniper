const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const ler = ficheiro => fs.readFileSync(path.join(raiz, ficheiro), 'utf8');
const inscrever = ler('src/inscrever.js');
const ciclo = ler('src/cicloDeInscricao.js'); // R366: o ciclo de rondas saiu de inscrever.js
const perfisRota = ler('src/inscricaoPorPerfis.js'); // R367: a rota dos perfis saiu de inscrever.js
const opcoesRota = ler('src/inscricaoPorOpcoes.js'); // R368: a rota das opcoes também
const nucleo = ler('src/nucleo.js');
const horarios = ler('src/horarios.js');
const estadoFonte = ler('src/estado.js');
const errosFonte = ler('src/erros.js');
const codigo = `${inscrever}\n${ciclo}\n${perfisRota}\n${opcoesRota}\n${nucleo}\n${horarios}`;
const { confirmarEventoInscrito, avaliarOpcaoReserva } = require('../src/horarios');
const { carregarEstado, guardarResultado, resultadoConcluido } = require('../src/estado');
const { classificarErro } = require('../src/erros');

function funcao(fonte, nome, seguinte) {
    const inicio = fonte.indexOf(`async function ${nome}(`);
    assert.notEqual(inicio, -1, `função ${nome} encontrada`);
    const fim = fonte.indexOf(`\nasync function ${seguinte}(`, inicio + 1);
    return fonte.slice(inicio, fim === -1 ? fonte.length : fim);
}

test('re-login verifica a sessão antes de reconstruir o caminho da lista', () => {
    const recuperar = funcao(ciclo, 'recuperarSessaoSeNecessario', 'configurarTimeoutDaPagina');
    assert.ok(recuperar.indexOf("page.url().toLowerCase().includes('login')") < recuperar.indexOf('loginAutomatico('));
    const processar = funcao(ciclo, 'processarTodasSequencialmente', 'ESTA_FUNCAO_NAO_EXISTE');
    const ronda = processar.slice(processar.indexOf('try {'));
    assert.ok(ronda.indexOf('recuperarSessaoSeNecessario(') < ronda.indexOf('garantirNaListaDeInscricoes(page, log)'));
});

test('confirma inscrição pelo feed classeHorario2, sem aceitar texto solto', () => {
    const confirmar = funcao(inscrever, 'confirmarSucesso', 'executarInscricao');
    assert.match(confirmar, /confirmarEventoInscrito/);
    assert.match(horarios, /classeHorario2/);
    assert.doesNotMatch(confirmar, /textoPagina|Confirmação fraca/);
    const eventos = [
        { uc: 'Análise Matemática I', turma: 'TP1', inscrita: false },
        { uc: 'Outra UC', turma: 'TP1', inscrita: true }
    ];
    assert.equal(confirmarEventoInscrito(eventos, 'Análise Matemática I', 'TP1'), false);
    eventos.push({ uc: 'Análise Matemática I', turma: 'TP1', inscrita: true });
    assert.equal(confirmarEventoInscrito(eventos, 'Análise Matemática I', 'TP1'), true);
});

test('guarda e recupera progresso por UC em estado.json', () => {
    assert.match(estadoFonte, /estado\.json/);
    assert.match(estadoFonte, /writeFileSync|writeFile/);
    assert.match(estadoFonte, /readFileSync|readFile/);
    const pasta = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sniper-estado-'));
    const ficheiro = path.join(pasta, 'estado.json');
    try {
        const estado = carregarEstado(ficheiro);
        guardarResultado(estado, { uc: 'Análise Matemática I', turma: 'TP2', sucesso: true }, ficheiro);
        assert.equal(resultadoConcluido(carregarEstado(ficheiro), 'Análise Matemática I'), true);
        guardarResultado(estado, { uc: 'UC simulada', turma: 'TP1', sucesso: true, simulado: true }, ficheiro);
        assert.equal(resultadoConcluido(carregarEstado(ficheiro), 'UC simulada'), false);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('valida conflitos horários antes de tentar opções de reserva', () => {
    assert.match(inscrever, /require\(['"].*horarios['"]\)/);
    const executar = funcao(opcoesRota, 'executarInscricaoPorOpcoes', 'ESTA_FUNCAO_NAO_EXISTE'); // R368: a rota das opcoes saiu de inscrever.js
    assert.match(executar, /saltarPorConflito\(/); // ronda 11: a avaliação vive numa função comum às duas rotas
    assert.ok(executar.indexOf('saltarPorConflito(') < executar.indexOf('selecionarTurma('));
    const comum = inscrever.slice(inscrever.indexOf('async function saltarPorConflito('), inscrever.indexOf('async function executarInscricao('));
    assert.match(comum, /avaliarOpcaoReserva\(/);
    const minuto = (dia, hora) => Date.UTC(2026, 10, dia, hora) / 60000;
    const eventos = [
        { uc: 'Análise Matemática I', turma: 'TP2', inscrita: false, titulo: 'AM1TP2', inicio: minuto(23, 10), fim: minuto(23, 12), inicioStr: '2026-11-23 10:00', fimStr: '2026-11-23 12:00' },
        { uc: 'Outra UC', turma: 'TP1', inscrita: true, titulo: 'OUCTP1', inicio: minuto(23, 11), fim: minuto(23, 13), inicioStr: '2026-11-23 11:00', fimStr: '2026-11-23 13:00' }
    ];
    assert.equal(avaliarOpcaoReserva(eventos, 'Análise Matemática I', 'TP2', 0, 'saltar').saltar, false);
    assert.equal(avaliarOpcaoReserva(eventos, 'Análise Matemática I', 'TP2', 1, 'saltar').saltar, true);
    assert.equal(avaliarOpcaoReserva(eventos, 'Análise Matemática I', 'TP2', 1, 'avisar').conflitos.length, 1);
    assert.equal(avaliarOpcaoReserva(eventos, 'Análise Matemática I', 'TP2', 1, 'ignorar').conflitos.length, 0);
});

test('classifica erros em vez de registar todos como erro genérico', () => {
    assert.match(inscrever, /classificarErro\(err\)/);
    assert.doesNotMatch(inscrever, /ultimoMotivo\.set\(nome, `erro: \$\{err\.message\}`\)/);
    assert.match(errosFonte, /status === 503/);
    assert.equal(classificarErro({ status: 503 }), 'servico_indisponivel');
    assert.equal(classificarErro({ status: 500, mensagens: ['Ocorreu um erro ao processar a inscrição.'] }), 'erro_servidor');
    assert.equal(classificarErro('A vaga desta turma esgotou.'), 'vaga_esgotada');
    assert.equal(classificarErro('Conflito de horário com outra UC.'), 'conflito_horario');
    assert.equal(classificarErro(new Error('Navigation timeout of 30000ms exceeded')), 'timeout');
    assert.equal(classificarErro(new Error('net::ERR_CONNECTION_RESET')), 'erro_rede');
});
