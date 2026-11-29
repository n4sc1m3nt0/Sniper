// Fluxo de credenciais do ecrã de arranque (D107, D109 a D111): confirmar (se já há valores),
// utilizador (campo visível), palavra-passe (campo escondido, sem eco) e escrever no `.env`.
// A palavra-passe só existe como argumento de `onSubmeter` e vai direta para `escrever`: nunca é
// guardada no estado do React nem desenhada, e uma mensagem de erro nunca é mostrada, só um código.
import { createElement as h, useRef, useState } from 'react';
import { Text, useInput } from 'ink';
import { TEMA } from './tema.js';
import { Painel } from './componentes.js';
import { CampoEscondido } from './campo-escondido.js';

const CODIGO_SEGURO = /^[a-z-]{3,30}$/;

function CampoTexto({ rotulo, onSubmeter, onCancelar }) {
    const [texto, definirTexto] = useState('');
    useInput((entrada, tecla) => {
        if (tecla.return) { if (texto.trim()) onSubmeter(texto.trim()); }
        else if (tecla.escape) onCancelar();
        else if (tecla.backspace || tecla.delete) definirTexto(t => t.slice(0, -1));
        else if (entrada && !tecla.ctrl && !tecla.meta && !tecla.tab) definirTexto(t => t + entrada);
    });
    return h(Text, null, h(Text, { color: TEMA.identidade, bold: true }, `${rotulo} `), h(Text, { color: TEMA.texto }, `${texto}▏`));
}

function Passo({ aoEnter, aoEsc, children }) {
    useInput((_, tecla) => { if (tecla.return) aoEnter?.(); else if (tecla.escape) aoEsc?.(); });
    return children;
}

/** @param {{ credenciais: { utilizador: boolean, palavraPasse: boolean }, escrever: (pedido: { utilizador: string, palavraPasse: string, substituir: boolean }) => any, aoTerminar: (escreveu: boolean) => void }} props */
export function FluxoCredenciais({ credenciais, escrever, aoTerminar }) {
    const jaHa = Boolean(credenciais.utilizador || credenciais.palavraPasse);
    const [passo, definirPasso] = useState(jaHa ? 'confirmar' : 'utilizador');
    const [codigo, definirCodigo] = useState('');
    const utilizador = useRef('');
    const cancelar = () => aoTerminar(false);
    const guardar = palavraPasse => {
        try { escrever({ utilizador: utilizador.current, palavraPasse, substituir: jaHa }); definirPasso('feito'); } catch (err) {
            const c = /** @type {any} */ (err)?.codigo;
            definirCodigo(typeof c === 'string' && CODIGO_SEGURO.test(c) ? c : 'erro-desconhecido');
            definirPasso('erro');
        }
    };
    let corpo;
    if (passo === 'confirmar') {
        corpo = h(Passo, { aoEnter: () => definirPasso('utilizador'), aoEsc: cancelar },
            h(Text, { color: TEMA.aviso, wrap: 'wrap' }, 'Já há credenciais preenchidas. Enter substitui, Esc mantém.'));
    } else if (passo === 'utilizador') {
        corpo = h(CampoTexto, { rotulo: 'Utilizador:', onSubmeter: valor => { utilizador.current = valor; definirPasso('palavra'); }, onCancelar: cancelar });
    } else if (passo === 'palavra') {
        corpo = h(CampoEscondido, { rotulo: 'Palavra-passe:', onSubmeter: guardar, onCancelar: cancelar });
    } else if (passo === 'feito') {
        corpo = h(Passo, { aoEnter: () => aoTerminar(true), aoEsc: () => aoTerminar(true) },
            h(Text, { color: TEMA.sucesso }, 'Credenciais guardadas no .env. Enter continua.'));
    } else {
        corpo = h(Passo, { aoEnter: cancelar, aoEsc: cancelar },
            h(Text, { color: TEMA.erro, wrap: 'wrap' }, `Não consegui escrever o .env (${codigo}). Nada foi alterado. Enter volta.`));
    }
    return h(Painel, { titulo: 'Credenciais', ativo: true }, corpo);
}
