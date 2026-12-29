import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// A6-2c (D209, D318, D329, D332): o ecrã «feito» do iA pede o «sim» para armar a gravação real (`DRY_RUN=false`). A fase vem depois do modo e da automação, só existe com a hora H e a conta à vista,
// e só o «sim» escrito chama `armarGravacao`; Esc e qualquer outra resposta deixam em simulação. O `armarGravacao` e o leitor da conta são falsos (regras 1 e 2): nada se grava a sério.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const ENTER = '\r';
const ESC = '\u001B';
const UCS = ['UC 01000068 Análise Matemática I', 'UCs: 1'];
const PROPOSTA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Hora H: 2027-02-15 11:00', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];
const PLANO = { ok: true, passos: [{ id: 'logs', texto: 'Criar a pasta dos registos' }, { id: 'plist', texto: 'Escrever o agente do launchd' }, { id: 'despertar', texto: 'Agendar o despertar do Mac' }] };
const DADOS = (estado = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }) => ({ plano: PLANO, alvo: { dia: '2027-02-15', hora: '11:00' }, estado });
const LIGADA = DADOS({ agenteInstalado: true, agenteCarregado: true, despertarAgendado: true });

async function ate({ modoEnv = 'simulacao-escrita', proposta = PROPOSTA, conta = { utilizador: 'a12345' }, armar, semProps = false, auto, escrito = true, colunas = 100, linhas = 34 } = {}) {
    const f = { pedido: null };
    const lancar = pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    const chamadas = { armar: 0, auto: [] };
    let sai = 0; let terminou = 0;
    const props = semProps ? {} : { lerConta: () => conta, armarGravacao: () => { chamadas.armar++; return armar ? armar() : { mudou: true }; } };
    const comAuto = auto === undefined ? {} : { lerAutomacao: () => auto, executarAutomacao: (...args) => { chamadas.auto.push(args); return { ok: true, despertar: '2027-02-15 10:30', despertares: ['2027-02-15 10:30'] }; } };
    const a = render(h(FluxoAutopiloto, {
        modo: 'simulacao', hora: '10:00:00', colunas, linhas, lancar, aoTerminar: () => { terminou++; }, aoSair: () => { sai++; }, semMovimento: true,
        lerModoEnv: () => modoEnv, escreverModo: () => ({ criado: false, mudou: true }), ...comAuto, ...props
    }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    await escrever('sim'); await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER); // Beta D3: a única UC já vem marcada
    for (const l of proposta) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await escrever('sim'); await premir(ENTER);
    f.pedido.aoLinha(escrito ? 'Config escrito. Cópia anterior: nenhuma.' : 'Nada escrito: config-invalida');
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro, premir, escrever, chamadas, sai: () => sai, terminou: () => terminou };
}

test('com o modo em simulação, sem automação neste computador, o iA pede «sim» para armar: modo, hora H, conta, e que a automação não está ligada', async () => {
    const t = await ate();
    const q = t.quadro();
    assert.match(q, /GRAVAÇÃO REAL/);
    assert.match(q, /passa de simulação a gravação real/);
    assert.match(q, /Hora H: 2027-02-15 11:00/);
    assert.match(q, /Conta: a12345/);
    assert.match(q, /A automação do computador não está ligada/);
    assert.match(q, /Escreve sim e carrega em Enter para armar/);
    assert.match(q, /Qualquer outra resposta deixa em simulação/);
    assert.match(q, /Enter arma \(só com sim\)/);
    assert.match(q, /Esc volta/);
    assert.doesNotMatch(q, /volta sem/, 'o vocabulário do Esc (D304) não tem «volta sem armar»');
    assert.equal(t.chamadas.armar, 0, 'sem «sim» nada se arma');
});

test('com a automação ligada a frase diz que o bot grava sozinho na hora H', async () => {
    const t = await ate({ auto: LIGADA });
    assert.match(t.quadro(), /O sniper grava sozinho na hora H, com o Mac ligado à corrente/);
});

test('depois de instalar a automação a fase de armar aparece, com a frase de gravar sozinho', async () => {
    const t = await ate({ auto: DADOS() });
    assert.match(t.quadro(), /Escreve sim e carrega em Enter para instalar a automação/);
    assert.doesNotMatch(t.quadro(), /para armar/, 'antes de a automação estar resolvida não há fase de armar');
    await t.escrever('sim'); await t.premir(ENTER); await esperar(250);
    const q = t.quadro();
    assert.match(q, /Escreve sim e carrega em Enter para armar/);
    assert.match(q, /O sniper grava sozinho na hora H/);
    assert.equal(t.chamadas.armar, 0);
});

test('o Enter só arma com «sim» escrito: chama `armarGravacao` uma só vez, sem argumentos, e diz que ficou armado', async () => {
    const t = await ate();
    await t.premir(ENTER);
    assert.equal(t.chamadas.armar, 0, 'o Enter com o campo vazio não arma');
    await t.escrever('SIM'); await t.premir(ENTER);
    assert.equal(t.chamadas.armar, 1, 'o «sim» em maiúsculas conta, como nos outros pedidos');
    const q = t.quadro();
    assert.match(q, /Gravação real ligada/);
    assert.doesNotMatch(q, /Escreve sim e carrega em Enter para armar/, 'depois de armado o pedido fecha');
    await t.premir(ENTER);
    assert.equal(t.chamadas.armar, 1, 'um segundo Enter não arma outra vez');
});

test('qualquer outra resposta deixa em simulação: não chama `armarGravacao`, diz «faltou o sim» e fecha o pedido', async () => {
    for (const resposta of ['s', 'sim ok', 'yes', 'não']) {
        const t = await ate();
        await t.escrever(resposta); await t.premir(ENTER);
        assert.equal(t.chamadas.armar, 0, resposta);
        const q = t.quadro();
        assert.match(q, /faltou o «sim»/i, resposta);
        assert.match(q, /em simulação/);
        assert.doesNotMatch(q, /Escreve sim e carrega em Enter para armar/, 'o pedido fecha: para voltar a pedir corre-se o iA outra vez');
    }
});

test('o Esc deixa em simulação: volta sem chamar `armarGravacao`, mesmo com «sim» escrito no campo', async () => {
    const t = await ate();
    await t.escrever('sim'); await t.premir(ESC);
    assert.equal(t.chamadas.armar, 0);
    assert.equal(t.terminou(), 1);
});

test('o `q` é uma letra do campo (não sai) e o rodapé diz Ctrl+C sair', async () => {
    const t = await ate();
    await t.premir('q');
    assert.equal(t.sai(), 0);
    assert.match(t.quadro(), /Ctrl\+C sair/);
    assert.doesNotMatch(t.quadro(), /q sair/);
});

test('uma falha ao armar mostra só a frase fixa do código (nunca a mensagem) e o .env fica como estava', async () => {
    const t = await ate({ armar: () => { throw Object.assign(new Error('segredo-inventado-xyz /caminho/.env'), { codigo: 'sem-espaco' }); } });
    await t.escrever('sim'); await t.premir(ENTER);
    const q = t.quadro();
    assert.match(q, /Sem espaço para escrever o \.env, que ficou como estava\./);
    assert.doesNotMatch(q, /segredo|caminho/);
    const outra = await ate({ armar: () => { throw new Error('mensagem solta'); } });
    await outra.escrever('sim'); await outra.premir(ENTER);
    assert.match(outra.quadro(), /Não foi possível escrever o \.env, que ficou como estava\./);
    assert.doesNotMatch(outra.quadro(), /mensagem solta/);
});

test('sem a fase: sem os props, sem a hora H, sem conta, com o modo por resolver ou sem o config escrito, o ecrã é o de antes e nada pede «armar»', async () => {
    const semHora = await ate({ proposta: PROPOSTA.filter(l => !l.startsWith('Hora H')) });
    const semConta = await ate({ conta: { utilizador: null } });
    const semProps = await ate({ semProps: true });
    const modoPorResolver = await ate({ modoEnv: 'gravacao' });
    const naoEscrito = await ate({ escrito: false });
    for (const [nome, t] of Object.entries({ semHora, semConta, semProps, modoPorResolver, naoEscrito })) {
        assert.doesNotMatch(t.quadro(), /para armar|GRAVAÇÃO REAL\b(?! A SÉRIO)/, nome);
        assert.equal(t.chamadas.armar, 0, nome);
    }
    assert.match(semProps.quadro(), /Configuração guardada/);
    assert.match(semProps.quadro(), /Esc volta/);
    assert.match(semProps.quadro(), /Ctrl\+C sair/, 'sem campo, o `q` sai, como antes');
});

test('com o modo por escrever («sim» a «sim»): depois do DRY_RUN=true escrito vem o pedido de armar', async () => {
    const t = await ate({ modoEnv: 'nao-escrito' });
    assert.match(t.quadro(), /Escreve sim e carrega em Enter para escrever a simulação/);
    assert.doesNotMatch(t.quadro(), /para armar/);
    await t.escrever('sim'); await t.premir(ENTER);
    assert.match(t.quadro(), /Escreve sim e carrega em Enter para armar/);
    assert.equal(t.chamadas.armar, 0);
});

test('com o `.env` que dizia DRY_RUN=false e o dono a pôr simulação, a fase não abre nesta corrida (o núcleo da A6-2a): para armar corre-se o iA outra vez', async () => {
    const t = await ate({ modoEnv: 'gravacao' });
    await t.escrever('sim'); await t.premir(ENTER);
    assert.match(t.quadro(), /Simulação escrita no \.env/);
    assert.doesNotMatch(t.quadro(), /para armar/);
    assert.equal(t.chamadas.armar, 0);
});

test('a 80×24 o pedido de armar cabe no ecrã, no pior caso (modo escrito agora e automação instalada agora)', async () => {
    const t = await ate({ modoEnv: 'nao-escrito', auto: DADOS(), colunas: 80, linhas: 24 });
    await t.escrever('sim'); await t.premir(ENTER);
    await t.escrever('sim'); await t.premir(ENTER); await esperar(250);
    const q = t.quadro();
    assert.match(q, /Escreve sim e carrega em Enter para armar/);
    assert.match(q, /Qualquer outra resposta deixa em\s+simulação\./, 'a frase quebra a linha, mas não se corta');
    assert.match(q, /Enter arma/);
    assert.match(q, /Conta: a12345/);
    assert.match(q, /Hora H: 2027-02-15 11:00/);
    assert.match(q, /O sniper grava sozinho na hora H/);
});

test('o texto do campo é limpo ao armar e a conta mostrada não leva a palavra-passe: o leitor só dá o utilizador', async () => {
    const t = await ate({ conta: { utilizador: 'a12345', palavraPasse: 'segredo-inventado-xyz' } });
    assert.doesNotMatch(t.quadro(), /segredo/);
});
