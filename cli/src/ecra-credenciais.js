// Fluxo das credenciais no aspeto da CLI (R165, T3b; D107, D109 a D111, D178, D179): confirmar (se já há valores), utilizador (campo visível),
// palavra-passe (um asterisco por carácter) e escrever no `.env`. Substitui `fluxo-credenciais.js` e `campo-escondido.js` do estilo antigo.
// A palavra-passe só existe numa referência e como argumento de `escrever`: nunca vai para o estado do React nem é desenhada. R580 (D513, revê a D107): o estado só sabe
// quantos caracteres há, para desenhar um asterisco por cada um,
// e é apagada ao entregar, ao cancelar e ao desmontar. Uma mensagem de erro nunca se mostra, só um código de formato seguro.
import { createElement as h, useEffect, useRef, useState } from 'react';
import { Box, Text, usePaste } from 'ink';
import { useTeclas } from './saida.js';
import { ASPETO as T } from './aspeto.js';
import { Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, MIN_COLUNAS, MIN_LINHAS, Corpo, Painel, PAINEL_DA_DIREITA } from './pecas.js';
import { Rodape, branco, secao, linha } from './ecra-arranque.js';
import { vazio, inserir, apagarAntes, apagarAteInicio, apagarPalavra, mover, limparColadoVisivel, limparColadoSegredo } from './campo-texto.js';

const CODIGO_SEGURO = /^[a-z-]{3,30}$/;
const CAMPOS = { utilizador: 'O utilizador', 'palavra-passe': 'A palavra-passe' };
const MOTIVOS = {
    vazio: campo => `${campo} está vazi${campo.startsWith('A ') ? 'a' : 'o'}.`,
    'mudanca-de-linha': campo => `${campo} tem uma mudança de linha (vem muitas vezes de colar com Enter no fim).`,
    'carater-nulo': campo => `${campo} tem um carácter inválido.`,
    'sem-forma-segura': campo => `${campo} mistura aspas e acentos graves de um modo que não dá para guardar com segurança no .env.`
};
/** Só palavras de uma lista fechada passam (nunca texto livre, que podia ser o segredo). */
export function fraseDoMotivo(detalhe) {
    const campo = CAMPOS[detalhe?.campo];
    const motivo = MOTIVOS[detalhe?.motivo];
    return campo && motivo ? motivo(campo) : null;
}
const detalheSeguro = err => {
    const d = { campo: /** @type {any} */ (err)?.campo, motivo: /** @type {any} */ (err)?.motivo };
    return fraseDoMotivo(d) ? d : null;
};

const TECLAS = {
    confirmar: [['Enter', 'substitui'], ['Esc', 'mantém'], ['Ctrl+C', 'sair']],
    utilizador: [['Enter', 'confirma'], ['Esc', 'cancela'], ['Ctrl+C', 'sair']],
    palavra: [['Enter', 'guarda'], ['Esc', 'cancela'], ['Ctrl+C', 'sair']],
    feito: [['Enter', 'continua'], ['Ctrl+C', 'sair']],
    erro: [['Enter', 'volta'], ['Ctrl+C', 'sair']]
};

/** O que o campo da palavra-passe tem além dos asteriscos: a borda e a folga dos dois lados, o rótulo com o espaço e o cursor. */
const FORA_DOS_ASTERISCOS = 4 + 'Palavra-passe: '.length + 1;

function Campo({ rotulo, valor = '', cursor = valor.length }) {
    return h(Box, { key: 'campo', paddingX: 1 }, h(Text, null,
        h(Text, { color: T.dados, bold: true }, `${rotulo} `),
        h(Text, { color: T.texto }, `${valor.slice(0, cursor)}▏${valor.slice(cursor)}`)));
}

/** R214 (U6f): o painel da direita (a 100×30 ou mais), texto fixo por passo. Nunca diz o que se escreve (D107) e não nomeia o `config.json`. */
const PAINEL = {
    confirmar: ['Substituir apaga os valores que lá estão.', 'Esc mantém-nos como estão.'],
    utilizador: ['Fica no .env, neste computador.', 'Nada sai daqui.'],
    palavra: ['Fica no .env, neste computador.', 'O texto nunca se mostra.'],
    feito: ['Guardadas no .env, só neste computador.', 'Enter continua.'],
    erro: ['Nada foi alterado.', 'Enter volta.']
};

function PainelDasCredenciais({ passo }) {
    return h(Painel, { nome: 'Onde fica', largura: PAINEL_DA_DIREITA, cresce: true },
        ...(PAINEL[passo] ?? PAINEL.erro).map((l, i) => h(Text, { key: `p${i}`, color: i === 0 ? T.texto : T.secundario }, l)));
}

/**
 * O ecrã puro de cada passo. `texto` é o do campo visível (o utilizador); da palavra-passe só chega aqui `quantos` caracteres tem.
 * @param {{ modo: string, hora?: string, passo: 'confirmar' | 'utilizador' | 'palavra' | 'feito' | 'erro', codigo?: string, detalhe?: { campo?: string, motivo?: string } | null, texto?: string, cursor?: number, colado?: boolean, quantos?: number, colunas: number, linhas: number }} props
 */
export function EcraCredenciais({ modo, hora = '', passo, codigo = '', detalhe = null, texto = '', cursor = texto.length, colado = false, quantos = 0, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS; // R214 (U6f): duas colunas, como o estado e as turmas
    let corpo;
    if (passo === 'confirmar') corpo = [linha('aviso', h(Text, { color: T.aviso }, 'Já há credenciais preenchidas. Substituir apaga as que lá estão.'))];
    else if (passo === 'utilizador') corpo = [Campo({ rotulo: 'Utilizador:', valor: texto, cursor }), branco('sp-c'), linha('dica', h(Text, { color: T.secundario }, 'O utilizador vê-se enquanto escreves.'))];
    else if (passo === 'palavra') corpo = [Campo({ rotulo: 'Palavra-passe:', valor: '*'.repeat(Math.max(0, Math.min(quantos, (largo ? colunas - PAINEL_DA_DIREITA : colunas) - FORA_DOS_ASTERISCOS))) }), colado ? linha('colado', h(Text, { color: T.sucesso }, '✓ colado')) : branco('sp-c'), linha('dica', h(Text, { color: T.secundario }, 'Aparece um asterisco por cada carácter.'))];
    else if (passo === 'feito') corpo = [linha('feito', h(Text, { color: T.sucesso }, '✓ Credenciais guardadas no .env.'))];
    else {
        const frase = fraseDoMotivo(detalhe);
        corpo = [linha('erro', h(Text, { color: T.vermelho }, `✗ Não foi possível escrever o .env (${codigo}). Nada foi alterado.`)),
            ...(frase ? [linha('motivo', h(Text, { color: T.texto }, frase)), linha('como', h(Text, { color: T.secundario }, 'Carrega em Enter para voltar e escreve outra vez o utilizador e a palavra-passe.'))] : [])];
    }
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Corpo, { key: 'corpo', colunas, direita: largo ? h(PainelDasCredenciais, { passo }) : null, elementos: [secao('credenciais', 'Credenciais', interior), ...corpo] }),
        h(Rodape, { key: 'rodape', teclas: TECLAS[passo] ?? TECLAS.erro }));
}

/**
 * O fluxo: trata as teclas (todas são dele enquanto está aberto) e chama `escrever` uma vez, com a palavra-passe como argumento.
 * @param {{ modo: string, hora?: string, credenciais: { utilizador: boolean, palavraPasse: boolean }, escrever: (pedido: { utilizador: string, palavraPasse: string, substituir: boolean }) => any, aoTerminar: (escreveu: boolean) => void, colunas: number, linhas: number }} props
 */
export function FluxoCredenciais({ modo, hora, credenciais, escrever, aoTerminar, colunas, linhas }) {
    const jaHa = Boolean(credenciais.utilizador || credenciais.palavraPasse);
    const [passo, definirPasso] = useState(jaHa ? 'confirmar' : 'utilizador');
    const [campo, definirCampo] = useState(vazio());
    const [colado, definirColado] = useState(false);
    const [quantos, definirQuantos] = useState(0);
    const [codigo, definirCodigo] = useState('');
    const [detalhe, definirDetalhe] = useState(null);
    const utilizador = useRef('');
    const segredo = useRef('');
    useEffect(() => () => { segredo.current = ''; }, []);
    const cancelar = () => { segredo.current = ''; aoTerminar(false); };
    const guardar = () => {
        const palavraPasse = segredo.current;
        segredo.current = '';
        try { escrever({ utilizador: utilizador.current, palavraPasse, substituir: jaHa }); definirPasso('feito'); } catch (err) {
            const c = /** @type {any} */ (err)?.codigo;
            definirCodigo(typeof c === 'string' && CODIGO_SEGURO.test(c) ? c : 'erro-desconhecido');
            definirDetalhe(detalheSeguro(err));
            definirPasso('erro');
        }
    };
    const visivel = passo === 'utilizador';
    const editavel = visivel || passo === 'palavra';
    const editar = (f, ...args) => { // a mesma edição nos dois campos; a palavra-passe vive na referência e o cursor fica no fim
        if (visivel) definirCampo(c => f(c, ...args));
        else segredo.current = f({ t: segredo.current, c: segredo.current.length }, ...args).t;
        definirQuantos([...segredo.current].length);
        definirColado(false);
    };
    usePaste(texto => {
        if (visivel) { const limpo = limparColadoVisivel(texto); if (limpo) editar(inserir, limpo); } else {
            const limpo = limparColadoSegredo(texto);
            if (limpo) { editar(inserir, limpo); definirColado(true); }
        }
    }, { isActive: editavel });
    useTeclas((entrada, tecla) => {
        if (passo === 'confirmar') { if (tecla.return) definirPasso('utilizador'); else if (tecla.escape) cancelar(); return; }
        if (passo === 'feito') { if (tecla.return || tecla.escape) aoTerminar(true); return; }
        if (passo === 'erro') { if (tecla.return || tecla.escape) cancelar(); return; }
        if (tecla.escape) { cancelar(); return; }
        if (tecla.return) {
            if (visivel) { const nome = campo.t.trim(); if (nome) { utilizador.current = nome; definirCampo(vazio()); definirPasso('palavra'); } } else if (segredo.current.length) guardar();
        } else if (tecla.ctrl && entrada === 'u') editar(apagarAteInicio);
        else if (tecla.ctrl && entrada === 'w') editar(apagarPalavra);
        else if (tecla.leftArrow || tecla.rightArrow) { if (visivel) definirCampo(c => mover(c, tecla.leftArrow ? -1 : 1)); } // na palavra-passe o cursor fica sempre no fim (D107)
        else if (tecla.backspace || tecla.delete) editar(apagarAntes);
        else if (entrada && !tecla.ctrl && !tecla.meta && !tecla.tab) editar(inserir, entrada);
    });
    return h(EcraCredenciais, { modo, hora, passo, codigo, detalhe, texto: campo.t, cursor: campo.c, colado, quantos, colunas, linhas });
}
