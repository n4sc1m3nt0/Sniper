// R569 (D503): só o Ctrl+C sai do sniper, em todos os ecrãs, e só à segunda vez. A primeira mostra o aviso no lugar do rodapé; três segundos depois, ou com outra tecla, tudo
// volta ao que era. Os ecrãs leem o teclado por `useTeclas`, que nunca lhes entrega o Ctrl+C: senão o «c» dele abria as Configurações.
import { createContext, createElement as h, useContext, useEffect, useRef, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { ASPETO as T } from './aspeto.js';

export const ESPERA_DA_SAIDA_MS = 3000;
const eCtrlC = (/** @type {string} */ tecla, /** @type {any} */ chave) => Boolean(chave.ctrl) && tecla === 'c';

/** O `useInput` dos ecrãs, sem o Ctrl+C. @param {(tecla: string, chave: any) => void} aoTecla */
export function useTeclas(aoTecla) {
    useInput((tecla, chave) => { if (!eCtrlC(tecla, chave)) aoTecla(tecla, chave); });
}

const OQueSePerde = createContext(/** @type {{ current: (() => string | null) | null }} */ ({ current: null }));
/** O ecrã aberto diz o que a saída interrompe ou perde (uma frase curta), ou `null`. @param {() => string | null} dizer */
export function useAvisoDeSaida(dizer) {
    const aviso = useContext(OQueSePerde);
    useEffect(() => { aviso.current = dizer; return () => { aviso.current = null; }; });
}

/** Envolve a app inteira. `nota`: o que dizer quando o ecrã não interrompe nada. `fecharPausa`: com o screensaver à vista, o que qualquer tecla faz, o Ctrl+C incluído (R584). @param {{ colunas: number, linhas: number, nota?: string, fecharPausa?: (() => void) | null, children?: any }} props */
export function ComSaida({ colunas, linhas, nota = '', fecharPausa = null, children }) {
    const { exit } = useApp();
    const aviso = useRef(/** @type {(() => string | null) | null} */ (null));
    const relogio = useRef(/** @type {any} */ (null));
    const [frase, definirFrase] = useState(/** @type {string | null} */ (null));
    const largar = () => { clearTimeout(relogio.current); relogio.current = null; definirFrase(null); };
    useEffect(() => () => clearTimeout(relogio.current), []);
    useInput((tecla, chave) => {
        if (fecharPausa) { fecharPausa(); return; }
        if (!eCtrlC(tecla, chave)) { if (relogio.current) largar(); return; }
        if (relogio.current) { largar(); exit(); return; }
        definirFrase(aviso.current?.() ?? nota);
        relogio.current = setTimeout(largar, ESPERA_DA_SAIDA_MS);
    });
    // R575 (D509): a pergunta na versão mais completa que couber, sempre inteira
    const partes = [['Ctrl+C outra vez para sair', frase ? `${frase}   outra tecla cancela` : 'outra tecla cancela'], ['Ctrl+C outra vez para sair', 'outra tecla cancela'], ['Ctrl+C outra vez para sair', ''], ['Ctrl+C sai', ''], ['Ctrl+C', '']];
    const [pergunta, resto] = partes.find(([a, b]) => 1 + a.length + (b ? 3 + b.length : 0) <= colunas) ?? ['', ''];
    // A caixa de fora tem a largura do terminal: ao estreitar a janela, o Ink desenha primeiro o ecrã antigo, que assim se corta em vez de partir todas as linhas (R575)
    return h(OQueSePerde.Provider, { value: aviso }, h(Box, { flexDirection: 'column', width: '100%', overflow: 'hidden' }, h(Box, { flexDirection: 'column', flexShrink: 0, width: colunas, height: linhas },
        children,
        frase === null ? null : h(Box, { position: 'absolute', top: Math.max(0, linhas - 1), left: 0, width: colunas, backgroundColor: T.fundo },
            h(Text, { wrap: 'truncate-end' }, ' ', h(Text, { color: T.aviso, bold: true }, pergunta), h(Text, { color: T.secundario }, resto ? `   ${resto}` : ''))))));
}
