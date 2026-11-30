// Esqueleto de cada ecrã (docs/DESIGN-CLI.md): cabeçalho com o modo, corpo,
// linha fina, painel de ajuda e barra de estado, a ocupar o terminal sem pintar fundo.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TEMA, modoDeTamanho, degradeDe } from './tema.js';
import { EtiquetaModo, Painel } from './componentes.js';

const TECLAS_FIXAS = '? ajuda · d detalhes · : comandos';
const TROCO = 9; // o troço mais grosso da linha do cabeçalho: 72 px no mockup, cerca de 9 colunas

/** Texto pintado letra a letra com o degradé (só a 24 bits; nas outras profundidades sai liso). */
function TextoEmDegrade({ texto, caractere }) {
    const letras = Array.from(caractere ? caractere.repeat(TROCO) : texto);
    const cores = degradeDe(letras.length);
    return h(Text, { bold: !caractere }, letras.map((letra, i) => h(Text, { key: i, color: cores[i] }, letra)));
}

/** «Enter continua · q sai»: a tecla (a primeira palavra de cada grupo) a destaque, o resto em secundário. */
function TeclasDoRodape({ texto }) {
    const grupos = texto.split(' · ');
    return h(Text, { wrap: 'truncate-end' }, grupos.map((grupo, i) => {
        const espaco = grupo.indexOf(' ');
        const tecla = espaco < 0 ? grupo : grupo.slice(0, espaco);
        const resto = espaco < 0 ? '' : grupo.slice(espaco);
        return h(Text, { key: i }, i > 0 ? h(Text, { color: TEMA.secundario }, ' · ') : null,
            h(Text, { color: TEMA.destaque }, tecla), h(Text, { color: TEMA.secundario }, resto));
    }));
}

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
                    h(Text, { color: TEMA.identidade }, '✦ '),
                    h(TextoEmDegrade, { texto: nome }),
                    h(Text, { color: TEMA.atenuado }, ` v${versao}  `),
                    h(Text, { color: TEMA.texto }, contexto))),
            h(Box, { flexShrink: 0, marginLeft: 2 },
                h(EtiquetaModo, { modo }),
                hora ? h(Text, { color: TEMA.dados }, ` ${hora}`) : null)),
        h(Box, { paddingX: 1 },
            h(TextoEmDegrade, { caractere: '━' }),
            h(Text, { color: TEMA.linha }, '─'.repeat(Math.max(0, colunas - 2 - TROCO)))),
        h(Box, { flexDirection: 'column', flexGrow: 1, paddingX: 1 },
            children,
            ajuda && aspeto !== 'compacto' ? h(Painel, { titulo: 'Porquê isto?' }, h(Text, { color: TEMA.info }, ajuda)) : null),
        aspeto !== 'compacto' ? h(Box, { paddingX: 1 }, h(Text, { color: TEMA.linha }, '─'.repeat(Math.max(0, colunas - 2)))) : null,
        h(Box, { paddingX: 1, width: colunas }, h(TeclasDoRodape, { texto: barra })));
}
