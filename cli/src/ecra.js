// Esqueleto de cada ecrã (docs/DESIGN-CLI.md): cabeçalho com o modo, corpo,
// linha fina, painel de ajuda e barra de estado, a ocupar o terminal sem pintar fundo.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TEMA, modoDeTamanho } from './tema.js';
import { EtiquetaModo, Painel } from './componentes.js';

const TECLAS_FIXAS = '? ajuda · d detalhes · : comandos';

/**
 * O tamanho vem de fora (colunas e linhas) para o ecrã ser puro e testável;
 * a entrada real passa o tamanho do terminal.
 */
export function Ecra({ colunas, linhas, modo, nome, versao, contexto, hora, teclas, ajuda, children }) {
    const aspeto = modoDeTamanho(colunas, linhas);
    const barra = [teclas, TECLAS_FIXAS].filter(Boolean).join(' · ');
    return h(Box, { flexDirection: 'column', width: colunas, height: linhas },
        h(Box, { paddingX: 1, justifyContent: 'space-between' },
            h(Box, { flexShrink: 1 },
                h(Text, { wrap: 'truncate-end' },
                    h(Text, { bold: true, color: TEMA.identidade }, nome),
                    h(Text, { color: TEMA.atenuado }, ` ${versao}  `),
                    h(Text, { color: TEMA.texto }, contexto))),
            h(Box, { flexShrink: 0, marginLeft: 2 },
                h(EtiquetaModo, { modo }),
                hora ? h(Text, { color: TEMA.dados }, ` ${hora}`) : null)),
        h(Box, { paddingX: 1 },
            h(Text, { color: TEMA.identidade }, '━'.repeat(4)),
            h(Text, { color: TEMA.borda }, '─'.repeat(Math.max(0, colunas - 2 - 4)))),
        h(Box, { flexDirection: 'column', flexGrow: 1, paddingX: 1 },
            children,
            ajuda && aspeto !== 'compacto' ? h(Painel, { titulo: 'Porquê isto?' }, h(Text, { color: TEMA.info }, ajuda)) : null),
        h(Box, { paddingX: 1, width: colunas },
            h(Text, { color: TEMA.atenuado }, barra)));
}
