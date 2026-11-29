// Peças comuns da CLI guiada (docs/DESIGN-CLI.md): etiqueta do modo, painel,
// barra de progresso e lista de estados. Sem estado próprio e sem ler o terminal.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TEMA, SIMBOLOS } from './tema.js';

const modos = () => ({
    simulacao: { texto: 'SIMULAÇÃO', rotulo: 'simulação', cor: TEMA.aviso },
    gravacao: { texto: 'GRAVAÇÃO REAL', rotulo: 'gravação real', cor: TEMA.erro }
});

export function etiquetaDoModo(modo) {
    const etiqueta = modos()[modo];
    if (!etiqueta) throw new Error(`modo desconhecido: ${String(modo)} (esperado simulacao ou gravacao)`);
    return etiqueta;
}

/** O modo aparece em todos os ecrãs (D90); um modo desconhecido nunca se desenha. */
export function EtiquetaModo({ modo }) {
    const etiqueta = etiquetaDoModo(modo);
    return h(Text, null,
        h(Text, { bold: true, color: TEMA.texto }, etiqueta.rotulo), ' ',
        h(Text, { color: etiqueta.cor }, SIMBOLOS.ponto));
}

export function Painel({ titulo, ativo = false, largura, children }) {
    return h(Box, {
        flexDirection: 'column', borderStyle: 'round', borderColor: ativo ? TEMA.identidade : TEMA.borda,
        paddingX: 1, width: largura, flexGrow: largura === undefined ? 1 : 0
    },
    h(Text, { bold: true, color: ativo ? TEMA.identidade : TEMA.texto }, titulo),
    children);
}

export function BarraProgresso({ valor, total, largura = 20 }) {
    const certo = total > 0 ? Math.min(Math.max(valor, 0), total) : 0;
    const cheias = total > 0 ? Math.round((certo / total) * largura) : 0;
    return h(Text, null,
        h(Text, { color: TEMA.identidade }, SIMBOLOS.barraCheia.repeat(cheias)),
        h(Text, { color: TEMA.borda }, SIMBOLOS.barraVazia.repeat(largura - cheias)),
        h(Text, { color: TEMA.atenuado }, ` ${certo}/${total}`));
}

const estados = () => ({
    feito: { simbolo: SIMBOLOS.feito, cor: TEMA.sucesso },
    falhou: { simbolo: SIMBOLOS.falhou, cor: TEMA.erro },
    incerto: { simbolo: SIMBOLOS.incerto, cor: TEMA.aviso, nota: 'confirmar à mão' },
    porFazer: { simbolo: SIMBOLOS.porFazer, cor: TEMA.atenuado }
});

export function aspetoDoEstado(estado) {
    const aspeto = estados()[estado];
    if (!aspeto) throw new Error(`estado desconhecido: ${String(estado)}`);
    return aspeto;
}

/** Uma linha por item; «incerto» é amarelo e manda confirmar à mão (nunca se esconde). */
export function ListaEstados({ itens }) {
    return h(Box, { flexDirection: 'column' }, itens.map((item, i) => {
        const estado = aspetoDoEstado(item.estado);
        const notas = [item.detalhe, estado.nota].filter(Boolean).join(' · ');
        return h(Text, { key: i, color: TEMA.texto, wrap: 'truncate-end' },
            h(Text, { color: estado.cor }, estado.simbolo), ` ${item.nome}`,
            notas ? h(Text, { color: TEMA.atenuado }, `  ${notas}`) : null);
    }));
}
