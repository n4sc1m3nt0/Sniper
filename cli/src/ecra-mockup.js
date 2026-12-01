// Galeria `--mockup` (R143, D153): o mockup em Ink. Um índice dos 20 ecrãs da 2.ª versão e cada ecrã, desenhado pelos
// componentes reais com dados fixos quando já está desenhado, ou uma ficha a dizer o que falta e de que decisões depende.
// Não lê nada e nada daqui é estado real (princípio 4).
import { createElement as h, useState, useEffect } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import { TEMA } from './tema.js';
import { Ecra } from './ecra.js';
import { Painel, LinhaSelecionada } from './componentes.js';
import { ECRAS, janela } from './mockup-catalogo.js';

const LINHAS_FORA_DA_LISTA = 8; // cabeçalho (2), rodapé (2), título do painel e borda de baixo (2) e uma folga de 2

/** O índice: uma linha por ecrã, com a situação à direita; a janela segue o selecionado. */
export function IndiceMockup({ colunas, linhas, modo, versao, selecionado }) {
    const { inicio, fim } = janela(ECRAS.length, selecionado, Math.max(3, linhas - LINHAS_FORA_DA_LISTA));
    const largura = colunas - 6; // Ecra (2) + borda do painel (2) + margem do painel (2)
    return h(Ecra, { colunas, linhas, modo, nome: 'Sniper', versao, contexto: 'Mockup · índice', teclas: '↑↓ escolhe · Enter abre · q sai' },
        h(Painel, { titulo: 'Ecrãs do mockup', contador: `${selecionado + 1}/${ECRAS.length}`, ativo: true },
            ECRAS.slice(inicio, fim).map((e, i) => h(LinhaSelecionada, {
                key: e.id, nome: `${e.id} · ${e.titulo}`, detalhe: e.situacao === 'desenhado' ? 'desenhado' : 'por desenhar', selecionada: inicio + i === selecionado, largura
            }))),
        h(Text, { color: TEMA.secundario, wrap: 'truncate-end' }, 'Nada daqui é estado real: os ecrãs desenhados usam dados fixos.'));
}

function FichaPorDesenhar({ ecra, colunas, linhas, modo, versao }) {
    return h(Ecra, { colunas, linhas, modo, nome: 'Sniper', versao, contexto: `Mockup · ecrã ${ecra.id}`, teclas: 'i índice · ← → muda' },
        h(Painel, { titulo: `Ecrã ${ecra.id} · por desenhar`, tom: 'aviso' },
            h(Text, { color: TEMA.texto, bold: true, wrap: 'wrap' }, ecra.titulo),
            h(Text, { color: TEMA.texto, wrap: 'wrap' }, `O mockup mostra: ${ecra.resumo}.`),
            h(Text, { color: TEMA.secundario, wrap: 'wrap' }, ecra.depende.length ? `Depende de: ${ecra.depende.join(', ')} (ROADMAP.md).` : 'Nenhuma decisão pendente.'),
            ecra.nota ? h(Text, { color: TEMA.info, wrap: 'wrap' }, ecra.nota) : h(Text, { color: TEMA.secundario, wrap: 'wrap' }, 'Ainda não está desenhado em Ink: entra ronda a ronda.')));
}

/** Um ecrã do mockup: o desenhado (uma linha mais baixo, para a barra da galeria) ou a ficha do que falta. */
export function EcraMockup({ colunas, linhas, modo, versao, posicao }) {
    const ecra = ECRAS[posicao];
    const barra = h(Box, { paddingX: 1 }, h(Text, { color: TEMA.secundario, wrap: 'truncate-end' },
        `Mockup ${posicao + 1} de ${ECRAS.length} · ecrã ${ecra.id} · ← → muda · i índice · q sai · nada daqui é estado real`));
    const corpo = { colunas, linhas: linhas - 1, versao };
    return h(Box, { flexDirection: 'column', width: colunas, height: linhas },
        ecra.desenhar ? ecra.desenhar({ ...corpo, modo }) : h(FichaPorDesenhar, { ecra, ...corpo, modo: ecra.modo }), // a ficha usa o modo do ecrã do mockup
        barra);
}

/** A app do `--mockup`: mede o terminal, redesenha ao redimensionar; ↑↓ e Enter no índice, ← → e i nos ecrãs, q sai. */
export function AppMockup({ modo, versao }) {
    const { exit } = useApp();
    const { stdout } = useStdout();
    const medir = () => ({ colunas: stdout.columns || 80, linhas: stdout.rows || 24 });
    const [tamanho, definirTamanho] = useState(medir);
    const [vista, definirVista] = useState({ noIndice: true, posicao: 0 });
    useEffect(() => {
        const aoRedimensionar = () => definirTamanho(medir());
        stdout.on('resize', aoRedimensionar);
        return () => { stdout.off('resize', aoRedimensionar); };
    }, [stdout]);
    useInput((tecla, chave) => {
        if (tecla === 'q') { exit(); return; }
        const mover = passo => definirVista(v => ({ ...v, posicao: Math.min(ECRAS.length - 1, Math.max(0, v.posicao + passo)) }));
        if (vista.noIndice) {
            if (chave.upArrow) mover(-1);
            else if (chave.downArrow) mover(1);
            else if (chave.return) definirVista(v => ({ ...v, noIndice: false }));
            else if (chave.escape) exit();
        } else if (chave.leftArrow) mover(-1);
        else if (chave.rightArrow) mover(1);
        else if (tecla === 'i' || chave.escape) definirVista(v => ({ ...v, noIndice: true }));
    });
    return vista.noIndice
        ? h(IndiceMockup, { ...tamanho, modo, versao, selecionado: vista.posicao })
        : h(EcraMockup, { ...tamanho, modo, versao, posicao: vista.posicao });
}
