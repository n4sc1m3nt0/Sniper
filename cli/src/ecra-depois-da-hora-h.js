// R549 (D478): o ecrã da linha Vagas das Configurações: o que o sniper faz, depois da hora H, com as UCs que ficaram por inscrever. O Enter grava a
// opção escolhida; a de inscrever sozinho pede o «sim» escrito, como tudo o que pode gravar no site. O ecrã não lê nem escreve: quem o faz vem por parâmetro.
import { createElement as h, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, comIA } from './pecas.js';
import { Tecla, linha } from './ecra-ensaio.js';
import { editarComTecla, vazio } from './campo-texto.js';

/** `resumo` é o que a linha das Configurações mostra. */
export const OPCOES_DEPOIS = Object.freeze([
    { valor: 'avisar', nome: 'Só avisar', resumo: 'só avisar', texto: 'recebes um aviso quando abrir uma vaga; inscreves-te tu' },
    { valor: 'inscrever', nome: 'Inscrever-me', resumo: 'inscrever-me', texto: 'apanha a vaga nas UCs onde ficaste sem turma' },
    { valor: 'nada', nome: 'Não procurar', resumo: 'não procurar', texto: 'o sniper acaba na hora H' }
]);
export const resumoDaOpcao = valor => OPCOES_DEPOIS.find(o => o.valor === valor)?.resumo ?? null;

const ERROS = {
    'sem-config': 'Ainda não tens configuração. Escolhe primeiro as turmas.',
    'config-ilegivel': 'Não consegui ler a tua configuração. Ficou como estava.',
    'sem-permissao': 'Não tenho permissão para gravar a configuração. Ficou como estava.',
    'sem-espaco': 'Não há espaço no disco. Ficou como estava.'
};
export const textoDoErro = codigo => ERROS[codigo] ?? 'Não consegui gravar a opção. Confirma o que está escolhido e tenta outra vez.';

export const estadoInicial = atual => ({ indice: Math.max(0, OPCOES_DEPOIS.findIndex(o => o.valor === atual)), fase: 'escolher', campo: vazio(), recusado: false, gravar: null });

/** Puro. Com `gravar` preenchido, quem abriu o ecrã grava esse valor. @param {any} e @param {{ tecla: string, chave: any }} t */
export function reduzirDepois(e, { tecla, chave }) {
    if (e.fase === 'escolher') {
        if (chave.upArrow || chave.downArrow) return { ...e, indice: Math.min(OPCOES_DEPOIS.length - 1, Math.max(0, e.indice + (chave.upArrow ? -1 : 1))) };
        if (!chave.return) return e;
        const { valor } = OPCOES_DEPOIS[e.indice];
        return valor === 'inscrever' ? { ...e, fase: 'pedir', campo: vazio(), recusado: false } : { ...e, gravar: valor };
    }
    if (chave.return) return e.campo.t.trim().toLowerCase() === 'sim' ? { ...e, gravar: 'inscrever' } : { ...e, campo: vazio(), recusado: true };
    const campo = editarComTecla(e.campo, tecla, chave, { maximo: 10 });
    return campo ? { ...e, campo, recusado: false } : e;
}

/** @param {{ modo: string, hora: string, colunas: number, linhas: number, atual: string | null, estado: any, erro?: string | null }} props */
export function EcraDepoisDaHoraH({ modo, hora, colunas, linhas, atual, estado, erro = null }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas, q: false });
    const interior = colunas - 2;
    const branco = chave => linha(chave, T.texto, ' ');
    const real = modo === 'gravacao';
    const corpo = estado.fase === 'escolher' ? [
        linha('i1', T.texto, 'Se alguma UC ficar por inscrever na hora H, o sniper continua à procura de vaga nela durante 7 dias.'),
        branco('sp1'),
        ...OPCOES_DEPOIS.map((o, i) => h(Box, { key: o.valor, paddingX: 1 }, h(Box, realce(i === estado.indice), h(Text, { wrap: 'truncate-end' },
            h(Text, { color: T.marca }, i === estado.indice ? '▌ ' : '  '), h(Text, { color: T.sucesso }, o.valor === atual ? '✓ ' : '  '),
            h(Text, { color: T.texto, bold: i === estado.indice }, o.nome.padEnd(14)), h(Text, { color: T.secundario }, o.texto))))),
        branco('sp2'),
        linha('i2', T.secundario, 'O computador tem de ficar ligado. Se o sniper já anda à procura, passa a seguir a escolha nova em poucos minutos.')
    ] : [
        h(Box, { key: 'p1', paddingX: 1 }, h(Text, { color: real ? T.vermelho : T.dados, wrap: 'wrap' }, ...comIA(real
            ? 'GRAVAÇÃO REAL: quando abrir uma vaga, o sniper inscreve-te na tua conta sem voltar a perguntar.'
            : 'SIMULAÇÃO: enquanto estiveres em simulação não procura nem grava nada. Quem arma a gravação real é o iA (i).'))),
        linha('p2', T.texto, 'Só nas UCs onde não tens turma, e só nas turmas que escolheste, por essa ordem. Nunca troca uma turma que já tens.'),
        branco('sp1'),
        h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.aviso, bold: true }, 'Escreve sim e carrega em Enter para guardar: '), h(Text, { color: T.texto }, `${estado.campo.t.slice(0, estado.campo.c)}▏${estado.campo.t.slice(estado.campo.c)}`))),
        ...(estado.recusado ? [linha('recusado', T.secundario, 'Não guardei: faltou o «sim».')] : [])
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        branco('sp'),
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'Vagas depois da hora H', largura: interior })),
        ...corpo,
        ...(erro ? [branco('sp3'), h(Box, { key: 'erro', paddingX: 1 }, h(Text, { color: T.aviso, wrap: 'wrap' }, textoDoErro(erro)))] : []),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Tecla, { tecla: 'Esc', texto: 'volta sem mudar' }), h(Tecla, { tecla: 'Enter', texto: 'guarda' }), h(Tecla, { tecla: 'Ctrl+C', texto: 'sai' }))));
}

/** @param {{ atual: string | null, gravar: (valor: string) => unknown, aoTerminar: () => void, [outro: string]: any }} props `aoTerminar`: volta às Configurações, tenha gravado ou não */
export function FluxoDepoisDaHoraH({ atual, gravar, aoTerminar, ...resto }) {
    const [estado, definirEstado] = useState(() => estadoInicial(atual));
    const [erro, definirErro] = useState(/** @type {string | null} */ (null));
    useInput((tecla, chave) => {
        if (chave.escape) { aoTerminar(); return; }
        definirErro(null);
        const seguinte = reduzirDepois(estado, { tecla, chave });
        if (!seguinte.gravar) { definirEstado(seguinte); return; }
        try { gravar(seguinte.gravar); aoTerminar(); } catch (err) {
            definirErro(/** @type {any} */ (err)?.codigo ?? 'desconhecido');
            definirEstado({ ...seguinte, fase: 'escolher', gravar: null });
        }
    });
    return h(EcraDepoisDaHoraH, { ...(/** @type {any} */ (resto)), atual, estado, erro });
}
