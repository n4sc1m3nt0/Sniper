// Aplicação do ecrã de estado (R106): liga o ecrã puro ao terminal real.
// Lê o tamanho do terminal (e redesenha ao redimensionar), os dados ao vivo e a tecla «q».
// Ctrl+C trata-o o Ink (exitOnCtrlC); os sinais tratam-se em `entrada.js`.
import { createElement as h, useEffect, useState } from 'react';
import { useApp, useInput, useStdout } from 'ink';
import { EcraEstado } from './ecra-estado.js';
import { useDadosAoVivo } from './ao-vivo.js';

/** @param {{ ler: () => any, modo: string, versao: string, intervaloMs?: number }} props */
export function AppEstado({ ler, modo, versao, intervaloMs = 1000 }) {
    const { exit } = useApp();
    const { stdout } = useStdout();
    const medir = () => ({ colunas: stdout.columns || 80, linhas: stdout.rows || 24 });
    const [tamanho, definirTamanho] = useState(medir);
    useEffect(() => {
        const aoRedimensionar = () => definirTamanho(medir());
        stdout.on('resize', aoRedimensionar);
        return () => { stdout.off('resize', aoRedimensionar); };
    }, [stdout]);
    const dados = useDadosAoVivo(ler, intervaloMs);
    useInput(tecla => { if (tecla === 'q') exit(); });
    return h(EcraEstado, { ...tamanho, modo, versao, dados });
}
