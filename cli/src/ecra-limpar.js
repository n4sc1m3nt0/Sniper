// R591 (D526): o ecrã que limpa as configurações, com ou sem as credenciais. Diz o que sai e o que fica, pede o «sim» escrito e, no fim, reabre o sniper como da primeira vez.
// Não lê nem apaga nada: quem o faz vem por parâmetro (`limpar-configuracoes.js`).
import { createElement as h, useState } from 'react';
import { Box, Text } from 'ink';
import { useTeclas } from './saida.js';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, Corpo, quebrarEmLinhas } from './pecas.js';
import { Tecla } from './ecra-ensaio.js';
import { editarComTecla, vazio } from './campo-texto.js';

export const OPCOES_DA_LIMPEZA = Object.freeze([
    { comCredenciais: false, nome: 'Manter as credenciais', texto: 'a conta da universidade continua guardada' },
    { comCredenciais: true, nome: 'Incluir as credenciais', texto: 'apaga também a conta da universidade e a sessão' }
]);
/** Porque não se limpou, ou não se pode limpar. */
const MOTIVOS = {
    'hora-h': 'A limpeza está indisponível perto da hora H: de 3 horas antes a 2 horas depois de uma abertura.',
    'conta-em-uso': 'A conta está a ser usada por uma ferramenta do sniper. A limpeza fica disponível quando ela terminar.',
    agendador: 'O agendador está a correr. É necessário pará-lo antes da limpeza (Ctrl+C no terminal dele).',
    automacao: 'Não foi possível desativar o arranque automático ou a verificação diária.',
    env: 'Não foi possível repor o ficheiro das credenciais sem as perder.'
};
export const textoDoMotivo = (/** @type {string} */ codigo) => MOTIVOS[codigo] ?? 'Não foi possível concluir a limpeza.';

export const estadoInicial = () => ({ indice: 0, fase: 'escolher', campo: vazio(), recusado: false, limpar: null });

/** Puro. Com `limpar` preenchido, quem abriu o ecrã faz essa limpeza. @param {any} e @param {{ tecla: string, chave: any }} t */
export function reduzirLimpeza(e, { tecla, chave }) {
    if (e.fase === 'escolher') {
        if (chave.upArrow || chave.downArrow) return { ...e, indice: chave.upArrow ? 0 : 1 };
        return chave.return ? { ...e, fase: 'pedir', campo: vazio(), recusado: false } : e;
    }
    if (chave.return) return e.campo.t.trim().toLowerCase() === 'sim' ? { ...e, limpar: { comCredenciais: OPCOES_DA_LIMPEZA[e.indice].comCredenciais } } : { ...e, campo: vazio(), recusado: true };
    const campo = editarComTecla(e.campo, tecla, chave, { maximo: 10 });
    return campo ? { ...e, campo, recusado: false } : e;
}

const SAEM = 'As turmas e as preferências, a hora H, os perfis, as propostas, as leituras da conta, o arranque automático e a verificação diária.';
const FICAM = 'Os registos, os relatórios, as evidências das gravações, os calendários e a ligação deste computador à conta do sniper.';

/** @param {{ modo: string, hora: string, colunas: number, linhas: number, estado: any, bloqueio?: { codigo: string } | null, erro?: { codigo: string, desligada?: boolean } | null, resultado?: any }} props `estado.fase`: escolher, pedir, a-limpar ou feito */
export function EcraLimpar({ modo, hora, colunas, linhas, estado, bloqueio = null, erro = null, resultado = null }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const largura = colunas - 4; // dentro da moldura; as linhas partem-se aqui, para nenhuma começar por um espaço
    const linha = (/** @type {string} */ chave, /** @type {string} */ cor, /** @type {string} */ texto) => h(Box, { key: chave, flexDirection: 'column', paddingX: 1 }, ...quebrarEmLinhas(texto, largura).map((l, i) => h(Text, { key: i, color: cor, wrap: 'truncate-end' }, l || ' ')));
    const branco = (/** @type {string} */ chave) => linha(chave, T.texto, ' '), { fase, indice, campo } = estado, opcao = OPCOES_DA_LIMPEZA[indice];
    const lista = (/** @type {string} */ chave, /** @type {string} */ cor, /** @type {string} */ nome, /** @type {string} */ texto) => h(Box, { key: chave, paddingX: 1 }, h(Box, { width: 11, flexShrink: 0 }, h(Text, { color: cor, bold: true }, nome)), h(Box, { flexDirection: 'column' }, ...quebrarEmLinhas(texto, largura - 11).map((l, i) => h(Text, { key: i, color: T.texto, wrap: 'truncate-end' }, l))));
    const oQueSai = [
        lista('saem', T.aviso, 'Apagado', opcao.comCredenciais ? `${SAEM} O utilizador, a palavra-passe e a sessão guardada.` : SAEM),
        lista('ficam', T.sucesso, 'Mantido', opcao.comCredenciais ? FICAM : `As credenciais. ${FICAM}`)
    ];
    const corpo = bloqueio ? [linha('bloqueio', T.aviso, textoDoMotivo(bloqueio.codigo))]
        : fase === 'escolher' ? [
            linha('i1', T.texto, 'Repõe o sniper como na primeira utilização.'),
            branco('sp1'),
            ...OPCOES_DA_LIMPEZA.map((o, i) => h(Box, { key: o.nome, paddingX: 1 }, h(Box, realce(i === indice), h(Text, { wrap: 'truncate-end' },
                h(Text, { color: T.marca }, i === indice ? '▌ ' : '  '), h(Text, { color: T.texto, bold: i === indice }, o.nome.padEnd(25)), h(Text, { color: T.secundario }, o.texto))))),
            branco('sp2'), ...oQueSai,
            ...(erro ? [branco('sp3'), linha('erro', T.aviso, `Nada foi apagado. ${textoDoMotivo(erro.codigo)}${erro.desligada ? ' O arranque automático já tinha sido desativado: volta a ativá-lo na linha Automação.' : ''}`)] : [])]
        : fase === 'pedir' ? [
            ...oQueSai, branco('sp1'),
            linha('aviso', T.vermelho, 'A limpeza não se pode desfazer.'),
            branco('sp2'),
            h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.aviso, bold: true }, `Escreve sim e carrega em Enter para limpar${opcao.comCredenciais ? ', credenciais incluídas' : ''}: `), h(Text, { color: T.texto }, `${campo.t.slice(0, campo.c)}▏${campo.t.slice(campo.c)}`))),
            ...(estado.recusado ? [linha('recusado', T.secundario, 'Faltou o «sim»: nada mudou.')] : [])]
        : fase === 'a-limpar' ? [linha('a', T.texto, 'A limpar as configurações…'), linha('a2', T.secundario, 'O macOS pode pedir a palavra-passe do computador para cancelar os despertares agendados.')]
        : [
            linha('f', T.sucesso, '✓ Configurações limpas.'),
            linha('f2', T.texto, opcao.comCredenciais ? 'As credenciais também foram apagadas.' : 'As credenciais foram mantidas e o modo voltou a simulação.'),
            ...(resultado?.porConfirmar ? [linha('f3', T.aviso, 'Foi mantido o registo de uma inscrição por confirmar, para não se repetir a gravação.')] : []),
            ...(resultado?.despertares === false ? [linha('f4', T.aviso, 'Os despertares agendados do Mac não foram cancelados: o computador ainda acorda, sem iniciar o sniper.')] : []),
            ...(resultado?.porApagar?.length ? [linha('f5', T.aviso, `Não foi possível apagar: ${resultado.porApagar.join(', ')}.`)] : []),
            branco('sp1'), linha('f6', T.secundario, 'O sniper reabre com as boas-vindas.')];
    const teclas = bloqueio ? [['Esc', 'volta']] : fase === 'escolher' ? [['↑↓', 'escolhe'], ['Enter', 'continua'], ['Esc', 'volta']] : fase === 'pedir' ? [['Enter', 'confirma'], ['Esc', 'volta']] : fase === 'feito' ? [['Enter', 'reabre o sniper']] : [];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior: colunas - 2 }),
        h(Corpo, { key: 'corpo', colunas, elementos: [h(Titulo, { key: 'titulo', nome: 'Limpar configurações' }), ...corpo] }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...[...teclas, ['Ctrl+C', 'sair']].map(([tecla, texto]) => h(Tecla, { key: tecla, tecla, texto })))));
}

/** @param {{ bloqueio: { codigo: string } | null, limpar: (pedido: { comCredenciais: boolean }) => Promise<any>, reabrir: () => void, aoTerminar: () => void, [outro: string]: any }} props `aoTerminar`: volta atrás sem ter limpo */
export function FluxoLimpar({ bloqueio, limpar, reabrir, aoTerminar, ...resto }) {
    const [estado, definirEstado] = useState(estadoInicial), [erro, definirErro] = useState(/** @type {any} */ (null)), [resultado, definirResultado] = useState(/** @type {any} */ (null));
    useTeclas((tecla, chave) => {
        if (estado.fase === 'a-limpar') return;
        if (estado.fase === 'feito') { if (chave.return) reabrir(); return; }
        if (chave.escape) { if (estado.fase === 'pedir') definirEstado({ ...estado, fase: 'escolher' }); else aoTerminar(); return; }
        if (bloqueio) return;
        definirErro(null);
        const seguinte = reduzirLimpeza(estado, { tecla, chave });
        if (!seguinte.limpar) { definirEstado(seguinte); return; }
        definirEstado({ ...seguinte, fase: 'a-limpar' });
        limpar(seguinte.limpar).then(r => { definirResultado(r); definirEstado({ ...seguinte, fase: 'feito', limpar: null }); }, err => { definirErro({ codigo: err?.codigo ?? 'desconhecido', desligada: err?.desligada }); definirEstado({ ...estadoInicial(), indice: seguinte.indice }); });
    });
    return h(EcraLimpar, { ...(/** @type {any} */ (resto)), estado, bloqueio, erro, resultado });
}
