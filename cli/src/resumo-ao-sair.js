// O resumo ao sair (R211, U6c, D194, F19): as linhas escrevem-se uma só vez, em segmentos, e saem de duas maneiras:
// texto simples (fora de um terminal interativo) ou a cor (ao sair da interface). As palavras são as mesmas;
// só muda a cor. Nada aqui lê ficheiros nem escreve no terminal: o `entrada.js` é que escreve.
import { ASPETO as T } from './aspeto.js';
import { SIMBOLOS } from './tema.js';
import { etiquetaDoModo } from './modo-do-registo.js';
import { comandoParaAbrir } from './como-abrir.js';

const CONTROLO = /[\u0000-\u001F\u007F-\u009F]/g;
/** O que vem do estado e do registo nunca escreve controlos no terminal (nome, motivo, erro). */
const limpo = valor => String(valor).replace(CONTROLO, ' ').replace(/ {2,}/g, ' ').trim();

const COR_DO_ESTADO = Object.freeze({ feito: T.sucesso, falhou: T.vermelho, incerto: T.aviso, porFazer: T.secundario });

/**
 * O que fazer a seguir, numa frase. A ordem é a do perigo: uma incerta pode estar gravada, por isso vê-se
 * primeiro (regra 4: incerto não é falhado, e nunca se grava de novo sem ver a lista).
 * @param {{ dados: any, modo: string, caminhoRegisto: string, semTurmas?: boolean, plataforma?: string }} pedido `semTurmas` (Beta E1, U4): a configuração ainda não tem UCs; `plataforma` (R486) só para os testes
 */
export function proximaAcao({ dados, modo, caminhoRegisto, semTurmas = false, plataforma }) {
    if (dados.erro) return 'corrigir o ficheiro de estado (o motivo está acima) e abrir o sniper de novo.';
    const resumo = dados.resumo;
    if (!resumo?.total) return semTurmas ? `abrir o sniper (${comandoParaAbrir(plataforma)}) e carregar em i, que lê as tuas UCs e propõe as turmas.` : 'nenhuma por agora; o estado enche-se quando o bot correr.';
    if (resumo.incertas.length) return `confirmar à mão no InforEstudante: ${resumo.incertas.map(limpo).join(', ')}. Não gravar outra vez antes de ver a lista.`;
    const falhadas = resumo.itens.filter(item => item.estado === 'falhou').map(item => limpo(item.nome));
    if (falhadas.length) return `ver porque falhou ${falhadas.join(', ')} (registo: ${limpo(caminhoRegisto)}) e inscrever-te à mão se ainda houver vaga.`;
    if (resumo.porResolver > 0) return `${resumo.porResolver} por resolver; abrir o sniper para ver o que falta.`;
    if (resumo.confirmadas === resumo.total) return 'nenhuma, está tudo confirmado.';
    return modo === 'gravacao'
        ? 'abrir o sniper para ver o que falta.'
        : 'nenhuma; é só simulação e nada foi gravado.';
}

/**
 * As linhas do resumo, cada uma uma lista de segmentos `[texto, { cor?, negrito? }]`.
 * @param {{ dados: any, modo: string, hora: Date, caminhoRegisto: string }} pedido
 * @returns {Array<Array<[string, { cor?: string, negrito?: boolean }]>>}
 */
export function linhasDoResumo({ dados, modo, hora, caminhoRegisto, semTurmas = false }) {
    const etiqueta = etiquetaDoModo(modo).texto.trim();
    const linhas = [[
        ['sniper', { cor: T.marca, negrito: true }], [' · ', { cor: T.secundario }],
        [etiqueta, modo === 'gravacao' ? { cor: T.vermelho, negrito: true } : { cor: T.dados }],
        [` · ${hora.toLocaleTimeString('pt-PT')}`, { cor: T.secundario }]
    ]];
    if (dados.erro) {
        linhas.push([['Não foi possível ler o estado.', { cor: T.aviso }]], [[limpo(dados.erro), { cor: T.texto }]]);
    } else if (!dados.resumo?.total) {
        linhas.push([['Ainda não há progresso guardado no ficheiro de estado.', { cor: T.texto }]]);
    } else {
        const { confirmadas, total, itens, incertas } = dados.resumo;
        linhas.push([['Confirmadas: ', { cor: T.texto }], [`${confirmadas}/${total}`, { cor: confirmadas === total ? T.sucesso : T.texto, negrito: true }]]);
        for (const item of itens) {
            const linha = [[SIMBOLOS[item.estado], { cor: COR_DO_ESTADO[item.estado] ?? T.secundario }], [` ${limpo(item.nome)}`, { cor: T.texto }]];
            if (item.detalhe) linha.push([` · ${limpo(item.detalhe)}`, { cor: T.secundario }]);
            linhas.push(linha);
        }
        if (incertas.length) linhas.push([[`${SIMBOLOS.incerto} ${incertas.length} ${incertas.length === 1 ? 'incerta' : 'incertas'}: ${incertas.map(limpo).join(', ')}`, { cor: T.aviso }]]);
    }
    linhas.push([['Próxima ação:', { cor: T.marca, negrito: true }], [` ${proximaAcao({ dados, modo, caminhoRegisto, semTurmas })}`, { cor: T.texto }]]);
    linhas.push([['Registo: ', { cor: T.secundario }], [limpo(caminhoRegisto), { cor: T.secundario }]]);
    return linhas;
}

const rgb = hex => `\u001B[38;2;${parseInt(hex.slice(1, 3), 16)};${parseInt(hex.slice(3, 5), 16)};${parseInt(hex.slice(5, 7), 16)}m`;
const REPOR = '\u001B[0m';
const NEGRITO = '\u001B[1m';

/** Texto simples, sem escapes. */
export function emTextoSimples(linhas) {
    return linhas.map(linha => linha.map(([texto]) => texto).join('')).join('\n');
}

/** A cor: 24 bits, o negrito antes da cor, e cada segmento fecha com a reposição (o terminal nunca fica pintado). */
export function emCor(linhas) {
    return linhas.map(linha => linha.map(([texto, { cor, negrito } = {}]) => (cor || negrito ? `${negrito ? NEGRITO : ''}${cor ? rgb(cor) : ''}${texto}${REPOR}` : texto)).join('')).join('\n');
}

export const resumoEmTexto = pedido => emTextoSimples(linhasDoResumo(pedido));
export const resumoComCor = pedido => emCor(linhasDoResumo(pedido));
