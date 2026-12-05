// R182, fatia N6 (D184, regra 8): o mapa único de ecrãs e teclas. `src/mapa-ecras.js` é o quadro; `docs/DESIGN-CLI.md` mostra o mesmo quadro por extenso;
// e o `acaoDaTecla` do anfitrião tem de fazer exatamente o que o quadro diz. Um ecrã novo sem entrada e saída no quadro, ou uma tecla que o código mudou
// sem o quadro, fazem estes testes falhar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { MAPA_DE_ECRAS } = await import('../src/mapa-ecras.js');
const { acaoDaTecla } = await import('../src/ecra-tatico.js');

const ler = rel => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const TUDO = { comFluxo: true, comTurmas: true, comEnsaio: true, comAssistente: true, comAutomacaoTecla: true, comConfiguracoes: true, comBoasVindas: true, janela: false };
const comEcra = e => MAPA_DE_ECRAS.filter(x => x.ecra === e);

test('mapa: todo o ecrã que o AppTatico sabe abrir tem entrada no quadro, com entrada e saída', () => {
    const codigo = ler('../src/ecra-tatico.js');
    const noCodigo = new Set([...codigo.matchAll(/ecra === '([a-z-]+)'/g)].map(m => m[1]));
    for (const m of codigo.matchAll(/definirEcra\('([a-z-]+)'\)/g)) noCodigo.add(m[1]);
    assert.ok(noCodigo.size >= 9, `o teste leu poucos ecrãs do código: ${[...noCodigo]}`);
    const noMapa = new Set(MAPA_DE_ECRAS.map(e => e.ecra));
    for (const e of noCodigo) assert.ok(noMapa.has(e), `o ecrã «${e}» não está no mapa (src/mapa-ecras.js e docs/DESIGN-CLI.md)`);
    for (const e of MAPA_DE_ECRAS) {
        assert.ok(e.nome && e.como && e.sai, `${e.ecra}: falta nome, como se abre ou como se sai`);
        assert.ok(['anfitriao', 'ecra'].includes(e.esc ?? 'anfitriao') || e.ecra === null, `${e.ecra}: esc`);
    }
    assert.equal(new Set(MAPA_DE_ECRAS.map(e => e.ecra)).size, MAPA_DE_ECRAS.length, 'um ecrã, uma entrada');
});

test('mapa: cada tecla de abrir faz o que o quadro diz, a partir dos ecrãs que o quadro diz, e de mais nenhum', () => {
    const outros = ['ajuda', 'detalhes', 'paleta', 'turmas', 'ensaio', 'assistente', 'automacao', 'configuracoes', 'credenciais', 'boas-vindas', 'arranque', null];
    for (const e of MAPA_DE_ECRAS.filter(x => x.tecla)) {
        for (const desde of outros) {
            const feito = acaoDaTecla({ tecla: e.tecla, chave: {}, ecra: desde, ...TUDO });
            if (e.desde.includes(desde)) assert.equal(feito, e.acao, `${e.nome}: «${e.tecla}» desde ${desde}`);
            else assert.notEqual(feito, e.acao, `${e.nome}: «${e.tecla}» não devia abrir desde ${desde}`);
        }
    }
});

test('mapa: sem a capacidade que o quadro pede (ou perto da hora H, onde o quadro o diz) a tecla não abre', () => {
    for (const e of MAPA_DE_ECRAS.filter(x => x.tecla && x.requer)) {
        const sem = acaoDaTecla({ tecla: e.tecla, chave: {}, ecra: e.desde.find(d => d !== e.ecra) ?? null, ...TUDO, [e.requer]: false });
        assert.notEqual(sem, e.acao, `${e.nome}: sem ${e.requer}`);
        if (e.foraDaJanela) assert.notEqual(acaoDaTecla({ tecla: e.tecla, chave: {}, ecra: null, ...TUDO, janela: true }), e.acao, `${e.nome}: perto da hora H`);
        else assert.equal(acaoDaTecla({ tecla: e.tecla, chave: {}, ecra: e.desde[0], ...TUDO, janela: true }), e.acao, `${e.nome}: a hora H não a esconde`);
    }
});

test('mapa: o Esc faz o que o quadro diz — o anfitrião fecha, ou o ecrã trata dele', () => {
    for (const e of MAPA_DE_ECRAS.filter(x => x.ecra)) {
        const acao = acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: e.ecra, ...TUDO });
        assert.equal(acao, e.esc === 'ecra' ? null : (e.escAcao ?? 'fechar-ecra'), `${e.nome}: Esc`); // R204 (D191): nenhum ecrã ignora o Esc, só o deixa ao próprio ecrã
    }
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: null, ...TUDO }), 'sair', 'no estado o Esc fecha a app');
});

test('mapa: o quadro de docs/DESIGN-CLI.md é o mesmo (mesmos ecrãs, pela mesma ordem, com as mesmas teclas)', () => {
    const doc = ler('../../docs/DESIGN-CLI.md');
    const a = doc.indexOf('### Mapa de ecrãs e teclas');
    assert.ok(a >= 0, 'falta a secção do mapa');
    const resto = doc.slice(a + 10);
    const secao = resto.slice(0, resto.search(/\n###? /));
    const linhas = secao.split('\n').filter(l => l.startsWith('|')).slice(2).map(l => l.split('|').slice(1, -1).map(c => c.trim()));
    assert.deepEqual(linhas.map(l => l[0]), MAPA_DE_ECRAS.map(e => e.nome), 'os ecrãs do quadro dos docs, pela ordem do código');
    linhas.forEach((l, i) => {
        const e = MAPA_DE_ECRAS[i];
        if (e.tecla) assert.ok(l[1].includes(`\`${e.tecla}\``), `${e.nome}: a coluna «Como se abre» devia dizer \`${e.tecla}\``);
        for (const d of e.desde ?? []) {
            const alvo = MAPA_DE_ECRAS.find(x => x.ecra === d)?.nome;
            if (alvo && d !== e.ecra && d !== null) assert.ok(l[1].includes(alvo.toLowerCase()) || l[1].includes(alvo), `${e.nome}: «Como se abre» devia nomear ${alvo}`);
        }
    });
});
