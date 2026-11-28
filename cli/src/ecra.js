// Esqueleto de cada ecrã (docs/DESIGN-CLI.md): cabeçalho com o modo, corpo,
// painel de ajuda e barra de estado, tudo sobre o fundo próprio a ocupar o terminal.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TEMA, modoDeTamanho } from './tema.js';
import { EtiquetaModo, Painel } from './componentes.js';

const TECLAS_FIXAS = '? ajuda · d detalhes · : comandos';

/**
 * O tamanho vem de fora (colunas e linhas) para o ecrã ser puro e testável;
 * a entrada real passa o tamanho do terminal.
 */
export function Ecra({ colunas, linhas, modo, nome, versao, contexto, teclas, ajuda, children }) {
    const aspeto = modoDeTamanho(colunas, linhas);
    const barra = [teclas, TECLAS_FIXAS].filter(Boolean).join(' · ');
    return h(Box, { flexDirection: 'column', width: colunas, height: linhas, backgroundColor: TEMA.fundo },
        h(Box, { paddingX: 1, justifyContent: 'space-between' },
            h(Box, null,
                h(Text, { bold: true, color: TEMA.identidade }, nome),
                h(Text, { color: TEMA.atenuado }, ` ${versao}  `),
                h(EtiquetaModo, { modo })),
            h(Text, { color: TEMA.texto }, contexto)),
        h(Box, { flexDirection: 'column', flexGrow: 1, paddingX: 1 },
            children,
            ajuda && aspeto !== 'compacto' ? h(Painel, { titulo: 'Porquê isto?' }, h(Text, { color: TEMA.info }, ajuda)) : null),
        h(Box, { paddingX: 1, backgroundColor: TEMA.barraEstado, width: colunas },
            h(Text, { color: TEMA.atenuado }, barra)));
}
