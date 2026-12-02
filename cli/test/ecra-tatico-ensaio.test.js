import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { readFileSync } from 'node:fs';

// R169 (D178, D179, T5a): a vista tática do ecrã do ensaio («e»). É só desenho: recebe a fase, o texto escrito, as linhas do registo e o fim
// e não lança nem lê nada (regra 2); o fluxo (processo filho, «sim» escrito, relógio do spinner) e a tecla `e` no anfitrião são a T5b.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEnsaioTatico } = await import('../src/ecra-tatico-ensaio.js');

function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0' || p[i] === '49') bg = null;
                else if ((p[i] === '38' || p[i] === '48') && p[i + 1] === '2') { if (p[i] === '48') bg = p.slice(i + 2, i + 5).join(','); i += 4; }
            }
        }
        return saida;
    });
}
const texto = quadro => celulas(quadro).map(l => l.map(x => x.c).join('')).join('\n');
const base = { modo: 'simulacao', hora: '14:32', fase: 'aviso', texto: '', registo: [], fim: null, bloqueio: null };
const desenhar = (extra = {}, colunas = 100, linhas = 30) => render(h(EcraEnsaioTatico, { ...base, colunas, linhas, ...extra })).lastFrame();
const rodape = quadro => texto(quadro).split('\n').at(-1);

const H = '2026-12-02T14:32:01.000Z ';
const REGISTO = [`${H}A entrar no InforEstudante`, `${H}  [Análise Matemática] a abrir «Ver Horário»`, `${H}  [Física] a marcar T1`];
const RESUMO = [`${H}Resumo do ensaio:`, `${H}  Análise Matemática: OK`, `${H}  Física: JÁ INSCRITO (turma T1)`, `${H}  Química: FALHOU (sem vaga)`, `${H}  Ensaiadas: 1 de 3; já inscritas (não ensaiadas): 1; falhas: 1.`];
const SEM_FALHAS = [`${H}Resumo do ensaio:`, `${H}  Análise Matemática: OK`, `${H}  Ensaiadas: 1 de 1; já inscritas (não ensaiadas): 0; falhas: 0.`];

const VISTAS = {
    bloqueio: { bloqueio: 'Ainda há 2 grupos de turmas por escolher na proposta. O ensaio lê o config.json: escolhe as turmas (t) e preenche-o primeiro.' },
    aviso: { texto: 'si' },
    'a-correr': { fase: 'a-correr', registo: REGISTO, fotograma: 3 },
    'fim-resumo': { fase: 'fim', fim: { codigo: 0 }, registo: RESUMO },
    'fim-falha': { fase: 'fim', fim: { codigo: 2 }, registo: REGISTO },
    'fim-erro': { fase: 'fim', fim: { erro: 'nao-arrancou' } }
};

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    for (const [nome, extra] of Object.entries(VISTAS)) {
        test(`ensaio tático (${nome}) a ${colunas}×${linhas}: ocupa o ecrã todo e nenhuma célula fica sem fundo (D167)`, () => {
            const grelha = celulas(desenhar(extra, colunas, linhas));
            assert.equal(grelha.length, linhas);
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                assert.equal(linha.findIndex(x => x.bg === null), -1, `a linha ${i} tem uma célula sem fundo`);
            });
        });
    }
}

test('o aviso diz que o ensaio entra no site real, que não grava, e mostra o que se escreveu com o cursor', () => {
    const q = desenhar({ texto: 'si' });
    const t = texto(q);
    assert.match(t, /ENSAIO/);
    assert.match(t, /entra no InforEstudante a sério, com a tua conta/);
    assert.match(t, /Não clica em Gravar e não inscreve em nada/);
    assert.match(t, /Escreve sim e carrega em Enter para correr: si▏/);
    assert.match(rodape(q), /Enter corre \(só com sim\).*Esc volta/);
});

test('com bloqueio só mostra o motivo e o Esc: nada promete correr', () => {
    const q = desenhar(VISTAS.bloqueio);
    assert.match(texto(q), /Ainda há 2 grupos de turmas por escolher/);
    assert.doesNotMatch(texto(q), /Escreve sim/);
    assert.match(rodape(q), /Esc volta/);
    assert.doesNotMatch(rodape(q), /Enter/);
});

test('a correr: nomeia a UC em curso, mostra o registo sem a hora e o rodapé diz que o Esc cancela', () => {
    const q = desenhar(VISTAS['a-correr']);
    const t = texto(q);
    assert.match(t, /A ensaiar: Física/);
    assert.match(t, /\[Análise Matemática\] a abrir «Ver Horário»/);
    assert.doesNotMatch(t, /2026-12-02T/);
    assert.match(rodape(q), /Esc cancela e volta/);
    assert.match(texto(desenhar({ fase: 'a-correr', registo: [] })), /A arrancar o ensaio…/);
});

test('a correr: só cabem as últimas linhas do registo (a mais recente fica)', () => {
    const muitas = Array.from({ length: 60 }, (_, i) => `${H}linha ${i + 1}`);
    const t = texto(desenhar({ fase: 'a-correr', registo: muitas }, 80, 24));
    assert.match(t, /linha 60\b/);
    assert.doesNotMatch(t, /linha 1\b/);
    assert.equal(t.split('\n').length, 24);
});

test('o spinner anda com o fotograma e fica parado com `semMovimento`', () => {
    const ponto = extra => texto(desenhar({ fase: 'a-correr', registo: REGISTO, ...extra })).match(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/)?.[0];
    assert.notEqual(ponto({ fotograma: 0 }), ponto({ fotograma: 3 }));
    assert.equal(ponto({ fotograma: 0, semMovimento: true }), ponto({ fotograma: 3, semMovimento: true }));
});

test('o fim com resumo lista cada UC com o seu estado, os totais e que nada foi inscrito', () => {
    const q = desenhar(VISTAS['fim-resumo']);
    const t = texto(q);
    assert.match(t, /RESUMO DO ENSAIO/);
    assert.match(t, /✓.*Análise Matemática/);
    assert.match(t, /○.*Física.*turma T1/);
    assert.match(t, /✗.*Química.*sem vaga/);
    assert.match(t, /1 de 3 ensaiadas · 1 já inscrita\(s\) · 1 falha\(s\)/);
    assert.match(t, /Há falhas: vê o ficheiro teste-fluxo-\*\.log/);
    assert.match(t, /Nada foi inscrito: o ensaio não clica em Gravar\./);
    assert.match(rodape(q), /Esc volta/);
    assert.doesNotMatch(texto(desenhar({ fase: 'fim', fim: { codigo: 0 }, registo: SEM_FALHAS })), /Há falhas/);
});

test('o fim com erro, sinal, código ≠ 0 ou sem resumo diz o que aconteceu sem inventar um resumo', () => {
    assert.match(texto(desenhar(VISTAS['fim-erro'])), /Não consegui arrancar o ensaio\. Nada foi tocado no site\./);
    assert.match(texto(desenhar({ fase: 'fim', fim: { sinal: 'SIGTERM' }, registo: [] })), /O ensaio foi parado \(SIGTERM\)/);
    const falha = texto(desenhar(VISTAS['fim-falha']));
    assert.match(falha, /O ENSAIO FALHOU/);
    assert.match(falha, /parou com um erro \(código 2\)/);
    assert.match(falha, /\[Física\] a marcar T1/, 'mostra as últimas linhas do registo');
    const sem = texto(desenhar({ fase: 'fim', fim: { codigo: 0 }, registo: REGISTO }));
    assert.match(sem, /terminou sem o resumo final/);
    assert.doesNotMatch(sem, /RESUMO DO ENSAIO/);
});

test('com muitas UCs no resumo a lista cabe no ecrã e diz quantas ficam fora', () => {
    const muitas = [`${H}Resumo do ensaio:`, ...Array.from({ length: 40 }, (_, i) => `${H}  UC ${i + 1}: OK`), `${H}  Ensaiadas: 40 de 40; já inscritas (não ensaiadas): 0; falhas: 0.`];
    const t = texto(desenhar({ fase: 'fim', fim: { codigo: 0 }, registo: muitas }, 80, 24));
    assert.equal(t.split('\n').length, 24);
    assert.match(t, /… \+\d+ abaixo/);
    assert.match(t, /40 de 40 ensaiadas/);
});

test('abaixo do mínimo diz o tamanho de que precisa, em vez de desenhar', () => {
    assert.match(texto(desenhar({}, 70, 20)), /80/);
});

test('a vista não lança nem lê nada: não importa fs nem child_process e não nomeia o lançador (regra 2)', () => {
    const fonte = readFileSync(new URL('../src/ecra-tatico-ensaio.js', import.meta.url), 'utf8');
    assert.doesNotMatch(fonte, /node:fs|readFileSync|writeFileSync|child_process|spawn|lancarEnsaio/);
});
