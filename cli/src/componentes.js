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

const TONS = ['aviso', 'erro'];

/**
 * Painel com a linha de cima desenhada à mão: o título (e o contador a destaque) vão dentro dela (R123).
 * A borda diz o estado: cinzenta por omissão, lilás em foco, amarela no aviso, rosa na ação ou no erro;
 * o aviso e o erro ganham ao foco. O fio `─` enche o que sobra da linha (um fio comprido cortado pelo Box).
 */
export function Painel({ titulo, contador, ativo = false, tom, largura, children }) {
    if (tom !== undefined && !TONS.includes(tom)) throw new Error(`tom desconhecido: ${String(tom)} (esperado aviso ou erro)`);
    const borda = tom === 'erro' ? TEMA.erro : tom === 'aviso' ? TEMA.aviso : ativo ? TEMA.identidade : TEMA.borda;
    const letra = { color: ativo || tom ? borda : TEMA.texto, bold: true };
    return h(Box, { flexDirection: 'column', width: largura, flexGrow: largura === undefined ? 1 : 0 },
        h(Box, { height: 1 },
            h(Box, { flexShrink: 0 }, h(Text, { color: borda }, '╭─ ')),
            h(Box, { flexShrink: 1 },
                h(Text, { wrap: 'truncate-end' }, h(Text, letra, titulo), contador ? h(Text, { color: TEMA.dados }, ` · ${contador}`) : null)),
            h(Box, { flexShrink: 0 }, h(Text, { color: borda }, ' ')),
            h(Box, { width: 0, flexGrow: 1, height: 1, overflow: 'hidden' }, h(Text, { color: borda, wrap: 'none' }, '─'.repeat(400))),
            h(Box, { flexShrink: 0 }, h(Text, { color: borda }, '╮'))),
        h(Box, { flexDirection: 'column', borderStyle: 'round', borderTop: false, borderColor: borda, paddingX: 1 }, children));
}

/**
 * Barra de progresso com o número ao lado. Com incertas (R124) a barra parte-se: as confirmadas a verde,
 * as incertas a amarelo e o resto vazio; o número diz quantas são, para não depender só da cor.
 * `confirmado` (D129) pinta a barra de verde mesmo sem incertas (o ecrã de estado); sem ele fica lilás (passos).
 * Uma incerta nunca desaparece por arredondamento (regra 4: nunca se esconde uma incerteza).
 */
export function BarraProgresso({ valor, total, largura = 20, incertas = 0, confirmado = false }) {
    const certo = total > 0 ? Math.min(Math.max(valor, 0), total) : 0;
    const duvidas = total > 0 ? Math.min(Math.max(incertas, 0), total - certo) : 0;
    const cheias = total > 0 ? Math.round((certo / total) * largura) : 0;
    const amarelas = duvidas > 0 ? Math.max(1, Math.round(((certo + duvidas) / total) * largura) - cheias) : 0;
    const verdes = Math.min(cheias, largura - amarelas);
    const nota = duvidas > 0 ? ` · ${duvidas} ${duvidas === 1 ? 'incerta' : 'incertas'}` : '';
    return h(Text, null,
        h(Text, { color: duvidas > 0 || confirmado ? TEMA.sucesso : TEMA.identidade }, SIMBOLOS.barraCheia.repeat(verdes)),
        amarelas > 0 ? h(Text, { color: TEMA.aviso }, SIMBOLOS.barraCheia.repeat(amarelas)) : null,
        h(Text, { color: TEMA.borda }, SIMBOLOS.barraVazia.repeat(largura - verdes - amarelas)),
        h(Text, { color: TEMA.atenuado }, ` ${certo}/${total}${nota}`));
}

/** Aviso curto (R124): só uma barra `▎` à esquerda na cor do tom, sem moldura; o texto corta-se numa linha. */
export function AvisoCurto({ texto, tom = 'aviso', largura }) {
    if (!TONS.includes(tom)) throw new Error(`tom desconhecido: ${String(tom)} (esperado aviso ou erro)`);
    const cor = tom === 'erro' ? TEMA.erro : TEMA.aviso;
    return h(Box, { width: largura },
        h(Text, { wrap: 'truncate-end' }, h(Text, { color: cor }, SIMBOLOS.barraAviso), h(Text, { color: cor }, ` ${texto}`)));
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
