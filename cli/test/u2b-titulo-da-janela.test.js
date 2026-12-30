// R200, U2b (D196, F21 da auditoria da R188): o título da janela e do separador do terminal diz «sniper - <Ecrã>» e acompanha o ecrã em que se está.
// O texto vem só do quadro `src/mapa-ecras.js` (uma fonte, nunca ficheiros nem dados); em gravação real acrescenta « · GRAVAÇÃO REAL»;
// escreve-se com `ESC ] 0 ; texto BEL`; à saída repõe-se o título guardado com `CSI 22;0t` ao arrancar e `CSI 23;0t` ao sair.
// O que NÃO se viu: o Terminal.app a mostrar e a repor o título (G-12, do dono).
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';

const { MAPA_DE_ECRAS } = await import('../src/mapa-ecras.js');
const { tituloDaJanela, sequenciaDoTitulo, GUARDAR_TITULO, REPOR_TITULO } = await import('../src/titulo-janela.js');
const { App, DESATIVAR_RATO } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { executar } = await import('../src/entrada.js');

const pausa = ms => new Promise(r => setTimeout(r, ms));
const SEM_CONTROLO = /^[^\u0000-\u001F\u007F-\u009F]+$/u;

test('D196: cada ecrã do quadro tem o título «sniper - <nome>»; o estado (ecra null) é «sniper - Estado»', () => {
    assert.equal(tituloDaJanela({ ecra: null, modo: 'simulacao' }), 'sniper - Estado');
    const esperados = { ajuda: 'Ajuda', detalhes: 'Detalhes', paleta: 'Paleta', comando: 'Comando', turmas: 'Turmas', configurar: 'Configurar', ensaio: 'Ensaio', autopiloto: 'iA', automacao: 'Automação', 'dia-d': 'Dia D', resultado: 'Resultado', vagas: 'Caça às vagas', configuracoes: 'Configurações', 'depois-da-hora-h': 'Vagas depois da hora H', limpeza: 'Limpar configurações', credenciais: 'Credenciais', 'boas-vindas': 'Boas-vindas', arranque: 'Arranque' };
    assert.equal(MAPA_DE_ECRAS.length, Object.keys(esperados).length + 1, 'um ecrã novo no quadro tem de entrar aqui com o seu título');
    for (const e of MAPA_DE_ECRAS) {
        assert.ok(e.nome && e.nome.trim(), `${e.ecra}: o quadro não dá nome ao ecrã, por isso não há título`);
        assert.equal(tituloDaJanela({ ecra: e.ecra, modo: 'simulacao' }), `sniper - ${e.nome}`);
        if (e.ecra) assert.equal(e.nome, esperados[e.ecra], `${e.ecra}: o nome do título mudou`);
    }
});

test('D196: em gravação real o título acrescenta « · GRAVAÇÃO REAL»; em simulação não acrescenta nada; na dúvida mostra o perigo', () => {
    assert.equal(tituloDaJanela({ ecra: 'turmas', modo: 'gravacao' }), 'sniper - Turmas · GRAVAÇÃO REAL');
    assert.equal(tituloDaJanela({ ecra: null, modo: 'gravacao' }), 'sniper - Estado · GRAVAÇÃO REAL');
    assert.equal(tituloDaJanela({ ecra: null, modo: 'simulacao' }), 'sniper - Estado');
    for (const modo of [undefined, null, '', 'outro', 'SIMULAÇÃO']) assert.match(tituloDaJanela({ ecra: null, modo }), / · GRAVAÇÃO REAL$/, `modo ${String(modo)}`);
});

test('D196: o texto vem só da tabela — um ecrã desconhecido ou com escapes nunca é escrito no título', () => {
    for (const ecra of ['\u001B]0;mau\u0007', 'nao-existe', '__proto__', 'constructor', 42, {}]) {
        assert.equal(tituloDaJanela({ ecra, modo: 'simulacao' }), 'sniper', `ecra ${JSON.stringify(ecra)}`);
    }
    for (const e of MAPA_DE_ECRAS) for (const modo of ['simulacao', 'gravacao']) {
        assert.match(tituloDaJanela({ ecra: e.ecra, modo }), SEM_CONTROLO, `${e.ecra}/${modo}: o título leva um carácter de controlo`);
    }
});

test('D196: a sequência é ESC ] 0 ; texto BEL (janela e separador); guardar e repor são CSI 22;0t e CSI 23;0t; um texto com controlos nunca passa', () => {
    assert.equal(sequenciaDoTitulo('sniper - Estado'), '\u001B]0;sniper - Estado\u0007');
    assert.equal(GUARDAR_TITULO, '\u001B[22;0t');
    assert.equal(REPOR_TITULO, '\u001B[23;0t');
    const suja = sequenciaDoTitulo('sniper\u0007\u001B]0;mau\u001B\\ - x');
    assert.equal(suja.slice(2, -1).match(/[\u0000-\u001F\u007F-\u009F]/gu), null, 'só o ESC ] e o BEL das pontas são controlos');
    assert.ok(suja.startsWith('\u001B]0;') && suja.endsWith('\u0007'));
});

test('D196: o App escreve o título quando o ecrã muda (estado, ajuda, detalhes, paleta, turmas) e volta ao do estado ao fechar', async () => {
    const titulos = [];
    const titulo = { definir: t => titulos.push(t) };
    const lerTurmas = () => { throw new Error('sem proposta'); }; // a proposta ilegível já é tratada pelo ecrã das turmas
    const { stdin, unmount } = render(h(App, { titulo, lerTurmas, escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }) }));
    assert.deepEqual(titulos, ['sniper - Estado'], 'ao montar, o título do estado');
    for (const [tecla, esperado] of [['?', 'sniper - Ajuda'], ['?', 'sniper - Estado'], ['d', 'sniper - Detalhes'], ['d', 'sniper - Estado'], ['/', 'sniper - Paleta'], ['\u001B', 'sniper - Estado'], ['c', 'sniper - Configurações'], ['\u001B[B', 'sniper - Configurações'], ['\u001B[B', 'sniper - Configurações'], ['\u001B[B', 'sniper - Configurações'], ['\r', 'sniper - Turmas']]) {
        stdin.write(tecla);
        await pausa(40);
        assert.equal(titulos.at(-1), esperado, `depois de «${tecla === '\u001B' ? 'Esc' : tecla}»`);
    }
    stdin.write('\u001B');
    await pausa(40);
    assert.equal(titulos.at(-1), 'sniper - Configurações', 'o Esc nas turmas volta às Configurações (R325)');
    stdin.write('\u001B');
    await pausa(40);
    assert.equal(titulos.at(-1), 'sniper - Estado', 'e o seguinte ao estado');
    unmount();
});

test('D196: o título acompanha o modo — o estado em gravação real leva « · GRAVAÇÃO REAL» e a simulação não', async () => {
    const titulos = [];
    const { stdin, unmount } = render(h(App, { titulo: { definir: t => titulos.push(t) } })); // sem `ler`: os estados fixos do modelo, ← → mudam de estado
    const modos = ESTADOS_DEMO.map(e => e.modo);
    assert.ok(modos.includes('gravacao') && modos.includes('simulacao'), 'o modelo tem os dois modos');
    const vistos = new Set([titulos.at(-1)]);
    for (let i = 1; i < ESTADOS_DEMO.length; i++) {
        stdin.write('\u001B[C');
        await pausa(40);
        vistos.add(titulos.at(-1));
        assert.equal(titulos.at(-1), tituloDaJanela({ ecra: null, modo: modos[i] }), `estado ${ESTADOS_DEMO[i].id}`);
    }
    assert.deepEqual([...vistos].sort(), ['sniper - Estado', 'sniper - Estado · GRAVAÇÃO REAL']);
    unmount();
});

test('D196: no primeiro arranque o título é o das boas-vindas e depois o do arranque', async () => {
    const titulos = [];
    const { stdin, unmount } = render(h(App, { titulo: { definir: t => titulos.push(t) }, arranque: { existe: true, utilizador: true, palavraPasse: true }, boasVindas: { turmasPorEscolher: 0 } }));
    assert.equal(titulos.at(-1), 'sniper - Boas-vindas');
    assert.equal(titulos.at(-1), 'sniper - Boas-vindas');
    for (let i = 0; i < 4; i++) { stdin.write('\r'); await pausa(40); } // R326 (U14a): quatro páginas
    assert.equal(titulos.at(-1), 'sniper - Arranque');
    unmount();
});

test('D196: sem a propriedade `titulo` o App não toca no terminal e não falha', () => {
    const { unmount } = render(h(App, {}));
    unmount();
});

const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function correr({ argv = [], renderizar, stdoutTty = true, sinais = new EventEmitter() } = {}) {
    const escrito = [];
    const stdout = stdoutTty ? tty() : Object.assign(tty(), { isTTY: false });
    stdout.write = t => { escrito.push(String(t)); return true; };
    const stderr = tty();
    stderr.write = () => true;
    const eventos = [];
    const propsDoApp = [];
    const codigo = await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout, stderr, sinais,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        renderizar: renderizar ?? (() => { eventos.push(`renderizar@${escrito.length}`); return { waitUntilExit: async () => {}, unmount() {} }; }),
        criarElementoDaApp: props => { propsDoApp.push(props); return null; }
    });
    return { codigo, escrito, eventos, propsDoApp, tudo: () => escrito.join('') };
}

test('D196: a entrada guarda o título antes de desenhar, dá ao ecrã um `titulo.definir` que escreve no stdout e repõe-no à saída (depois de desligar o rato)', async () => {
    const r = await correr();
    assert.equal(typeof r.propsDoApp[0].titulo.definir, 'function');
    assert.equal(r.escrito.indexOf(GUARDAR_TITULO), 0, 'o título guarda-se antes de qualquer outra escrita e antes de desenhar');
    assert.ok(r.escrito.length > 0 && r.eventos[0] === `renderizar@${r.escrito.indexOf(GUARDAR_TITULO) + 1}`, 'o guardar é escrito antes do render');
    assert.equal(r.escrito.filter(t => t === GUARDAR_TITULO).length, 1);
    assert.equal(r.escrito.filter(t => t === REPOR_TITULO).length, 1);
    assert.ok(r.escrito.lastIndexOf(REPOR_TITULO) > r.escrito.lastIndexOf(DESATIVAR_RATO), 'repõe-se no mesmo sítio e depois do rato');
    r.propsDoApp[0].titulo.definir('sniper - Estado');
    assert.ok(r.tudo().includes('\u001B]0;sniper - Estado\u0007'), 'titulo.definir escreve a sequência do título no stdout');
});

test('D196: o título repõe-se mesmo quando o ecrã falha e quando chega um sinal', async () => {
    const comErro = await correr({ renderizar: () => { throw new Error('falhou a desenhar'); } });
    assert.equal(comErro.codigo, 1);
    assert.ok(comErro.tudo().includes(GUARDAR_TITULO) && comErro.tudo().includes(REPOR_TITULO), 'guardado e reposto com erro');
    const sinais = new EventEmitter();
    const porSinal = await correr({ sinais, renderizar: () => ({ waitUntilExit: () => new Promise(res => { sinais.once('SIGTERM', () => setImmediate(res)); sinais.emit('SIGTERM'); }), unmount() {} }) });
    assert.equal(porSinal.codigo, 143);
    assert.ok(porSinal.tudo().includes(REPOR_TITULO), 'reposto com SIGTERM');
});

test('D196: sem terminal interativo, ou com argumentos inválidos, a CLI não escreve título nenhum', async () => {
    const semTty = await correr({ stdoutTty: false });
    assert.ok(!semTty.tudo().includes('\u001B]') && !semTty.tudo().includes(GUARDAR_TITULO) && !semTty.tudo().includes(REPOR_TITULO), 'o texto simples não leva escapes');
    assert.equal(semTty.propsDoApp.length, 0);
    const mau = await correr({ argv: ['--nao-existe'] });
    assert.equal(mau.codigo, 2);
    assert.ok(!mau.tudo().includes(GUARDAR_TITULO) && !mau.tudo().includes(REPOR_TITULO));
});
