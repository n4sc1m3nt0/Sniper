import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Beta D4 (decisão 21 da R440, U5): quando a proposta não traz a hora H (a lista ainda não tem datas), o iA pede-a num campo validado e
// grava-a com o «sim» da proposta (`--aplicar --hora-h …`). Quando a lista a traz, não pergunta. O lançador é um falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDoAplicar } = await import('../src/autopiloto.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const UCS = ['UC 01000068 Análise Matemática I', 'UCs: 1'];
const SEM_DATA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];
const IGUAL = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF igual'];
const COM_DATA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Hora H: 2027-02-05 09:00', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];

async function ateProposta(proposta = SEM_DATA, { colunas = 100, linhas = 30 } = {}) {
    const f = { pedido: null, lancamentos: 0 };
    const lancar = pedido => { f.lancamentos++; f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    let terminou = 0;
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas, linhas, lancar, aoTerminar: () => { terminou++; }, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    await escrever('sim'); await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER);
    for (const l of proposta) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro: () => semCor(a.lastFrame()), premir, escrever, f, terminou: () => terminou };
}

test('D4: sem a hora H na proposta, o iA pede-a antes do «sim»; uma resposta má diz porquê e não avança', async () => {
    const t = await ateProposta();
    let q = t.quadro();
    assert.match(q, /A lista ainda não diz quando abrem as inscrições/);
    assert.match(q, /AAAA-MM-DD HH:MM/);
    assert.doesNotMatch(q, /Escreve sim/);
    assert.match(q, /Enter segue/);
    await t.escrever('amanha'); await t.premir(ENTER);
    q = t.quadro();
    assert.match(q, /A hora H escreve-se AAAA-MM-DD HH:MM/);
    assert.doesNotMatch(q, /Escreve sim/);
    await t.escrever('2020-01-01 10:00'); await t.premir(ENTER);
    assert.match(t.quadro(), /já passou/);
    assert.equal(t.f.lancamentos, 2);
});

test('D4: uma hora H válida fica à vista e vai com o «sim»: `--aplicar --hora-h …`', async () => {
    const t = await ateProposta();
    await t.escrever('2099-02-03 10:00'); await t.premir(ENTER);
    const q = t.quadro();
    assert.match(q, /Hora H: 2099-02-03 10:00 \(escrita por ti\)/);
    assert.match(q, /Escreve sim e carrega em Enter para guardar a configuração/);
    await t.escrever('sim'); await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 3);
    assert.deepEqual(t.f.pedido.argumentos, ['--aplicar', '--hora-h', '2099-02-03 10:00']);
});

test('D4: Enter vazio deixa a hora H como está: o «sim» lança só `--aplicar`', async () => {
    const t = await ateProposta();
    await t.premir(ENTER);
    assert.doesNotMatch(t.quadro(), /A lista ainda não diz/);
    await t.escrever('sim'); await t.premir(ENTER);
    assert.deepEqual(t.f.pedido.argumentos, ['--aplicar']);
});

test('D4: com a hora H da lista não pergunta nada', async () => {
    const t = await ateProposta(COM_DATA);
    const q = t.quadro();
    assert.doesNotMatch(q, /A lista ainda não diz/);
    assert.match(q, /Hora H: 2027-02-05 09:00/);
    assert.match(q, /Escreve sim/);
});

test('D4: a proposta igual à configuração com uma hora H nova passa a ter o «sim» (só a hora muda); sem hora H nova, nada a escrever', async () => {
    const t = await ateProposta(IGUAL);
    await t.escrever('2099-02-03 10:00'); await t.premir(ENTER);
    assert.match(t.quadro(), /Escreve sim/);
    await t.escrever('sim'); await t.premir(ENTER);
    assert.deepEqual(t.f.pedido.argumentos, ['--aplicar', '--hora-h', '2099-02-03 10:00']);
    const u = await ateProposta(IGUAL);
    await u.premir(ENTER);
    assert.match(u.quadro(), /já tem isto: nada a escrever/);
    assert.doesNotMatch(u.quadro(), /Escreve sim/);
});

test('D4: no campo da hora H o Esc volta e o q é uma letra (não sai)', async () => {
    const t = await ateProposta();
    await t.premir('q');
    assert.match(t.quadro(), /▏/);
    assert.equal(t.terminou(), 0);
    await t.premir(ESC); // R571: volta às respostas, sem sair do iA
    assert.match(t.quadro(), /As tuas preferências/);
    assert.equal(t.terminou(), 0);
    assert.equal(t.f.lancamentos, 2);
});

test('D4: o resultado do --aplicar diz a hora H que o núcleo escreveu (é essa que o armar usa)', () => {
    assert.equal(resumoDoAplicar(['Config escrito. Cópia anterior: nenhuma.', 'Hora H escrita: 2099-02-03 10:00.']).horaH, '2099-02-03 10:00');
    assert.equal(resumoDoAplicar(['Config escrito. Cópia anterior: nenhuma.']).horaH, null);
});

test('D4: o pedido da hora H cabe em 80×24', async () => {
    const t = await ateProposta(SEM_DATA, { colunas: 80, linhas: 24 });
    const q = t.quadro();
    assert.match(q, /A lista ainda não diz/);
    assert.match(q, /Hora H \(AAAA-MM-DD HH:MM/);
    assert.ok(q.split('\n').length <= 24);
});

test('D4: as Configurações dizem que o iA muda a hora H só quando o iA existe; sem ele, à mão', async () => {
    const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
    const CRED = { utilizador: true, palavraPasse: true };
    const config = extra => semCor(render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '', credenciais: CRED, cursor: 2, colunas: 100, linhas: 30, ...extra })).lastFrame()).split('\n').map(l => [...l].slice(2, 48).join('').trim()).join(' ').replace(/\s+/g, ' ');
    assert.match(config({ comAutopiloto: true }), /O modo e a hora H mudam-se no iA/);
    assert.match(config({}), /O modo, o dia e a hora mudam-se à mão/);
    assert.doesNotMatch(config({}), /\biA\b/);
});
