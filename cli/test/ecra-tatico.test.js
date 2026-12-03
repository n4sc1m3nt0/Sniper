import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R146 (D158, D159 a D167): o ecrã de estado na linguagem tática (docs/modelo), em Ink, com dados fixos.
// Fundo fixo pintado em 24 bits, um único tema escuro. A prova principal: nenhuma célula do ecrã fica sem fundo.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraTatico, AppTatico, ATIVAR_RATO, DESATIVAR_RATO } = await import('../src/ecra-tatico.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
const { TATICO, terminalDe24Bits, AVISO_SEM_24_BITS } = await import('../src/tema-tatico.js');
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
const quadro = (estado, colunas = 100, linhas = 30) => render(h(EcraTatico, { estado, colunas, linhas })).lastFrame();
const porId = id => ESTADOS_TATICOS.find(e => e.id === id);
const segundos = hms => hms.split(':').reduce((a, n) => a * 60 + Number(n), 0);
const luminancia = hex => {
    const f = c => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    const [r, g, b] = [1, 3, 5].map(i => f(parseInt(hex.slice(i, i + 2), 16)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('os quatro estados do modelo e os seis da D161 existem, por esta ordem', () => {
    assert.deepEqual(ESTADOS_TATICOS.map(e => e.id), ['espera', 'incerta', 'falha', 'terminou', 'espera-real', 'terminou-real', 'verificacao', 'sessao', 'parado', 'sem-dados']);
});

for (const [colunas, linhas] of [[100, 30], [120, 34]]) {
    for (const { id } of ESTADOS_TATICOS) {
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

test('abaixo de 80×24 o ecrã diz o tamanho de que precisa, e o fundo continua pintado', () => {
    for (const [c, l] of [[79, 24], [80, 23], [60, 20]]) {
        const grelha = celulas(quadro(porId('espera'), c, l));
        assert.equal(grelha.length, l);
        assert.ok(grelha.every(r => r.length === c && r.every(x => x.bg !== null)), `${c}×${l}`);
        assert.match(texto(quadro(porId('espera'), c, l)), /Precisa de 80×24/);
    }
});

// R147 (D166): o 80×24 compacto. Mesmos quatro estados, mesmo fundo pintado; HORA H e PRONTIDÃO ficam numa linha cada.
const compactos = [[80, 24], [90, 26], [100, 24], [80, 30]];
const comFalhas = (estado, ...nomes) => ({ ...estado, prontidao: estado.prontidao.map(p => ({ ...p, ok: !nomes.includes(p.nome) })) });

for (const [colunas, linhas] of compactos) {
    for (const { id } of ESTADOS_TATICOS) {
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

test('R147: o compacto mostra tudo o que importa: modo, hora, selo, título, contador, os cinco alvos, situação, hora H e registo', () => {
    for (const e of ESTADOS_TATICOS) {
        const t = texto(quadro(e, 80, 24));
        const linhas = t.split('\n');
        assert.match(linhas[0], e.modo === 'gravacao' ? /◉ GRAVAÇÃO REAL/ : /● SIMULAÇÃO/, e.id);
        assert.ok(linhas[0].includes(e.hora), `${e.id}: hora`);
        for (const parte of [e.selo.texto, e.titulo, e.contador, e.horaH, e.situacao[0]]) assert.ok(t.includes(parte), `${e.id}: ${parte}`);
        for (const a of e.alvos) assert.ok(t.includes(a.nome) && t.includes(a.estado), `${e.id}: alvo ${a.nome}`);
        assert.ok(t.includes(e.registo.at(-1).hora) && t.includes(e.registo.at(-1).texto.slice(0, 40)), `${e.id}: a última linha do registo está à vista (o fim pode ser cortado com …)`);
        assert.match(t, /REGISTO/);
    }
});

test('R147: o compacto também tem um só ▌ (D163), o contador sem vermelho e o rodapé da D160', () => {
    for (const e of ESTADOS_TATICOS) {
        const quadroC = quadro(e, 80, 24);
        const linhas = texto(quadroC).split('\n');
        const marcadas = linhas.filter(l => l.includes('▌'));
        assert.equal(marcadas.length, e.alvos.length ? 1 : 0, `${e.id}: um só ▌ (nenhum sem alvos)`);
        if (e.alvos.length) assert.ok(marcadas[0].includes(e.alvos[e.selecionado].nome), `${e.id}: na linha do alvo selecionado`);
        const rodape = linhas.at(-1);
        assert.match(rodape, /q fechar \(o bot continua\)/, e.id);
        assert.equal(/e ensaio/.test(rodape), !e.janela, `${e.id}: e ensaio`);
        assert.equal(/t turmas/.test(rodape), !e.janela, `${e.id}: t turmas`);
        const grelha = celulas(quadroC);
        const linha = grelha.find(l => l.map(x => x.c).join('').includes(e.contador));
        const ini = linha.map(x => x.c).join('').indexOf(e.contador);
        for (let i = ini; i < ini + e.contador.length; i++) assert.notEqual(linha[i].fg, rgb(TATICO.vermelho), `${e.id}: contador`);
    }
});

test('R147 (D166): com tudo certo a prontidão diz «✓ 6/6»; se uma falha, é nomeada em vez disso', () => {
    const certo = texto(quadro(porId('espera'), 80, 24));
    assert.match(certo, /PRONTIDÃO\s+✓ 6\/6/);
    const uma = texto(quadro(comFalhas(porId('espera'), 'Sessão'), 80, 24));
    assert.match(uma, /PRONTIDÃO\s+✗ Sessão/);
    assert.doesNotMatch(uma, /✓ 6\/6/);
    const duas = texto(quadro(comFalhas(porId('espera'), 'Sessão', 'Página'), 80, 24));
    assert.match(duas, /✗ Sessão, Página/);
    assert.doesNotMatch(duas, /✓ 6\/6/);
});

test('R147 (D166): a verificação nomeada a falhar vê-se a vermelho; o «✓ 6/6» a verde', () => {
    const cor = (q, parte) => {
        const linha = celulas(q).find(l => l.map(x => x.c).join('').includes(parte));
        const ini = linha.map(x => x.c).join('').indexOf(parte);
        return linha[ini].fg;
    };
    assert.equal(cor(quadro(comFalhas(porId('espera'), 'Sessão'), 80, 24), '✗ Sessão'), rgb(TATICO.vermelho));
    assert.equal(cor(quadro(porId('espera'), 80, 24), '✓ 6/6'), rgb(TATICO.sucesso));
});

test('R147: a lista de alvos com 5 UCs cabe em 80×24 e o registo ocupa o resto (cresce com a altura, mostra as mais recentes)', () => {
    const longo = { ...porId('incerta'), registo: Array.from({ length: 20 }, (_, i) => ({ hora: `16:46:${String(i).padStart(2, '0')}`, texto: `linha ${i}` })) };
    const mostradas = (c, l) => texto(quadro(longo, c, l)).split('\n').filter(x => /^ 16:46:\d\d {2}linha \d+/.test(x));
    assert.equal(mostradas(80, 24).length, 9);
    assert.equal(mostradas(80, 28).length, 13);
    assert.match(mostradas(80, 24).at(-1), /linha 19/, 'a mais recente está sempre à vista');
    assert.match(mostradas(80, 24)[0], /linha 11/);
});

test('a partir de 100×30 continua o ecrã completo (HORA H e PRONTIDÃO em colunas), não o compacto', () => {
    const t = texto(quadro(porId('espera'), 100, 30));
    assert.match(t, /PRONTIDÃO\s+6\/6/);
    assert.match(t, /✓ Computador/);
    assert.doesNotMatch(texto(quadro(porId('espera'), 80, 24)), /✓ Computador/, 'o compacto não lista as seis verificações');
});

test('o fundo é o fixo do tema, nos espaços vazios também', () => {
    const grelha = celulas(quadro(porId('espera')));
    assert.equal(grelha[2][50].bg, rgb(TATICO.fundo), 'uma linha em branco do meio');
    assert.equal(grelha[29][99].bg, rgb(TATICO.fundo), 'o canto de baixo à direita');
});

test('D159: GRAVAÇÃO REAL é «◉ GRAVAÇÃO REAL» sem fundo de selo; o selo invertido vermelho só existe na FALHA', () => {
    for (const id of ['incerta', 'falha']) {
        const grelha = celulas(quadro(porId(id)));
        assert.match(texto(quadro(porId(id))).split('\n')[0], /◉ GRAVAÇÃO REAL/);
        const cab = grelha[0];
        const inicio = cab.map(x => x.c).join('').indexOf('GRAVAÇÃO REAL');
        for (let i = inicio; i < inicio + 13; i++) assert.equal(cab[i].bg, rgb(TATICO.fundo), 'sem fundo de selo');
    }
    const comSeloVermelho = id => celulas(quadro(porId(id))).flat().filter(x => x.bg === rgb(TATICO.vermelho));
    assert.equal(comSeloVermelho('espera').length, 0);
    assert.equal(comSeloVermelho('incerta').length, 0);
    assert.equal(comSeloVermelho('terminou').length, 0);
    assert.equal(comSeloVermelho('falha').map(x => x.c).join('').trim(), 'FALHA');
});

test('D163: o ▌ aparece uma vez por ecrã, na linha selecionada; as secções só têm título e linha', () => {
    for (const e of ESTADOS_TATICOS) {
        const linhas = texto(quadro(e)).split('\n');
        const marcadas = linhas.filter(l => l.includes('▌'));
        assert.equal(marcadas.length, e.alvos.length ? 1 : 0, `${e.id}: um só ▌ (nenhum sem alvos)`);
        if (e.alvos.length) assert.ok(marcadas[0].includes(e.alvos[e.selecionado].nome), `${e.id}: o ▌ está na linha do alvo selecionado`);
    }
});

test('D163: o contador da hora H não é vermelho', () => {
    for (const e of ESTADOS_TATICOS) {
        const grelha = celulas(quadro(e));
        const linha = grelha.find(l => l.map(x => x.c).join('').includes(e.contador));
        const ini = linha.map(x => x.c).join('').indexOf(e.contador);
        for (let i = ini; i < ini + e.contador.length; i++) assert.notEqual(linha[i].fg, rgb(TATICO.vermelho), `${e.id}: ${linha[i].c}`);
    }
});

test('D163: o texto da paleta tem contraste mínimo de 4,5:1 com o fundo, e a tinta do selo com o selo', () => {
    for (const papel of ['texto', 'secundario', 'vermelho', 'sucesso', 'aviso', 'dados']) {
        assert.ok(contraste(TATICO[papel], TATICO.fundo) >= 4.5, `${papel}: ${contraste(TATICO[papel], TATICO.fundo).toFixed(2)}`);
    }
    for (const papel of ['vermelho', 'sucesso', 'aviso', 'dados']) {
        assert.ok(contraste(TATICO.tintaDoSelo, TATICO[papel]) >= 4.5, `selo ${papel}`);
    }
});

test('D160: na janela da hora H o rodapé não oferece `e ensaio` nem `t turmas`; fora dela sim; `q fechar (o bot continua)` sempre', () => {
    for (const e of ESTADOS_TATICOS) {
        const rodape = texto(quadro(e)).split('\n').at(-1);
        assert.match(rodape, /q fechar \(o bot continua\)/, e.id);
        assert.doesNotMatch(rodape, /q sair/, e.id);
        assert.equal(/e ensaio/.test(rodape), !e.janela, `${e.id}: e ensaio`);
        assert.equal(/t turmas/.test(rodape), !e.janela, `${e.id}: t turmas`);
    }
    assert.deepEqual(ESTADOS_TATICOS.filter(e => e.janela).map(e => e.id), ['incerta', 'falha']);
});

test('D164: «incerto» e «assegurado» em todo o lado; «por confirmar» já não existe', () => {
    for (const e of ESTADOS_TATICOS) assert.doesNotMatch(texto(quadro(e)), /por confirmar/, e.id);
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
    for (const e of ESTADOS_TATICOS) {
        assert.equal(e.hora, e.agora.slice(0, 5), `${e.id}: o relógio do cabeçalho é o minuto de «agora»`);
        const tempos = e.registo.map(r => segundos(r.hora));
        assert.deepEqual([...tempos].sort((a, b) => a - b), tempos, `${e.id}: o registo está por ordem`);
        assert.ok(tempos.at(-1) <= segundos(e.agora), `${e.id}: nada no registo é do futuro`);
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
    assert.equal(t.contador, `encerrado ${t.registo.at(-1).hora.slice(0, 5)}`, 'encerrado = hora da última linha do registo');
    assert.ok(!ESTADOS_TATICOS.some(e => e.registo.some(r => /Faltam .* minutos/.test(r.texto) && e.janela)), 'nada de «Faltam…» depois da abertura');
});

// R150 (D161): os seis estados em falta, desenhados pelo mesmo Ink, no ecrã completo e no compacto.
const TAMANHOS = [[100, 30], [80, 24]];
const vermelhoNoSelo = (q, selo) => celulas(q).flat().filter(x => x.bg === rgb(TATICO.vermelho)).map(x => x.c).join('').trim() === selo;
const falhadas = e => e.prontidao.filter(p => !p.ok).map(p => p.nome);

test('R150: nenhum estado novo mostra «undefined», «NaN» ou «null», a nenhum tamanho', () => {
    for (const e of ESTADOS_TATICOS) for (const [c, l] of TAMANHOS) assert.doesNotMatch(texto(quadro(e, c, l)), /undefined|NaN|null/, `${e.id} ${c}×${l}`);
});

test('R150: espera em gravação real: a etiqueta é a vermelha e o texto diz que vai gravar; o contador é T-', () => {
    const e = porId('espera-real');
    assert.equal(e.modo, 'gravacao');
    for (const [c, l] of TAMANHOS) {
        const t = texto(quadro(e, c, l));
        assert.match(t.split('\n')[0], /◉ GRAVAÇÃO REAL/, `${c}×${l}`);
        assert.doesNotMatch(t, /nada será gravado|simula/i, `${c}×${l}: nada de simulação`);
        assert.match(t, /Gravação real/);
        assert.match(t, /T-2:14:00/);
    }
    assert.ok(e.alvos.every(a => a.estado === 'em mira'), 'ainda ninguém foi inscrito');
});

test('R150: terminou em gravação real: concluído, tudo «assegurado», sem «nada gravado» e sem ◇', () => {
    const e = porId('terminou-real');
    assert.equal(e.modo, 'gravacao');
    assert.ok(e.alvos.every(a => a.estado === 'assegurado'));
    for (const [c, l] of TAMANHOS) {
        const t = texto(quadro(e, c, l));
        assert.match(t, /5 de 5 inscritas/);
        assert.doesNotMatch(t, /nada gravado|◇|simulad/i, `${c}×${l}`);
        assert.match(t, /encerrado 16:46/);
        assert.ok(celulas(quadro(e, c, l)).flat().some(x => x.bg === rgb(TATICO.sucesso)), 'selo verde');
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
        assert.match(texto(q), /Processo parado/);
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
        assert.match(t, /REGISTO/);
    }
    assert.match(texto(quadro(e, 100, 30)), /sem alvos/i);
});

test('R150: os selos vermelhos só existem onde há algo a falhar (falha, verificação, sessão, parado)', () => {
    const comVermelho = ESTADOS_TATICOS.filter(e => e.selo.tom === 'vermelho').map(e => e.id);
    assert.deepEqual(comVermelho, ['falha', 'verificacao', 'sessao', 'parado']);
    for (const e of ESTADOS_TATICOS) if (falhadas(e).length) assert.equal(e.selo.tom, 'vermelho', `${e.id}: uma verificação a falhar nunca tem selo verde`);
});

test('R150: o modo de gravação real mostra sempre ◉ e a simulação sempre ●, também nos estados novos', () => {
    for (const e of ESTADOS_TATICOS) for (const [c, l] of TAMANHOS) assert.match(texto(quadro(e, c, l)).split('\n')[0], e.modo === 'gravacao' ? /◉ GRAVAÇÃO REAL/ : /● SIMULAÇÃO/, `${e.id} ${c}×${l}`);
});

test('D167: terminalDe24Bits e o aviso do arranque', () => {
    assert.equal(terminalDe24Bits({ env: { COLORTERM: 'truecolor' } }), true);
    assert.equal(terminalDe24Bits({ env: { COLORTERM: '24bit' } }), true);
    assert.equal(terminalDe24Bits({ env: { TERM: 'xterm-256color' } }), false);
    assert.equal(terminalDe24Bits({ env: { TERM: 'xterm-256color' }, cores: '24' }), true, '--cores 24 é o dono a afirmar que o terminal faz 24 bits');
    assert.equal(terminalDe24Bits({ env: { COLORTERM: 'truecolor', NO_COLOR: '1' } }), false);
    assert.match(AVISO_SEM_24_BITS, /24 bits/);
    assert.match(AVISO_SEM_24_BITS, /COLORTERM/);
});

test('--tatico: opção sem valor; a app muda de estado com ← → e sai com q', async () => {
    assert.equal(lerArgumentos(['--tatico']).tatico, true);
    assert.equal(lerArgumentos([]).tatico, true, 'por omissão desde a T7 (D181)');
    assert.equal(lerArgumentos(['--mockup']).tatico, false);
    assert.match(lerArgumentos(['--nao-existe']).erro, /--tatico/);
    const { lastFrame, stdin } = render(h(AppTatico, { versao: '2.0.146' }));
    assert.match(texto(lastFrame()), /Pronto para a hora H/);
    stdin.write('\u001B[C');
    await new Promise(r => setTimeout(r, 30));
    assert.match(texto(lastFrame()), /Um alvo incerto/);
    stdin.write('q');
});

test('--tatico: sem 24 bits a entrada avisa e não desenha; com 24 bits desenha o ecrã tático', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async (env, argv = ['--tatico']) => {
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
            criarElementoTatico: () => { escolhidos.push('tatico'); return null; }
        });
        return { codigo, escolhidos, erros: erros.join('') };
    };
    const sem = await correr({ TERM: 'xterm-256color' });
    assert.equal(sem.codigo, 1);
    assert.deepEqual(sem.escolhidos, []);
    assert.match(sem.erros, /24 bits/);
    const com = await correr({ TERM: 'xterm-256color', COLORTERM: 'truecolor' });
    assert.equal(com.codigo, 0);
    assert.deepEqual(com.escolhidos, ['tatico']);
    const semOpcao = await correr({ TERM: 'xterm-256color' }, []);
    assert.deepEqual([semOpcao.codigo, semOpcao.escolhidos], [1, []], 'sem opções é o tático (T7, D181): também avisa e não recua ao estado antigo');
});

// R148 (D168): a roda do rato deixa de rolar o histórico do shell por cima do ecrã alternativo.
const pausa = ms => new Promise(r => setTimeout(r, ms));

test('R148 (D168): as sequências são o modo de rato (1000) com codificação SGR (1006), ligadas e desligadas em par', () => {
    assert.equal(ATIVAR_RATO, '\u001B[?1000h\u001B[?1006h');
    assert.equal(DESATIVAR_RATO, '\u001B[?1006l\u001B[?1000l');
});

test('R148 (D168): o AppTatico liga o rato ao montar e desliga-o ao desmontar; a roda e os cliques não fecham nem mexem no ecrã', async () => {
    const chamadas = [];
    const rato = { ligar: () => chamadas.push('ligar'), desligar: () => chamadas.push('desligar') };
    const { lastFrame, stdin, unmount } = render(h(AppTatico, { rato }));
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

test('R148 (D168): sem a propriedade `rato` o AppTatico não toca no terminal', () => {
    const { unmount } = render(h(AppTatico, {}));
    unmount();
});

test('R148 (D168): na entrada, o --tatico recebe um rato que escreve no stdout e o rato fica desligado à saída, mesmo com erro; os ecrãs de demonstração não o ligam', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async ({ argv, renderizar }) => {
        const escrito = [];
        const stdout = tty();
        stdout.write = t => { escrito.push(String(t)); return true; };
        const propsDoTatico = [];
        const stderr = tty();
        stderr.write = () => true;
        const codigo = await executar({
            argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout, stderr, sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            renderizar: renderizar ?? (() => ({ waitUntilExit: async () => {}, unmount() {} })),
            criarElemento: () => null,
            criarElementoTatico: props => { propsDoTatico.push(props); return null; }
        });
        return { codigo, escrito: escrito.join(''), lido: () => escrito.join(''), propsDoTatico };
    };
    const normal = await correr({ argv: ['--tatico'] });
    assert.equal(typeof normal.propsDoTatico[0].rato.ligar, 'function');
    assert.equal(typeof normal.propsDoTatico[0].rato.desligar, 'function');
    assert.ok(normal.escrito.includes(DESATIVAR_RATO), 'desligado à saída');
    assert.ok(!normal.escrito.includes(ATIVAR_RATO), 'a entrada não liga o rato por si: quem liga é o ecrã, ao montar');
    normal.propsDoTatico[0].rato.ligar();
    assert.ok(normal.lido().includes(ATIVAR_RATO), 'rato.ligar() escreve no stdout da entrada');
    const comErro = await correr({ argv: ['--tatico'], renderizar: () => { throw new Error('falhou a desenhar'); } });
    assert.equal(comErro.codigo, 1);
    assert.ok(comErro.escrito.includes(DESATIVAR_RATO), 'desligado mesmo quando o ecrã falha');
    const outro = await correr({ argv: ['--mockup'] });
    assert.ok(!outro.escrito.includes(DESATIVAR_RATO) && !outro.escrito.includes(ATIVAR_RATO), 'o ecrã de estado de sempre não mexe no rato');
});
