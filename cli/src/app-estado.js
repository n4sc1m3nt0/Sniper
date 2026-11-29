// Aplicação do ecrã de estado (R106): liga o ecrã puro ao terminal real.
// Lê o tamanho do terminal (e redesenha ao redimensionar), os dados ao vivo e as teclas «q», «?», «d» e «:».
// Ctrl+C trata-o o Ink (exitOnCtrlC); os sinais tratam-se em `entrada.js`.
import { createElement as h, useEffect, useState } from 'react';
import { useApp, useInput, useStdout } from 'ink';
import { EcraEstado } from './ecra-estado.js';
import { EcraArranque } from './ecra-arranque.js';
import { FluxoCredenciais } from './fluxo-credenciais.js';
import { EcraTurmas } from './ecra-turmas.js';
import { useDadosAoVivo } from './ao-vivo.js';
import { filtrarComandos, indiceValido } from './paleta.js';

/** @param {{ lerTurmas?: () => any, gravarTurmas?: (grupos: any[], escolhas: any[]) => any, escreverCredenciais?: (pedido: any) => any, relerCredenciais?: () => any, arranque?: { existe: boolean, utilizador: boolean, palavraPasse: boolean } | null, ler: () => any, modo: string, versao: string, intervaloMs?: number, compacto?: boolean, caminhos?: { estado?: string, registo?: string } }} props */
export function AppEstado({ ler, modo, versao, intervaloMs = 1000, compacto = false, caminhos, arranque = null, lerTurmas, gravarTurmas, escreverCredenciais, relerCredenciais }) {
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
    const [paleta, definirPaleta] = useState(null); // «:» abre a paleta de comandos; com ela aberta as teclas escrevem na pesquisa (D103 a D105)
    const [noArranque, definirNoArranque] = useState(Boolean(arranque)); // o arranque vem antes do estado só quando a entrada o pede (D108)
    const [credenciais, definirCredenciais] = useState(arranque);
    const [turmas, definirTurmas] = useState(null); // «t» abre o ecrã de escolher turmas (D113); Esc volta
    const [fluxo, definirFluxo] = useState(false); // «c» no arranque abre o fluxo das credenciais (D107, D111)
    useInput((tecla, chave) => {
        if (fluxo) return; // com o fluxo aberto, as teclas são dele
        if (noArranque) { // no arranque só valem Enter, c e q
            if (tecla === 'c' && escreverCredenciais) definirFluxo(true);
            else if (chave.return) definirNoArranque(false);
            else if (tecla === 'q') exit();
            return;
        }
        if (turmas) { // com as turmas abertas, só o Esc é daqui; o resto é do ecrã
            if (chave.escape) definirTurmas(null);
            return;
        }
        if (paleta) {
            if (chave.escape) definirPaleta(null);
            else if (chave.return) definirPaleta(p => ({ ...p, mostrado: filtrarComandos(p.texto)[indiceValido(p.indice, filtrarComandos(p.texto).length)]?.comando ?? null }));
            else if (chave.upArrow || chave.downArrow) definirPaleta(p => ({ ...p, mostrado: null, indice: indiceValido(p.indice + (chave.upArrow ? -1 : 1), filtrarComandos(p.texto).length) }));
            else if (chave.backspace || chave.delete) definirPaleta(p => ({ texto: p.texto.slice(0, -1), indice: 0, mostrado: null }));
            else if (tecla && !chave.ctrl && !chave.meta && !chave.tab) definirPaleta(p => ({ texto: p.texto + tecla, indice: 0, mostrado: null }));
            return;
        }
        if (tecla === ':') definirPaleta({ texto: '', indice: 0, mostrado: null });
        else if (tecla === 'q') exit();
        else if (tecla === '?') definirAjuda(visivel => !visivel);
        else if (tecla === 'd') definirDetalhes(visivel => !visivel);
        else if (tecla === 't' && lerTurmas) definirTurmas(lerTurmas());
    });
    if (noArranque) {
        const aoTerminar = escreveu => { if (escreveu && relerCredenciais) definirCredenciais(relerCredenciais()); definirFluxo(false); };
        return h(EcraArranque, { ...tamanho, modo, versao, credenciais, comFluxo: Boolean(escreverCredenciais) },
            fluxo ? h(FluxoCredenciais, { credenciais, escrever: escreverCredenciais, aoTerminar }) : null);
    }
    if (turmas) return h(EcraTurmas, { ...tamanho, modo, versao, proposta: turmas, gravar: gravarTurmas });
    return h(EcraEstado, { ...tamanho, modo, versao, dados, ajudaVisivel, detalhes, caminhos, paleta, comTurmas: Boolean(lerTurmas) });
}
