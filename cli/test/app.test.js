import { test } from 'node:test';
import assert from 'node:assert/strict';
import { temAlgarismos } from './ajudas/paineis.js';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R146 (D158, D159 a D167): o ecrã de estado no aspeto da CLI (docs/modelo), em Ink, com dados fixos.
// Fundo fixo pintado em 24 bits, um único tema escuro. A prova principal: nenhuma célula do ecrã fica sem fundo.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado, App, ATIVAR_RATO, DESATIVAR_RATO } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { ASPETO, terminalDe24Bits } = await import('../src/aspeto.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');

/** Lê os escapes de cor e devolve, por linha, uma lista de células { c, fg, bg } (bg `null` = sem fundo explícito). */
function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let fg = null;
        let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], fg, bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0') { fg = null; bg = null; } else if (p[i] === '39') fg = null; else if (p[i] === '49') bg = null;
                else if ((p[i] === '38' || p[i] === '48') && p[i + 1] === '2') {
                    const valor = p.slice(i + 2, i + 5).join(',');
                    if (p[i] === '38') fg = valor; else bg = valor;
                    i += 4;
                }
            }
        }
        return saida;
    });
}
const texto = quadro => celulas(quadro).map(l => l.map(x => x.c).join('')).join('\n');
const quadro = (estado, colunas = 100, linhas = 30) => render(h(EcraEstado, { estado, colunas, linhas })).lastFrame();
const porId = id => ESTADOS_DEMO.find(e => e.id === id);
const segundos = hms => hms.split(':').reduce((a, n) => a * 60 + Number(n), 0);
const luminancia = hex => {
    const f = c => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    const [r, g, b] = [1, 3, 5].map(i => f(parseInt(hex.slice(i, i + 2), 16)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('os quatro estados do modelo e os seis da D161 existem, por esta ordem', () => {
    assert.deepEqual(ESTADOS_DEMO.map(e => e.id), ['espera', 'incerta', 'falha', 'terminou', 'espera-real', 'terminou-real', 'verificacao', 'sessao', 'parado', 'sem-dados']);
});

for (const [colunas, linhas] of [[100, 30], [120, 34]]) {
    for (const { id } of ESTADOS_DEMO) {
        test(`fundo pintado (D167): ${id} a ${colunas}×${linhas} ocupa o ecrã todo e nenhuma célula fica sem fundo`, () => {
            const grelha = celulas(quadro(porId(id), colunas, linhas));
            assert.equal(grelha.length, linhas, 'o número de linhas é o do terminal');
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                const sem = linha.findIndex(x => x.bg === null);
                assert.equal(sem, -1, `a linha ${i} tem uma célula sem fundo na coluna ${sem}`);
            });
        });
    }
}

test('abaixo de 80×24 o ecrã principal continua a mostrar os painéis que cabem (R575), e o fundo continua pintado', () => {
    for (const [c, l] of [[79, 24], [80, 23], [60, 20]]) {
        const grelha = celulas(quadro(porId('espera'), c, l));
        assert.equal(grelha.length, l);
        assert.ok(grelha.every(r => r.length === c && r.every(x => x.bg !== null)), `${c}×${l}`);
        assert.match(texto(quadro(porId('espera'), c, l)), /1 Hora H[^]*5 Alvos/);
    }
});

// R147 (D166): o 80×24 compacto. Mesmos quatro estados, mesmo fundo pintado; Hora H e Prontidão ficam numa linha cada.
const compactos = [[80, 24], [90, 26], [100, 24], [80, 30]];
const comFalhas = (estado, ...nomes) => ({ ...estado, prontidao: estado.prontidao.map(p => ({ ...p, ok: !nomes.includes(p.nome) })) });

for (const [colunas, linhas] of compactos) {
    for (const { id } of ESTADOS_DEMO) {
        test(`R147: ${id} a ${colunas}×${linhas} é compacto, ocupa o ecrã todo e nenhuma célula fica sem fundo`, () => {
            const grelha = celulas(quadro(porId(id), colunas, linhas));
            assert.equal(grelha.length, linhas);
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                assert.equal(linha.findIndex(x => x.bg === null), -1, `a linha ${i} tem uma célula sem fundo`);
            });
            assert.doesNotMatch(texto(quadro(porId(id), colunas, linhas)), /Precisa de/);
        });
    }
}

test('R147: o compacto mostra tudo o que importa: modo, hora, selo, contador, os cinco alvos, situação, hora H e registo', async () => {
    for (const e of ESTADOS_DEMO) {
        const q = quadro(e, 80, 24), t = texto(q);
        const linhas = t.split('\n');
        assert.match(linhas[0], e.modo === 'gravacao' ? /◉ GRAVAÇÃO REAL/ : /● SIMULAÇÃO/, e.id);
        assert.ok(linhas[0].includes(e.hora), `${e.id}: hora`);
        const conta = e.contador.startsWith('T-'); // R570: até à abertura, o contador são os algarismos, e «A aguardar a abertura» diz-se «até à abertura»
        const situacao = conta && e.situacao[0] === 'A aguardar a abertura' ? 'até à abertura' : e.situacao[0];
        for (const parte of [e.selo.texto, e.horaH === '--:--' ? '--:--' : e.horaH, ...(conta ? [] : [e.contador]), ...situacao.split(' ')]) assert.ok(t.includes(parte), `${e.id}: ${parte}`);
        if (conta) assert.ok(await temAlgarismos(q, e.contador, ASPETO.texto), `${e.id}: ${e.contador}`);
        for (const a of e.alvos) assert.ok(t.includes(a.nome.slice(0, 12)) && t.includes(a.estado), `${e.id}: alvo ${a.nome}`);
        assert.ok(t.includes(e.registo.at(-1).hora) && t.includes(e.registo.at(-1).texto.split(' ')[0]), `${e.id}: a última linha do registo está à vista (a frase parte-se em linhas)`);
        assert.match(t, /Registo/);
    }
});

test('R147: o compacto também tem um só ▌ (D163), o contador sem vermelho e o rodapé da D160', async () => {
    for (const e of ESTADOS_DEMO) {
        const quadroC = quadro(e, 80, 24);
        const linhas = texto(quadroC).split('\n');
        const marcadas = linhas.filter(l => l.includes('▌'));
        assert.equal(marcadas.length, e.alvos.length ? 1 : 0, `${e.id}: um só ▌ (nenhum sem alvos)`);
        if (e.alvos.length) assert.ok(marcadas[0].includes(e.alvos[e.selecionado].nome), `${e.id}: na linha do alvo selecionado`);
        const rodape = linhas.at(-1);
        assert.match(rodape, /Ctrl\+C sair/, e.id);
        assert.equal(/e ensaio/.test(rodape), !e.janela, `${e.id}: e ensaio`);
        assert.ok(!/t turmas/.test(rodape), `${e.id}: sem t turmas (R325, U15b)`);
        if (e.contador.startsWith('T-')) { assert.ok(!await temAlgarismos(quadroC, e.contador, ASPETO.vermelho), e.id); continue; }
        const grelha = celulas(quadroC);
        const linha = grelha.find(l => l.map(x => x.c).join('').includes(e.contador));
        const ini = linha.map(x => x.c).join('').indexOf(e.contador);
        for (let i = ini; i < ini + e.contador.length; i++) assert.notEqual(linha[i].fg, rgb(ASPETO.vermelho), `${e.id}: contador`);
    }
});

test('R568 (revê a D166): o compacto lista as seis verificações, e a que falha vê-se a vermelho', () => {
    const cor = (q, parte) => {
        const linha = celulas(q).find(l => l.map(x => x.c).join('').includes(parte));
        return linha?.[linha.map(x => x.c).join('').indexOf(parte)].fg;
    };
    const certo = quadro(porId('espera'), 80, 24);
    assert.match(texto(certo), /Prontidão ─+ 6\/6/);
    for (const p of porId('espera').prontidao) assert.equal(cor(certo, `✓ ${p.nome === 'Monitor e avisos' ? 'Avisos' : p.nome}`), rgb(ASPETO.sucesso), p.nome);
    const duas = quadro(comFalhas(porId('espera'), 'Sessão', 'Página'), 80, 24);
    assert.match(texto(duas), /Prontidão ─+ 4\/6/);
    for (const nome of ['Sessão', 'Página']) assert.equal(cor(duas, `✗ ${nome}`), rgb(ASPETO.vermelho), nome);
});

test('R147, R568: o registo cresce com a altura, mostra as mais recentes e nunca começa a meio de uma frase', () => {
    const longo = { ...porId('incerta'), registo: Array.from({ length: 20 }, (_, i) => ({ hora: `16:46:${String(i).padStart(2, '0')}`, texto: `linha ${i} com texto que chegue para se partir em duas ou mais` })) };
    const vistas = (c, l) => [...texto(quadro(longo, c, l)).matchAll(/16:46:\d\d {2}linha (\d+)/g)].map(m => Number(m[1]));
    const doRegisto = (c, l) => texto(quadro(longo, c, l)).split('\n').filter(x => x.includes('│')).map(x => x.split('│').at(-2));
    assert.ok(vistas(80, 24).length >= 2 && vistas(80, 30).length > vistas(80, 24).length);
    for (const l of [24, 26, 28, 30]) {
        assert.equal(vistas(80, l).at(-1), 19, 'a mais recente está sempre à vista');
        const linhas = doRegisto(80, l), primeira = linhas.find(x => /ou mais|partir|com texto|linha/.test(x));
        assert.match(primeira, /16:46:/, `a 80×${l} a primeira linha tem a hora`);
    }
});

test('a partir de 100×30 continua o ecrã completo (Hora H e Prontidão em colunas), não o compacto', () => {
    const t = texto(quadro(porId('espera'), 100, 30));
    assert.match(t, /Prontidão ─+ 6\/6/);
    assert.match(t, /✓ Computador/);
    assert.match(t, /3 Ligação/);
    assert.doesNotMatch(texto(quadro(porId('espera'), 80, 24)), /Ligação|Semana|Controlos/, 'o compacto tem quatro painéis; os outros abrem-se com a tecla de cada um');
});

test('o fundo é o fixo do tema, nos espaços vazios também', () => {
    const grelha = celulas(quadro(porId('espera')));
    assert.equal(grelha[2][50].bg, rgb(ASPETO.fundo), 'uma linha em branco do meio');
    assert.equal(grelha[29][99].bg, rgb(ASPETO.fundo), 'o canto de baixo à direita');
});

test('D159: GRAVAÇÃO REAL é «◉ GRAVAÇÃO REAL» sem fundo de selo; o selo invertido vermelho só existe na FALHA', () => {
    for (const id of ['incerta', 'falha']) {
        const grelha = celulas(quadro(porId(id)));
        assert.match(texto(quadro(porId(id))).split('\n')[0], /◉ GRAVAÇÃO REAL/);
        const cab = grelha[0];
        const inicio = cab.map(x => x.c).join('').indexOf('GRAVAÇÃO REAL');
        for (let i = inicio; i < inicio + 13; i++) assert.equal(cab[i].bg, rgb(ASPETO.fundo), 'sem fundo de selo');
    }
    const comSeloVermelho = id => celulas(quadro(porId(id))).flat().filter(x => x.bg === rgb(ASPETO.vermelho));
    assert.equal(comSeloVermelho('espera').length, 0);
    assert.equal(comSeloVermelho('incerta').length, 0);
    assert.equal(comSeloVermelho('terminou').length, 0);
    assert.equal(comSeloVermelho('falha').map(x => x.c).join('').trim(), 'FALHA');
});

test('D163: o ▌ aparece uma vez por ecrã, na linha selecionada; as secções só têm título e linha', () => {
    for (const e of ESTADOS_DEMO) {
        const linhas = texto(quadro(e)).split('\n');
        const marcadas = linhas.filter(l => l.includes('▌'));
        assert.equal(marcadas.length, e.alvos.length ? 1 : 0, `${e.id}: um só ▌ (nenhum sem alvos)`);
        if (e.alvos.length) assert.ok(marcadas[0].includes(e.alvos[e.selecionado].nome), `${e.id}: o ▌ está na linha do alvo selecionado`);
    }
});

test('D163: o contador da hora H não é vermelho', async () => {
    for (const e of ESTADOS_DEMO) {
        if (e.contador.startsWith('T-')) { assert.ok(!await temAlgarismos(quadro(e), e.contador, ASPETO.vermelho), e.id); continue; }
        const grelha = celulas(quadro(e));
        const linha = grelha.find(l => l.map(x => x.c).join('').includes(e.contador));
        const ini = linha.map(x => x.c).join('').indexOf(e.contador);
        for (let i = ini; i < ini + e.contador.length; i++) assert.notEqual(linha[i].fg, rgb(ASPETO.vermelho), `${e.id}: ${linha[i].c}`);
    }
});

test('D163: o texto da paleta tem contraste mínimo de 4,5:1 com o fundo, e a tinta do selo com o selo', () => {
    for (const papel of ['texto', 'secundario', 'marca', 'vermelho', 'sucesso', 'aviso', 'dados']) {
        assert.ok(contraste(ASPETO[papel], ASPETO.fundo) >= 4.5, `${papel}: ${contraste(ASPETO[papel], ASPETO.fundo).toFixed(2)}`);
    }
    for (const papel of ['vermelho', 'sucesso', 'aviso', 'dados']) {
        assert.ok(contraste(ASPETO.tintaDoSelo, ASPETO[papel]) >= 4.5, `selo ${papel}`);
    }
});

test('D160: na janela da hora H o rodapé não oferece `e ensaio` nem (R325) `t turmas` em lado nenhum; o ensaio fora dela sim; `Ctrl+C sair` sempre', () => {
    for (const e of ESTADOS_DEMO) {
        const rodape = texto(quadro(e)).split('\n').at(-1);
        assert.match(rodape, /Ctrl\+C sair/, e.id);
        assert.doesNotMatch(rodape, /q fechar/, e.id);
        assert.equal(/e ensaio/.test(rodape), !e.janela, `${e.id}: e ensaio`);
        assert.ok(!/t turmas/.test(rodape), `${e.id}: sem t turmas (R325, U15b)`);
    }
    assert.deepEqual(ESTADOS_DEMO.filter(e => e.janela).map(e => e.id), ['incerta', 'falha']);
});

test('D164: «incerto» e «assegurado» em todo o lado; «por confirmar» já não existe', () => {
    for (const e of ESTADOS_DEMO) assert.doesNotMatch(texto(quadro(e)), /por confirmar/, e.id);
    const incerta = texto(quadro(porId('incerta')));
    assert.match(incerta, /Um alvo incerto/);
    assert.match(incerta, /assegurado/);
});

test('D165: a FALHA diz o que o bot faz a seguir, em vez de «ver o motivo no registo»', () => {
    const falha = texto(quadro(porId('falha')));
    assert.doesNotMatch(falha, /ver o motivo no registo/);
    assert.match(falha, /O bot continua com os outros alvos/);
});

test('D162: os dados de exemplo contam a mesma história (relógio, H+, «encerrado», registo)', () => {
    for (const e of ESTADOS_DEMO) {
        assert.equal(e.hora, e.agora.slice(0, 5), `${e.id}: o relógio do cabeçalho é o minuto de «agora»`);
        const tempos = e.registo.filter(r => r.hora !== '--:--:--').map(r => segundos(r.hora)); // depois da corrida, «sem corrida em curso»
        assert.deepEqual([...tempos].sort((a, b) => a - b), tempos, `${e.id}: o registo está por ordem`);
        assert.ok((tempos.at(-1) ?? 0) <= segundos(e.agora), `${e.id}: nada no registo é do futuro`);
        const dist = segundos(e.horaH + ':00') - segundos(e.agora);
        if (e.contador.startsWith('T-')) {
            const h = Math.floor(dist / 3600), m = Math.floor((dist % 3600) / 60), s = dist % 60;
            assert.equal(e.contador, `T-${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
        }
        if (e.janela) {
            const d = -dist, m = Math.floor(d / 60), s = d % 60;
            assert.equal(e.contador, `H+0:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
            assert.ok(segundos(e.agora) - tempos.at(-1) <= 30, `${e.id}: o registo não fica parado mais de 30 s`);
        }
    }
    const t = porId('terminou');
    assert.match(t.contador, /^encerrado 16:4\d$/);
    assert.ok(!ESTADOS_DEMO.some(e => e.registo.some(r => /Faltam .* minutos/.test(r.texto) && e.janela)), 'nada de «Faltam…» depois da abertura');
});

// R150 (D161): os seis estados em falta, desenhados pelo mesmo Ink, no ecrã completo e no compacto.
const TAMANHOS = [[100, 30], [80, 24]];
const vermelhoNoSelo = (q, selo) => celulas(q).flat().filter(x => x.bg === rgb(ASPETO.vermelho)).map(x => x.c).join('').trim() === selo;
const falhadas = e => e.prontidao.filter(p => !p.ok).map(p => p.nome);

test('R150: nenhum estado novo mostra «undefined», «NaN» ou «null», a nenhum tamanho', () => {
    for (const e of ESTADOS_DEMO) for (const [c, l] of TAMANHOS) assert.doesNotMatch(texto(quadro(e, c, l)), /undefined|NaN|null/, `${e.id} ${c}×${l}`);
});

test('R150: espera em gravação real: a etiqueta é a vermelha e o texto diz que vai gravar; o contador vê-se em algarismos', async () => {
    const e = porId('espera-real');
    assert.equal(e.modo, 'gravacao');
    for (const [c, l] of TAMANHOS) {
        const t = texto(quadro(e, c, l));
        assert.match(t.split('\n')[0], /◉ GRAVAÇÃO REAL/, `${c}×${l}`);
        assert.doesNotMatch(t, /nada será gravado|simula/i, `${c}×${l}: nada de simulação`);
        assert.ok(await temAlgarismos(quadro(e, c, l), 'T-2:14:00', ASPETO.texto), `${c}×${l}: o contador`);
    }
    assert.ok(e.alvos.every(a => a.estado === 'em mira'), 'ainda ninguém foi inscrito');
});

test('R150: terminou em gravação real: concluído, tudo «assegurado», sem «nada gravado» e sem ◇', () => {
    const e = porId('terminou-real');
    assert.equal(e.modo, 'gravacao');
    assert.ok(e.alvos.every(a => a.estado === 'assegurado'));
    for (const [c, l] of TAMANHOS) {
        const t = texto(quadro(e, c, l));
        if (c >= 100) assert.match(t, /5 de 5 inscritas/); // R571: mais estreito, dizem-no os algarismos
        assert.doesNotMatch(t, /nada gravado|◇|simulad/i, `${c}×${l}`);
        assert.match(t, /encerrado 16:46/);
        assert.ok(celulas(quadro(e, c, l)).flat().some(x => x.bg === rgb(ASPETO.sucesso)), 'selo verde');
    }
});

test('R150: uma verificação a falhar: só ela falha, vem nomeada, o selo é vermelho e o contador continua a T-', () => {
    const e = porId('verificacao');
    assert.deepEqual(falhadas(e), ['Rede e relógio']);
    for (const [c, l] of TAMANHOS) {
        const q = quadro(e, c, l);
        assert.match(texto(q), /✗ Rede e relógio/, `${c}×${l}`);
        assert.ok(vermelhoNoSelo(q, e.selo.texto), `${c}×${l}: selo vermelho`);
    }
    assert.match(texto(quadro(e, 100, 30)), /✓ Computador/, 'as outras cinco continuam certas');
    assert.match(texto(quadro(e, 100, 30)), /5\/6/);
});

test('R150: sessão expirada: a Sessão falha, o texto diz o comando para entrar de novo', () => {
    const e = porId('sessao');
    assert.deepEqual(falhadas(e), ['Sessão']);
    for (const [c, l] of TAMANHOS) {
        const q = quadro(e, c, l);
        assert.match(texto(q), /Sessão expirada/);
        assert.match(texto(q), /login-manual/, `${c}×${l}`);
        assert.ok(vermelhoNoSelo(q, e.selo.texto));
    }
});

test('R150: agendador parado: processo parado, sem próxima ronda, o monitor falha e o selo é vermelho', () => {
    const e = porId('parado');
    assert.deepEqual(falhadas(e), ['Monitor e avisos']);
    assert.equal(e.situacao[0], 'Processo parado');
    for (const [c, l] of TAMANHOS) {
        const q = quadro(e, c, l);
        assert.match(texto(q), /Agendador parado/);
        assert.match(texto(q), /Processo/);
        assert.match(texto(q), /parado/);
        assert.ok(vermelhoNoSelo(q, e.selo.texto));
    }
    assert.ok(e.pontos.every(p => !p.feito), 'nenhum ponto de controlo foi cumprido');
});

test('R150: «sem dados»: zero alvos, nenhum ▌, nada de «✓ 0/0», e diz que não há dados em vez de inventar', () => {
    const e = porId('sem-dados');
    assert.equal(e.alvos.length, 0);
    assert.equal(e.prontidao.length, 0);
    for (const [c, l] of TAMANHOS) {
        const t = texto(quadro(e, c, l));
        assert.match(t, /sem dados/i, `${c}×${l}`);
        assert.doesNotMatch(t, /✓ 0\/0|0\/0|✗/, `${c}×${l}: nada de contagens vazias nem falhas inventadas`);
        assert.ok(!t.includes('▌'));
        assert.match(t, /Registo/);
    }
    assert.match(texto(quadro(e, 100, 30)), /sem alvos/i);
});

test('R150: os selos vermelhos só existem onde há algo a falhar (falha, verificação, sessão, parado)', () => {
    const comVermelho = ESTADOS_DEMO.filter(e => e.selo.tom === 'vermelho').map(e => e.id);
    assert.deepEqual(comVermelho, ['falha', 'verificacao', 'sessao', 'parado']);
    for (const e of ESTADOS_DEMO) if (falhadas(e).length) assert.equal(e.selo.tom, 'vermelho', `${e.id}: uma verificação a falhar nunca tem selo verde`);
});

test('R150: o modo de gravação real mostra sempre ◉ e a simulação sempre ●, também nos estados novos', () => {
    for (const e of ESTADOS_DEMO) for (const [c, l] of TAMANHOS) assert.match(texto(quadro(e, c, l)).split('\n')[0], e.modo === 'gravacao' ? /◉ GRAVAÇÃO REAL/ : /● SIMULAÇÃO/, `${e.id} ${c}×${l}`);
});

test('D167: terminalDe24Bits (C5.5d: já não decide se o ecrã se desenha, só se são 24 bits)', () => {
    assert.equal(terminalDe24Bits({ env: { COLORTERM: 'truecolor' } }), true);
    assert.equal(terminalDe24Bits({ env: { COLORTERM: '24bit' } }), true);
    assert.equal(terminalDe24Bits({ env: { TERM: 'xterm-256color' } }), false);
    assert.equal(terminalDe24Bits({ env: { TERM: 'xterm-256color' }, cores: '24' }), true, '--cores 24 é o dono a afirmar que o terminal faz 24 bits');
    assert.equal(terminalDe24Bits({ env: { COLORTERM: 'truecolor', NO_COLOR: '1' } }), false);
});

test('--demo: opção sem valor; a app muda de estado com ← → ', async () => {
    assert.equal(lerArgumentos([]).erro, null);
    assert.match(lerArgumentos(['--tatico']).erro, /desconhecido.*--tatico/, 'a opção antiga saiu: o aspeto atual é o único');
    assert.match(lerArgumentos(['--mockup']).erro, /desconhecido.*--mockup/, 'a galeria saiu na T8 (D182)');
    assert.match(lerArgumentos(['--nao-existe']).erro, /--demo/);
    const { lastFrame, stdin, unmount } = render(h(App, { versao: '2.0.146' }));
    assert.match(texto(lastFrame()), /Pronto para a hora H/);
    stdin.write('\u001B[C');
    await new Promise(r => setTimeout(r, 30));
    assert.match(texto(lastFrame()), /Um alvo incerto/);
    unmount();
});

test('24 bits: só `--texto` e o terminal dumb escrevem texto simples e não desenham (C5.5c, C5.5d); em 256 cores e em 24 bits desenha o ecrã', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async (env, argv = []) => {
        const escolhidos = [];
        const erros = [];
        const stderr = tty();
        stderr.write = t => { erros.push(String(t)); return true; };
        const falso = { waitUntilExit: async () => {}, unmount() {} };
        const codigo = await executar({
            argv, env, stdin: tty(), stdout: tty(), stderr, sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            renderizar: () => falso,
            criarElemento: () => { escolhidos.push('estado'); return null; },
            criarElementoDaApp: () => { escolhidos.push('app'); return null; }
        });
        return { codigo, escolhidos, erros: erros.join('') };
    };
    const sem = await correr({ TERM: 'dumb' });
    assert.equal(sem.codigo, 0);
    assert.deepEqual(sem.escolhidos, []);
    const com = await correr({ TERM: 'xterm-256color', COLORTERM: 'truecolor' });
    assert.equal(com.codigo, 0);
    assert.deepEqual(com.escolhidos, ['app']);
    const em256 = await correr({ TERM: 'xterm-256color' }, []);
    assert.deepEqual([em256.codigo, em256.escolhidos], [0, ['app']], 'C5.5d (D374): 256 cores desenham o ecrã (o chalk arredonda), não recuam ao estado antigo');
    const texto = await correr({ TERM: 'xterm-256color', COLORTERM: 'truecolor' }, ['--texto']);
    assert.deepEqual([texto.codigo, texto.escolhidos], [0, []]);
});

// R148 (D168): a roda do rato deixa de rolar o histórico do shell por cima do ecrã alternativo.
const pausa = ms => new Promise(r => setTimeout(r, ms));

test('R148 (D168): as sequências são o modo de rato (1000) com codificação SGR (1006), ligadas e desligadas em par', () => {
    assert.equal(ATIVAR_RATO, '\u001B[?1000h\u001B[?1006h');
    assert.equal(DESATIVAR_RATO, '\u001B[?1006l\u001B[?1000l');
});

test('R148 (D168): o App liga o rato ao montar e desliga-o ao desmontar; a roda e os cliques não fecham nem mexem no ecrã', async () => {
    const chamadas = [];
    const rato = { ligar: () => chamadas.push('ligar'), desligar: () => chamadas.push('desligar') };
    const { lastFrame, stdin, unmount } = render(h(App, { rato }));
    assert.deepEqual(chamadas, ['ligar']);
    const antes = texto(lastFrame());
    for (const s of ['\u001B[<64;10;5M', '\u001B[<65;10;5M', '\u001B[<0;10;5M', '\u001B[<0;10;5m']) { stdin.write(s); await pausa(30); }
    assert.equal(texto(lastFrame()), antes, 'o ecrã não muda');
    assert.deepEqual(chamadas, ['ligar'], 'a app não fechou');
    stdin.write('\u001B[C');
    await pausa(30);
    assert.match(texto(lastFrame()), /Um alvo incerto/, 'as teclas continuam a funcionar depois da roda');
    unmount();
    assert.deepEqual(chamadas, ['ligar', 'desligar']);
});

test('R148 (D168): sem a propriedade `rato` o App não toca no terminal', () => {
    const { unmount } = render(h(App, {}));
    unmount();
});

test('R148 (D168): na entrada, a entrada passa Ã  app um rato que escreve no stdout e o rato fica desligado à saída, mesmo com erro', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async ({ argv, renderizar }) => {
        const escrito = [];
        const stdout = tty();
        stdout.write = t => { escrito.push(String(t)); return true; };
        const propsDoApp = [];
        const stderr = tty();
        stderr.write = () => true;
        const codigo = await executar({
            argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout, stderr, sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            renderizar: renderizar ?? (() => ({ waitUntilExit: async () => {}, unmount() {} })),
            criarElemento: () => null,
            criarElementoDaApp: props => { propsDoApp.push(props); return null; }
        });
        return { codigo, escrito: escrito.join(''), lido: () => escrito.join(''), propsDoApp };
    };
    const normal = await correr({ argv: [] });
    assert.equal(typeof normal.propsDoApp[0].rato.ligar, 'function');
    assert.equal(typeof normal.propsDoApp[0].rato.desligar, 'function');
    assert.ok(normal.escrito.includes(DESATIVAR_RATO), 'desligado à saída');
    assert.ok(!normal.escrito.includes(ATIVAR_RATO), 'a entrada não liga o rato por si: quem liga é o ecrã, ao montar');
    normal.propsDoApp[0].rato.ligar();
    assert.ok(normal.lido().includes(ATIVAR_RATO), 'rato.ligar() escreve no stdout da entrada');
    const comErro = await correr({ argv: [], renderizar: () => { throw new Error('falhou a desenhar'); } });
    assert.equal(comErro.codigo, 1);
    assert.ok(comErro.escrito.includes(DESATIVAR_RATO), 'desligado mesmo quando o ecrã falha');
});
