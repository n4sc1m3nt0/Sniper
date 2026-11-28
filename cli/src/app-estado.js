// Aplicação do ecrã de estado (R106): liga o ecrã puro ao terminal real.
// Lê o tamanho do terminal (e redesenha ao redimensionar), os dados ao vivo e as teclas «q», «?» e «d».
// Ctrl+C trata-o o Ink (exitOnCtrlC); os sinais tratam-se em `entrada.js`.
import { createElement as h, useEffect, useState } from 'react';
import { useApp, useInput, useStdout } from 'ink';
import { EcraEstado } from './ecra-estado.js';
import { useDadosAoVivo } from './ao-vivo.js';

/** @param {{ ler: () => any, modo: string, versao: string, intervaloMs?: number, compacto?: boolean, caminhos?: { estado?: string, registo?: string } }} props */
export function AppEstado({ ler, modo, versao, intervaloMs = 1000, compacto = false, caminhos }) {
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
    const [ajudaVisivel, definirAjuda] = useState(!compacto); // --compact começa sem ajuda; «?» alterna (D95)
    const [detalhes, definirDetalhes] = useState(false); // «d» mostra os detalhes técnicos no lugar da lista (D95)
    useInput(tecla => {
        if (tecla === 'q') exit();
        else if (tecla === '?') definirAjuda(visivel => !visivel);
        else if (tecla === 'd') definirDetalhes(visivel => !visivel);
    });
    return h(EcraEstado, { ...tamanho, modo, versao, dados, ajudaVisivel, detalhes, caminhos });
}
