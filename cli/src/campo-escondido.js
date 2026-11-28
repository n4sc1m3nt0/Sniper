// Campo de texto sem eco, para a palavra-passe (docs/DESIGN-CLI.md, peças comuns).
// O que se escreve fica só numa referência: nunca vai para o estado do React, nunca é
// desenhado (nem asteriscos nem a contagem) e é apagado ao entregar ou cancelar.
import { createElement as h, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import { TEMA } from './tema.js';

export function CampoEscondido({ rotulo, onSubmeter, onCancelar }) {
    const valor = useRef('');

    useInput((entrada, tecla) => {
        if (tecla.return) {
            if (valor.current.length === 0) return;
            const entregue = valor.current;
            valor.current = '';
            onSubmeter(entregue);
        } else if (tecla.escape) {
            valor.current = '';
            if (onCancelar) onCancelar();
        } else if (tecla.backspace || tecla.delete) {
            valor.current = valor.current.slice(0, -1);
        } else if (entrada && !tecla.ctrl && !tecla.meta && !tecla.tab) {
            valor.current += entrada;
        }
    });

    return h(Box, { flexDirection: 'column' },
        h(Text, null,
            h(Text, { color: TEMA.identidade, bold: true }, `${rotulo} `),
            h(Text, { color: TEMA.identidade }, '█')),
        h(Text, { color: TEMA.atenuado }, 'O que escreves não aparece no ecrã. Enter confirma, Esc cancela'));
}
