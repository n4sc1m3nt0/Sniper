import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createElement as h } from 'react';

// A6-2d (D209, D318, D334): o resultado completo de armar (aviso de que grava a sério, Mac ligado à corrente, como voltar à simulação), a troca dos textos que diziam que gravar a sério
// não é com o autopiloto, a ajuda `?` e o README. Um teste falha se as frases antigas voltarem. Tudo falso (regras 1 e 2): nada se grava a sério.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { textoDaAjudaDoEcra } = await import('../src/ecra-ajuda.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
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
    f.pedido.aoLinha(escrito ? 'Config escrito. Cópia anterior: nenhuma.' : 'Não escrevi: config-invalida');
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro, premir, escrever, chamadas, sai: () => sai, terminou: () => terminou };
}


async function armado(opcoes = {}) {
    const t = await ate(opcoes);
    await t.escrever('sim'); await t.premir(ENTER);
    return t;
}

test('armado com a automação ligada: diz que grava a sério na hora H, que o iA não grava, o Mac à corrente e como voltar à simulação', async () => {
    const t = await armado({ auto: LIGADA });
    const q = t.quadro();
    assert.match(q, /Gravação real escrita no \.env/);
    assert.match(q, /Agora é a sério: na hora H o bot inscreve e grava na tua conta\. O iA não grava nada/);
    assert.match(q, /Mac ligado à corrente e com a tampa aberta até à hora H/);
    assert.match(q, /Para voltar à simulação: corre o iA outra vez e responde «sim» à fase do modo/);
    assert.doesNotMatch(q, /npm run agendar/);
    assert.doesNotMatch(q, /Escreve sim e carrega em Enter/, 'o pedido fechou');
    assert.match(q, /Esc volta/);
    assert.match(q, /q sair/);
});

// R466: este caso só existe sem a automação oferecida (fora do macOS, ou sem alvo válido); o agendador só corre no macOS (hostGuard), por isso a frase já
// não manda correr o `npm run agendar` e aponta para o guia do dia D (Configurações › Automação), que manda arrancar a inscrição à mão.
test('armado sem a automação: não manda correr o agendador, diz onde está o guia do dia D, sem prometer o Mac acordado', async () => {
    const t = await armado();
    const q = t.quadro().replace(/\s+/gu, ' ');
    assert.match(q, /Agora é a sério/);
    assert.doesNotMatch(q, /npm run agendar/);
    assert.match(q, /Configurações › Automação/);
    assert.doesNotMatch(q, /tampa aberta/);
    assert.match(q, /Para voltar à simulação/);
});

test('o resultado cabe em 80×24', async () => {
    const t = await armado({ auto: LIGADA, colunas: 80, linhas: 24 });
    const q = t.quadro();
    assert.match(q, /Para voltar à simulação: corre o iA outra vez/);
    assert.match(q, /Esc volta/);
});

test('o «já estava» e as falhas não trazem o aviso de que agora é a sério: nada mudou', async () => {
    const ja = await armado({ armar: () => ({ mudou: false }) });
    assert.match(ja.quadro(), /O \.env já estava em gravação real: não escrevi nada/);
    assert.doesNotMatch(ja.quadro(), /Agora é a sério/);
    const falha = await armado({ armar: () => { throw Object.assign(new Error('x'), { codigo: 'sem-espaco' }); } });
    assert.match(falha.quadro(), /O \.env ficou como estava/);
    assert.doesNotMatch(falha.quadro(), /Agora é a sério|Para voltar à simulação/);
    const recusa = await ate();
    await recusa.escrever('talvez'); await recusa.premir(ENTER);
    assert.doesNotMatch(recusa.quadro(), /Agora é a sério/);
});

test('os textos antigos saíram: o iA já pode armar, e diz-o (modo a gravar, modo escrito, aviso)', async () => {
    const t = await ate({ modoEnv: 'gravacao' });
    const q = t.quadro();
    assert.match(q, /GRAVARIA A SÉRIO/);
    assert.doesNotMatch(q, /só o pode pôr em simulação/);
    await t.escrever('sim'); await t.premir(ENTER);
    assert.match(t.quadro(), /Simulação escrita no \.env/);
    assert.doesNotMatch(t.quadro(), /não é com o autopiloto|não é com o iA/);
    assert.match(t.quadro().replace(/\s+/g, ' '), /Para gravar a sério, corre o iA outra vez: arma-o com um «sim» próprio/, 'a frase quebra a linha, mas não se corta');
});

test('o aviso do iA conta que também se arma a gravação real, com «sim» próprio', async () => {
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 34, lancar: () => ({ cancelar() {}, pid: 1 }), aoTerminar() {}, semMovimento: true }));
    a.stdin.write('d'); // C5.5g-2b: o texto longo do aviso está em «mais detalhes» (o campo está vazio)
    await new Promise(r => setTimeout(r, 40));
    const q = semCor(a.lastFrame());
    assert.match(q, /cada escrita.*config\.json.*\.env.*automação.*gravação real.*«sim» próprio/s);
    assert.match(q, /só escreve o auth\.json da sessão/);
});

test('a ajuda `?` diz que o iA arma a gravação real, numa só linha (a 80×24 não se corta); a frase da gravação real fica como estava', async () => {
    assert.equal(textoDaAjudaDoEcra('simulacao'), 'Em SIMULAÇÃO nada é gravado. O iA arma a gravação real.');
    assert.equal(textoDaAjudaDoEcra('gravacao'), 'Em GRAVAÇÃO REAL as inscrições ficam gravadas na tua conta.');
    const { EcraAjuda } = await import('../src/ecra-ajuda.js');
    for (const [colunas, linhas] of [[80, 24], [100, 30]]) {
        const a = render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas, linhas, comRato: true }));
        await esperar();
        const q = semCor(a.lastFrame());
        assert.match(q, /Em SIMULAÇÃO nada é gravado\. O iA arma a gravação real\./, `${colunas}x${linhas}`);
        assert.doesNotMatch(q, /gravação real…/, 'não se corta');
        a.unmount();
    }
});

test('o README conta que o iA arma a gravação real só com «sim» próprio e que nunca grava uma inscrição', () => {
    const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
    assert.match(readme, /O iA pode armar a gravação real[^\n]*«sim» próprio/);
    assert.match(readme, /O iA nunca grava uma inscrição/);
});

test('nenhum texto da CLI nem o README volta a dizer que gravar a sério não é com o autopiloto', () => {
    const ficheiros = [...readdirSync(new URL('../src/', import.meta.url)).filter(n => n.endsWith('.js')).map(n => new URL(`../src/${n}`, import.meta.url)), new URL('../../README.md', import.meta.url)];
    for (const f of ficheiros) {
        const texto = readFileSync(f, 'utf8');
        assert.doesNotMatch(texto, /não é com o autopiloto|só o pode pôr em simulação|Passar a gravar a sério não é/i, f.pathname);
    }
});
