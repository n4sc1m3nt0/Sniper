import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R559 (D487): a demonstração do site tem de dizer o que a CLI diz. Cada ecrã do motor (`site/src/demonstracao/motor.mjs`) compara-se com o
// componente verdadeiro, no mesmo passo e com os mesmos dados: um texto que mude na CLI e não na demonstração põe isto vermelho.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraBoasVindas, EcraArranque } = await import('../src/ecra-arranque.js');
const { EcraCredenciais } = await import('../src/ecra-credenciais.js');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { EcraEstado } = await import('../src/app.js');
const { ASPETO } = await import('../src/aspeto.js');
const { temAlgarismos } = await import('./ajudas/paineis.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');

const algumaCor = async (quadro, conta) => (await Promise.all([ASPETO.texto, ASPETO.aviso, ASPETO.sucesso].map(cor => temAlgarismos(quadro, conta, cor)))).some(Boolean);
const TAMANHO = { colunas: 99, linhas: 46 }; // abaixo das 100 colunas o ecrã tem uma coluna só, como na demonstração
const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
const limpo = t => t.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '').replace(/[─━│▏▌]/gu, ' ').replace(/\s+/gu, ' ').trim();
const passarTudo = e => { while (motor.espera(e) !== null) e = motor.passar(e); return e; };
const teclar = (e, ...teclas) => teclas.reduce((a, t) => motor.tecla(a, t), e);

/** Cada linha e cada tecla da demonstração estão no ecrã verdadeiro. */
function igualAoReal(e, quadro, nome) {
    const real = limpo(quadro);
    const d = motor.desenhar(e);
    const linhas = motor.textoDe(d.linhas).map(limpo).filter(Boolean);
    assert.ok(linhas.length > 1, `${nome}: a demonstração não mostra nada`);
    for (const l of linhas) assert.ok(real.includes(l), `${nome}: a CLI não diz «${l}»\n${real}`);
    for (const t of d.teclas) assert.ok(real.includes(`${t.tecla} ${t.nome}`), `${nome}: a CLI não tem a tecla «${t.tecla} ${t.nome}»\n${real}`);
}

const NADA = { existe: false, utilizador: false, palavraPasse: false };

test('559: as quatro páginas das boas-vindas e o arranque são as da CLI', () => {
    let e = motor.inicio();
    for (let pagina = 0; pagina < 4; pagina++) {
        igualAoReal(e, render(h(EcraBoasVindas, { modo: 'simulacao', credenciais: NADA, turmasPorEscolher: 0, comAutomacao: true, comIA: true, pagina, ...TAMANHO })).lastFrame(), `boas-vindas ${pagina + 1}`);
        e = motor.tecla(e, 'Enter');
    }
    assert.equal(e.fase, 'arranque');
    igualAoReal(e, render(h(EcraArranque, { modo: 'simulacao', credenciais: NADA, comFluxo: true, ...TAMANHO })).lastFrame(), 'arranque');
});

test('559: as credenciais são as da CLI, com um utilizador de exemplo, e a palavra-passe nunca se vê', () => {
    let e = passarTudo(teclar(motor.irPara('conta'), 'Enter'));
    const ecra = (passo, texto = '') => render(h(EcraCredenciais, { modo: 'simulacao', passo, texto, ...TAMANHO })).lastFrame();
    igualAoReal(e, ecra('utilizador', motor.UTILIZADOR), 'utilizador');
    e = passarTudo(motor.tecla(e, 'Enter'));
    igualAoReal(e, ecra('palavra'), 'palavra-passe');
    e = motor.tecla(e, 'Enter');
    igualAoReal(e, ecra('feito'), 'credenciais guardadas');
});

/** O iA verdadeiro, com um lançador falso a escrever o que o núcleo escreveria; `e` é a demonstração, a par e passo. */
async function percorrerOIA({ preferencias = [], armar = 'sim' } = {}) {
    const f = { pedido: null, armou: 0 };
    const a = render(h(FluxoAutopiloto, {
        modo: 'simulacao', hora: '09:41', ...TAMANHO, semMovimento: true, aoTerminar() {}, aoEscolher() {}, aoSair() {},
        lancar: p => { f.pedido = p; return { cancelar() {}, pid: 1 }; },
        lerModoEnv: () => 'simulacao-escrita', escreverModo: () => ({ mudou: true }), lerConta: () => ({ utilizador: motor.UTILIZADOR }), armarGravacao: () => { f.armou++; return { mudou: true }; },
        lerAutomacao: () => ({ plano: { ok: true, passos: motor.PASSOS_DA_AUTOMACAO.map((texto, i) => ({ id: `p${i}`, texto })) }, alvo: { dia: motor.DIA_H, hora: motor.HORA_H }, estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false } }),
        executarAutomacao: () => ({ ok: true, despertar: motor.DESPERTAR, despertares: [motor.DESPERTAR] })
    }));
    const TECLAS = { Enter: '\r', cima: '\u001B[A', baixo: '\u001B[B', esquerda: '\u001B[D', direita: '\u001B[C', espaco: ' ' };
    let e = motor.irPara('ia');
    const os2 = async (...teclas) => { for (const t of teclas) { a.stdin.write(TECLAS[t] ?? t); await esperar(); e = motor.tecla(e, t); } };
    const acabar = async linhas => { for (const l of linhas) f.pedido.aoLinha(l); f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); e = passarTudo(e); };
    const conferir = nome => igualAoReal(e, a.lastFrame(), nome);
    conferir('o aviso do iA');
    await os2('s', 'i', 'm');
    conferir('o aviso com o sim');
    await os2('Enter');
    await acabar(motor.linhasDasUcs());
    conferir('escolher UCs');
    await os2('baixo', 'espaco');
    conferir('uma UC desmarcada');
    await os2('espaco', 'Enter');
    conferir('preferências');
    await os2(...preferencias);
    conferir('preferências mudadas');
    await os2('Enter');
    await acabar(motor.linhasDaProposta(e));
    conferir('a proposta');
    await os2('d');
    conferir('os detalhes');
    await os2('Enter', 's', 'i', 'm', 'Enter');
    await acabar(['Config escrito. Cópia anterior: nenhuma.']);
    conferir('a automação');
    await os2('s', 'i', 'm', 'Enter');
    await esperar(160);
    e = passarTudo(e);
    conferir('o pedido da gravação real');
    const semSim = 'Qualquer outra resposta deixa em simulação.'; // uma linha mais curta também «está» na CLI: esta frase tem de estar nas duas
    assert.ok(limpo(a.lastFrame()).includes(semSim) && motor.textoDe(motor.desenhar(e).linhas).join(' ').includes(semSim));
    await os2(...armar.split(''), 'Enter');
    conferir('a resposta ao pedido');
    a.unmount();
    return { e, armou: f.armou };
}

test('559: o iA da demonstração diz o que o da CLI diz, do aviso à gravação real', async () => {
    const { e, armou } = await percorrerOIA({ preferencias: ['direita', 'direita', 'direita', 'direita', 'espaco'] });
    assert.equal(armou, 1);
    assert.equal(e.real, true);
});

test('559: quem não escreve «sim» no fim fica em simulação, como na CLI', async () => {
    const { e, armou } = await percorrerOIA({ preferencias: ['baixo', 'direita'], armar: 'nao' });
    assert.equal(armou, 0);
    assert.equal(e.real, false);
});

for (const real of [true, false]) {
    test(`559: o ecrã de estado, da espera ao resultado, desenha-se como o da CLI (${real ? 'gravação real' : 'simulação'})`, async () => {
        let e = motor.irPara('hora', { real });
        const numero = [];
        const conferir = () => {
            const quadro = render(h(EcraEstado, { estado: motor.estadoDaCli(e), colunas: 140, linhas: 37 })).lastFrame(), conta = motor.contadorDe(motor.desenhar(e).linhas);
            igualAoReal(e, quadro, `estado ${e.instante}`);
            numero.push([e.instante, conta, quadro]); // R570: o contador, em algarismos na CLI e em grande no site
        };        conferir();
        e = motor.tecla(e, 'Enter');
        let vistos = 0;
        while (motor.espera(e) !== null) { e = motor.passar(e); conferir(); vistos++; }
        for (const [instante, conta, quadro] of numero) assert.ok(await algumaCor(quadro, conta), `estado ${instante}: a CLI não mostra ${conta}`);
        assert.ok(vistos > 8, `só ${vistos} instantes`);
        assert.equal(motor.etapaDe(e), 'resultado');
    });
}
