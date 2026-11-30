// R136 (R134 do plano): o tema com todos os tons do mockup (papéis e fundos de realce, D142), nas quatro profundidades.
// O contraste é medido (WCAG) contra o fundo do terminal e contra cada fundo de realce; o mínimo é 4,5 para o texto e
// para a cor de cada papel, e 4,4 para o secundário sobre os fundos (o escuro `--wb` do mockup dá 4,49).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { criarTema, PAPEIS, FUNDOS } = await import('../src/tema.js');

// a 256 cores o cubo só tem seis níveis por canal: o mínimo dos papéis é 4,4 em vez de 4,5
const MINIMO = profundidade => (profundidade === 24 ? 4.5 : 4.4);

const NIVEIS_CUBO = [0, 95, 135, 175, 215, 255];
/** @param {string} cor `#rrggbb` ou `ansi256(n)` */
function rgbDe(cor) {
    const ansi = /^ansi256\((\d+)\)$/.exec(cor);
    if (!ansi) return [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16));
    const n = Number(ansi[1]);
    if (n >= 232) return Array(3).fill(8 + 10 * (n - 232));
    const c = n - 16;
    return [NIVEIS_CUBO[Math.floor(c / 36)], NIVEIS_CUBO[Math.floor(c / 6) % 6], NIVEIS_CUBO[c % 6]];
}
function luminancia(cor) {
    const [r, g, b] = rgbDe(cor).map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a, b) {
    const [x, y] = [luminancia(a), luminancia(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// o fundo e o texto do terminal (D122): os do mockup, que o terminal do dono assume
const TERMINAL = { escuro: { fundo: '#16161C', texto: '#E6E4EE' }, claro: { fundo: '#FBF9F4', texto: '#2B2A33' } };
// o papel de cada faixa de veredicto
const PAPEL_DA_FAIXA = { faixaSucesso: 'sucesso', faixaAviso: 'aviso', faixaErro: 'erro', faixaInfo: 'dados' };

test('FUNDOS lista os sete fundos e linhas, e cada um existe em 24 bits nos dois temas', () => {
    assert.deepEqual([...FUNDOS], ['linha', 'selecao', 'blocoConsola', 'faixaSucesso', 'faixaAviso', 'faixaErro', 'faixaInfo']);
    for (const tema of ['escuro', 'claro']) {
        const t = criarTema({ profundidade: 24, tema });
        for (const f of FUNDOS) assert.match(t[f], /^#[0-9A-F]{6}$/i, `${tema}: ${f}`);
    }
});

test('24 bits escuro: os tons do mockup (ecrã escuro)', () => {
    const t = criarTema({ profundidade: 24, tema: 'escuro' });
    assert.deepEqual(
        [t.linha, t.selecao, t.blocoConsola, t.faixaSucesso, t.faixaAviso, t.faixaErro, t.faixaInfo].map(v => v.toUpperCase()),
        ['#3A3943', '#25242E', '#101015', '#1D2A20', '#2D2819', '#2F1F22', '#1B2633']
    );
});

test('24 bits claro: os sete papéis e os fundos do mockup; os três tons que o mockup não tem são os propostos', () => {
    const t = criarTema({ profundidade: 24, tema: 'claro' });
    const papeis = ['identidade', 'destaque', 'dados', 'sucesso', 'aviso', 'erro', 'secundario'].map(p => t[p].toUpperCase());
    assert.deepEqual(papeis, ['#5B4FB8', '#A34B33', '#245C9C', '#2F6F36', '#7D5508', '#A3343F', '#6E695F']);
    assert.deepEqual(
        [t.linha, t.selecao, t.blocoConsola, t.faixaAviso].map(v => v.toUpperCase()),
        ['#CFCABF', '#EFEBE0', '#F1EEE5', '#F6EBCF']
    );
    // propostos na R136 (o mockup claro não usa --vb, --rb nem --ib); o dono vê-os antes de os fixar
    assert.deepEqual([t.faixaSucesso, t.faixaErro, t.faixaInfo].map(v => v.toUpperCase()), ['#E6F1DF', '#FAE7E7', '#E3EDF8']);
});

test('256 cores: índices `ansi256(n)` nos fundos (no escuro as faixas ficam sem preenchimento); 16 cores: só a linha tem cor', () => {
    for (const tema of ['escuro', 'claro']) {
        const t8 = criarTema({ profundidade: 8, tema });
        for (const f of FUNDOS) {
            if (tema === 'escuro' && f.startsWith('faixa')) assert.equal(t8[f], undefined, `escuro/256: ${f} sem preenchimento`);
            else assert.match(t8[f], /^ansi256\(\d+\)$/, `${tema}/256: ${f}`);
        }
        const t4 = criarTema({ profundidade: 4, tema });
        assert.equal(t4.linha, 'gray');
        for (const f of FUNDOS.filter(x => x !== 'linha')) assert.equal(t4[f], undefined, `${tema}/16: ${f} sem preenchimento`);
    }
});

test('sem cor: nenhum fundo nem linha tem valor', () => {
    for (const tema of ['escuro', 'claro']) {
        const t = criarTema({ profundidade: 0, tema });
        for (const f of FUNDOS) assert.equal(t[f], undefined, `${tema}/0: ${f}`);
    }
});

test('os fundos de realce de cada profundidade são distintos entre si, salvo a linha da faixa e o bloco, e do terminal', () => {
    for (const tema of ['escuro', 'claro']) {
        for (const profundidade of [24, 8]) {
            const t = criarTema({ profundidade, tema });
            const pintados = FUNDOS.filter(f => t[f] !== undefined);
            const faixas = pintados.filter(f => f.startsWith('faixa')).map(f => t[f]);
            if (faixas.length) assert.equal(new Set(faixas).size, 4, `${tema}/${profundidade}: as quatro faixas têm tons diferentes`);
            for (const f of pintados.filter(x => x !== 'linha')) {
                assert.notEqual(t[f].toUpperCase(), TERMINAL[tema].fundo, `${tema}/${profundidade}: ${f} não é o fundo do terminal`);
            }
        }
    }
});

for (const profundidade of [24, 8]) {
    for (const tema of ['escuro', 'claro']) {
        test(`contraste (${profundidade === 24 ? '24 bits' : '256 cores'}, ${tema}): papéis sobre o terminal e texto e papéis sobre os fundos de realce`, () => {
            const t = criarTema({ profundidade, tema });
            const { fundo, texto } = TERMINAL[tema];
            const minimo = MINIMO(profundidade);
            for (const p of PAPEIS) assert.ok(contraste(t[p], fundo) >= minimo, `${p} sobre o terminal: ${contraste(t[p], fundo).toFixed(2)}`);
            for (const f of FUNDOS.filter(x => x !== 'linha' && t[x] !== undefined)) {
                assert.ok(contraste(texto, t[f]) >= minimo, `texto sobre ${f}: ${contraste(texto, t[f]).toFixed(2)}`);
                assert.ok(contraste(t.secundario, t[f]) >= 4.4, `secundário sobre ${f}: ${contraste(t.secundario, t[f]).toFixed(2)}`);
                assert.ok(contraste(t.dados, t[f]) >= minimo, `dados sobre ${f}: ${contraste(t.dados, t[f]).toFixed(2)}`);
            }
            for (const [faixa, papel] of Object.entries(PAPEL_DA_FAIXA)) {
                if (t[faixa] === undefined) continue;
                assert.ok(contraste(t[papel], t[faixa]) >= minimo, `${papel} sobre ${faixa}: ${contraste(t[papel], t[faixa]).toFixed(2)}`);
            }
        });
    }
}
