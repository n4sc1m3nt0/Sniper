// Aplicação do ecrã de estado (R106): liga o ecrã puro ao terminal real.
// Lê o tamanho do terminal (e redesenha ao redimensionar), os dados ao vivo e as teclas «q», «?», «d» e «:».
// Ctrl+C trata-o o Ink (exitOnCtrlC); os sinais tratam-se em `entrada.js`.
import { createElement as h, useEffect, useState } from 'react';
import { useApp, useInput, useStdout } from 'ink';
import { EcraEstado } from './ecra-estado.js';
import { EcraArranque } from './ecra-arranque.js';
import { EcraBoasVindas } from './ecra-boas-vindas.js';
import { FluxoCredenciais } from './fluxo-credenciais.js';
import { EcraTurmas } from './ecra-turmas.js';
import { EcraEnsaio } from './ecra-ensaio.js';
import { EcraAutomacao } from './ecra-automacao.js';
import { useDadosAoVivo } from './ao-vivo.js';
import { filtrarComandos, indiceValido } from './paleta.js';

/** O ensaio lê o `config.json`, que a CLI não lê: com grupos por escolher na proposta, ainda não está pronto (D116). */
export function bloqueioDoEnsaio(lerTurmas) {
    let faltam = 0;
    try { const proposta = lerTurmas?.(); if (proposta && !proposta.erro) faltam = proposta.grupos?.length ?? 0; } catch { /* sem proposta legível não se bloqueia */ }
    if (!faltam) return null;
    return `Ainda há ${faltam === 1 ? '1 grupo' : `${faltam} grupos`} de turmas por escolher na proposta. O ensaio lê o config.json: escolhe as turmas (t) e preenche-o primeiro.`;
}

/** @param {{ lerTurmas?: () => any, lancarEnsaio?: (pedido: any) => any, gravarTurmas?: (grupos: any[], escolhas: any[]) => any, lerAutomacao?: () => any, executarAutomacao?: (qual: 'instalar' | 'remover') => any, escreverCredenciais?: (pedido: any) => any, relerCredenciais?: () => any, arranque?: { existe: boolean, utilizador: boolean, palavraPasse: boolean } | null, ler: () => any, modo: string, versao: string, intervaloMs?: number, compacto?: boolean, caminhos?: { estado?: string, registo?: string } }} props */
export function AppEstado({ ler, modo, versao, intervaloMs = 1000, compacto = false, semMovimento = false, caminhos, arranque = null, boasVindas = null, lerTurmas, lancarEnsaio, gravarTurmas, lerAutomacao, executarAutomacao, escreverCredenciais, relerCredenciais }) {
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
    const [naBoasVindas, definirNaBoasVindas] = useState(Boolean(boasVindas && arranque)); // as boas-vindas vêm antes do arranque, só no primeiro arranque (D121); s salta tudo
    const [turmas, definirTurmas] = useState(null); // «t» abre o ecrã de escolher turmas (D113); Esc volta
    const [ensaio, definirEnsaio] = useState(null); // «e» abre o ecrã do ensaio (D116); Esc volta e pára o que estiver a correr
    const [automacao, definirAutomacao] = useState(null); // «a» abre o ecrã de automação (R155); Esc volta
    const [automacaoOcupada, definirAutomacaoOcupada] = useState(false); // a automação a meio de uma ação (janela do macOS aberta): o Esc não a fecha (R156)
    const [guiado, definirGuiado] = useState(Boolean(boasVindas && arranque)); // no primeiro arranque, as turmas e o ensaio abrem em sequência depois das credenciais (D130); só acaba com Esc ou «s»
    const abrirEnsaio = () => { if (lancarEnsaio) definirEnsaio({ bloqueio: bloqueioDoEnsaio(lerTurmas) }); };
    // A automação só existe no macOS (plano ok): decide-se uma vez, e é isto que põe o passo na barra (R157) e o abre na sequência (R156).
    const [automacaoNoOnboarding] = useState(() => { try { return Boolean(lerAutomacao && executarAutomacao && lerAutomacao()?.plano?.ok); } catch { return false; } });
    const abrirAutomacaoGuiada = () => { if (automacaoNoOnboarding) definirAutomacao(true); else definirGuiado(false); }; // noutro sistema a sequência acaba no ensaio
    const depoisDeArranque = () => { // o passo seguinte do onboarding: turmas (se faltam grupos), senão ensaio
        if (lerTurmas && (boasVindas?.turmasPorEscolher ?? 0) > 0) definirTurmas(lerTurmas()); else abrirEnsaio();
    };
    const [fluxo, definirFluxo] = useState(false); // «c» no arranque abre o fluxo das credenciais (D107, D111)
    useInput((tecla, chave) => {
        if (fluxo) return; // com o fluxo aberto, as teclas são dele
        if (naBoasVindas) { // nas boas-vindas só valem Enter, s e q
            if (chave.return) definirNaBoasVindas(false);
            else if (tecla === 's') { definirNaBoasVindas(false); definirNoArranque(false); definirGuiado(false); }
            else if (tecla === 'q') exit();
            return;
        }
        if (noArranque) { // no arranque só valem Enter, c e q
            if (tecla === 'c' && escreverCredenciais) definirFluxo(true);
            else if (chave.return) { definirNoArranque(false); if (guiado) depoisDeArranque(); }
            else if (tecla === 'q') exit();
            return;
        }
        if (turmas) { // com as turmas abertas, só o Esc é daqui; o resto é do ecrã
            if (chave.escape) { definirTurmas(null); if (guiado) abrirEnsaio(); }
            return;
        }
        if (automacao) { // com a automação aberta, só o Esc é daqui; o resto é do ecrã
            if (chave.escape && !automacaoOcupada) { definirAutomacao(null); definirGuiado(false); } // a automação é o último passo do onboarding (R156)
            return;
        }
        if (ensaio) { // com o ensaio aberto, só o Esc é daqui; o resto é do ecrã
            if (chave.escape) { definirEnsaio(null); if (guiado) abrirAutomacaoGuiada(); else definirGuiado(false); }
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
        else if (tecla === 'a' && lerAutomacao && executarAutomacao) definirAutomacao(true);
        else if (tecla === 'e' && lancarEnsaio) definirEnsaio({ bloqueio: bloqueioDoEnsaio(lerTurmas) });
    });
    if (naBoasVindas) return h(EcraBoasVindas, { ...tamanho, modo, versao, credenciais, turmasPorEscolher: boasVindas.turmasPorEscolher, comAutomacao: automacaoNoOnboarding });
    if (noArranque) {
        const aoTerminar = escreveu => { if (escreveu && relerCredenciais) definirCredenciais(relerCredenciais()); definirFluxo(false); };
        return h(EcraArranque, { ...tamanho, modo, versao, credenciais, comFluxo: Boolean(escreverCredenciais) },
            fluxo ? h(FluxoCredenciais, { credenciais, escrever: escreverCredenciais, aoTerminar }) : null);
    }
    if (automacao) return h(EcraAutomacao, { ...tamanho, modo, versao, ler: lerAutomacao, acao: executarAutomacao, aoOcupar: definirAutomacaoOcupada });
    if (ensaio) return h(EcraEnsaio, { ...tamanho, modo, versao, bloqueio: ensaio.bloqueio, lancar: lancarEnsaio, semMovimento });
    if (turmas) return h(EcraTurmas, { ...tamanho, modo, versao, proposta: turmas, gravar: gravarTurmas });
    return h(EcraEstado, { ...tamanho, modo, versao, dados, ajudaVisivel, detalhes, caminhos, paleta, comTurmas: Boolean(lerTurmas), comEnsaio: Boolean(lancarEnsaio), comAutomacao: Boolean(lerAutomacao && executarAutomacao) });
}
