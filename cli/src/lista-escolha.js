// Lista de escolha (docs/DESIGN-CLI.md, peças comuns): uma opção ou várias.
// Na escolha múltipla a ordem das marcas é a ordem das opções (a lista de preferências).
// O estado vive numa referência: duas teclas seguidas antes de redesenhar (tecla premida,
// texto colado) têm de ver o estado já atualizado pela anterior.
import { createElement as h, useReducer, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import { TEMA, SIMBOLOS } from './tema.js';

export function ListaEscolha({ itens, onEscolher, multipla = false }) {
    const estado = useRef({ cursor: 0, marcadas: [] });
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const ultimo = itens.length - 1;
    const cursor = Math.min(estado.current.cursor, Math.max(ultimo, 0));

    useInput((entrada, tecla) => {
        if (itens.length === 0) return;
        const atual = estado.current;
        atual.cursor = Math.min(atual.cursor, ultimo);
        if (tecla.upArrow) atual.cursor = Math.max(0, atual.cursor - 1);
        else if (tecla.downArrow) atual.cursor = Math.min(ultimo, atual.cursor + 1);
        else if (multipla && entrada === ' ') {
            const valor = itens[atual.cursor].valor;
            atual.marcadas = atual.marcadas.includes(valor) ? atual.marcadas.filter(m => m !== valor) : [...atual.marcadas, valor];
        } else if (tecla.return) {
            if (!multipla) onEscolher(itens[atual.cursor].valor);
            else if (atual.marcadas.length > 0) onEscolher([...atual.marcadas]);
            return;
        } else return;
        redesenhar();
    });

    if (itens.length === 0) return h(Text, { color: TEMA.aviso }, 'Sem opções');

    return h(Box, { flexDirection: 'column' }, itens.map((item, i) => {
        const aqui = i === cursor;
        const ordem = estado.current.marcadas.indexOf(item.valor);
        return h(Text, { key: item.valor, color: aqui ? TEMA.identidade : TEMA.texto },
            aqui ? `${SIMBOLOS.cursor} ` : '  ',
            multipla ? (ordem >= 0 ? `${SIMBOLOS.escolhido} ${ordem + 1} ` : `${SIMBOLOS.porFazer} `) : '',
            item.nome,
            item.detalhe ? h(Text, { color: TEMA.atenuado }, `  ${item.detalhe}`) : null);
    }));
}
