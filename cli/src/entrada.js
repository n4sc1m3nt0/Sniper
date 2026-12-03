// Entrada da CLI (R106, D96): decide entre interface e texto simples, escolhe o modo e os
// caminhos, corre o ecrã no ecrã alternativo e garante que o terminal fica restaurado
// (q, Ctrl+C, SIGINT/SIGTERM/SIGHUP ou erro), com um resumo no ecrã normal.
// Nunca escreve no estado nem no registo (regra 2); as únicas escritas são as das credenciais no `.env` (R112) e as da escolha das turmas em `config.proposto.json` (R114), a pedido do dono; lança o ensaio do bot como processo filho, só depois de o dono escrever «sim» (R116); e a automação (R155, tecla `a`) instala o agente do launchd e agenda o despertar do Mac, só depois do «sim» e só no macOS; do `config.json` lê só o dia e a hora (D173).
import { createElement as h } from 'react';
import { render } from 'ink';
import { createRequire } from 'node:module';
import { AppFundos } from './ecra-fundos.js';
import { AppMockup } from './ecra-mockup.js';
import { AppTatico, ATIVAR_RATO, DESATIVAR_RATO } from './ecra-tatico.js';
import { ligarFundoDoTerminal } from './fundo-terminal.js';
import { terminalDe24Bits, AVISO_SEM_24_BITS } from './tema-tatico.js';
import { AppEstado } from './app-estado.js';
import { lerDadosEstado } from './dados-estado.js';
import { lerDadosTatico } from './dados-tatico-real.js';
import { etiquetaDoModo } from './componentes.js';
import { lerModoDoRegisto } from './modo-do-registo.js';
import { lerCredenciais, credenciaisCompletas } from './credenciais.js';
import { escreverCredenciais } from './escrever-env.js';
import { lerProposta } from './ecra-turmas.js';
import { precisaDeBoasVindas } from './onboarding.js';
import { gravarEscolhas } from './gravar-escolhas.js';
import { lancarEnsaio as lancarProcessoDoEnsaio } from './ensaio.js';
import { pedidoDoSistema, lerAutomacao as lerAutomacaoDoSistema, instalar as instalarAutomacao, remover as removerAutomacao } from './automacao.js';
import { readFileSync } from 'node:fs';
import { SIMBOLOS } from './tema.js';

const requerer = createRequire(import.meta.url);
const { modoDeGravacao } = requerer('../../src/modo.js'); // a regra do modo é do núcleo (D28)
const { caminhoEstadoAgendador: caminhoDoAgendador } = requerer('../../src/estadoAgendador.js'); // o ficheiro que o ecrã tático lê, para os detalhes (R163)

const REGISTO_POR_OMISSAO = 'agendador.log';
const CODIGO_DO_SINAL = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };

/** Interface só com entrada e saída num terminal, fora de CI e sem TERM=dumb (o caminho do dia D é o texto simples). */
export function terminalInterativo({ stdin, stdout, env = {} }) {
    const ci = env.CI && env.CI !== 'false' && env.CI !== '0';
    return Boolean(stdin?.isTTY && stdout?.isTTY) && !ci && env.TERM !== 'dumb';
}

/** @param {string[]} argv */
export function lerArgumentos(argv) {
    const r = { estado: undefined, registo: undefined, modo: undefined, cores: undefined, arranque: false, fundos: false, mockup: false, tatico: false, demo: false, semMovimento: false, erro: null };
    const chaves = { '--estado': 'estado', '--registo': 'registo', '--modo': 'modo', '--cores': 'cores' };
    for (let i = 0; i < argv.length; i++) {
        const nome = argv[i];
        if (nome === '--tema' || nome === '--compact') return { ...r, erro: `${nome} já não existe: o Sniper tem um só ecrã (D182).` }; // do estilo antigo, recusadas desde a T7
        if (nome === '--arranque') { r.arranque = true; continue; } // força o ecrã de arranque (D108)
        if (nome === '--fundos') { r.fundos = true; continue; } // ecrã de demonstração dos fundos (R135)
        if (nome === '--mockup') { r.mockup = true; continue; } // galeria dos 20 ecrãs do mockup em Ink (R143, D153)
        if (nome === '--tatico') { r.tatico = true; continue; } // aceite por compatibilidade: desde a T7 o tático é o ecrã por omissão (R146, D158, D181)
        if (nome === '--demo') { r.demo = true; continue; } // com --tatico: os estados fixos do modelo em vez dos dados reais (R152)
        if (nome === '--no-motion') { r.semMovimento = true; continue; } // sem spinner nem brilho (D128)
        if (!(nome in chaves)) return { ...r, erro: `Argumento desconhecido: ${nome}. Usa --estado, --registo, --modo, --cores, --arranque, --fundos, --mockup, --tatico, --demo ou --no-motion.` };
        const valor = argv[i + 1];
        if (valor === undefined || valor.startsWith('--')) return { ...r, erro: `Falta o valor de ${nome}.` };
        if (nome === '--modo' && !['simulacao', 'gravacao'].includes(valor)) return { ...r, erro: `--modo aceita simulacao ou gravacao, não «${valor.slice(0, 20)}».` };
        if (nome === '--cores' && !['24', '256', '16', '0'].includes(valor)) return { ...r, erro: `--cores aceita 24, 256, 16 ou 0, não «${valor.slice(0, 20)}».` };
        r[chaves[nome]] = valor;
        i++;
    }
    r.tatico = !r.mockup && !r.fundos; // T7 (D181): sem --mockup nem --fundos o ecrã é o tático
    return r;
}

/** O pedido manda; sem ele vale o `DRY_RUN` do ambiente pela regra do núcleo (sem valor, simula). */
export function modoEscolhido({ modo, env = {}, doRegisto = null }) {
    if (modo) return modo; // o que o dono escreveu manda (D100)
    // Na dúvida mostra GRAVAÇÃO REAL: esconder uma gravação seria o erro perigoso (regra 1).
    if (doRegisto === 'gravacao' || !modoDeGravacao(env.DRY_RUN).simular) return 'gravacao';
    return 'simulacao';
}

/** Texto simples (sem escapes): o que se escreve no ecrã normal ao sair e quando não há terminal interativo. */
export function resumoNormal({ dados, modo, hora, caminhoRegisto }) {
    const linhas = [`Sniper · ${etiquetaDoModo(modo).texto.trim()} · ${hora.toLocaleTimeString('pt-PT')}`];
    if (dados.erro) {
        linhas.push('Não consegui ler o estado.', dados.erro);
    } else if (!dados.resumo.total) {
        linhas.push('Ainda não há progresso guardado no ficheiro de estado.');
    } else {
        const { confirmadas, total, itens, incertas } = dados.resumo;
        linhas.push(`Confirmadas: ${confirmadas}/${total}`);
        for (const item of itens) linhas.push(`${SIMBOLOS[item.estado]} ${item.nome}${item.detalhe ? ` · ${item.detalhe}` : ''}`);
        if (incertas.length) linhas.push(`${SIMBOLOS.incerto} ${incertas.length} incerta(s): ${incertas.join(', ')} · confirmar à mão no InforEstudante`);
    }
    linhas.push(`Registo: ${caminhoRegisto}`);
    return linhas.join('\n');
}

/** O passo «Automação» só entra na barra onde a automação existe (macOS); uma leitura que falha conta como «não existe» (R157, R164). */
function automacaoDisponivel(lerAutomacao) {
    try { return Boolean(lerAutomacao?.()?.plano?.ok); } catch { return false; }
}

/** Escreve no `.env` desta pasta; sem ele, parte do `.env.example` (D109). */
function escreverNoEnv(pedido) {
    let modelo = '';
    try { modelo = readFileSync('.env.example', 'utf8'); } catch { /* sem modelo, só as duas linhas */ }
    return escreverCredenciais({ caminho: '.env', modelo, ...pedido });
}

/** Devolve o código de saída: 0 normal, 1 erro, 2 argumentos inválidos, 129/130/143 por sinal. */
export async function executar({
    argv = [], env = process.env, stdin = process.stdin, stdout = process.stdout, stderr = process.stderr,
    sinais = process, lerDados = lerDadosEstado, lerModo = lerModoDoRegisto, lerTatico = opcoes => lerDadosTatico(opcoes), lerCredenciais: lerCreds = lerCredenciais, escreverCredenciais: escreverCreds = escreverNoEnv, lerTurmas = () => lerProposta(), gravarTurmas = (grupos, escolhas) => gravarEscolhas({ grupos, escolhas }), lancarEnsaio = pedido => lancarProcessoDoEnsaio(pedido), lerAutomacao = () => lerAutomacaoDoSistema(pedidoDoSistema()), executarAutomacao = qual => (qual === 'remover' ? removerAutomacao(pedidoDoSistema()) : instalarAutomacao(pedidoDoSistema())), estiloAntigo = false, renderizar = render, fundoDoTerminal = ligarFundoDoTerminal, criarElemento = props => h(AppEstado, props), criarElementoFundos = props => h(AppFundos, props), criarElementoMockup = props => h(AppMockup, props), criarElementoTatico = props => h(AppTatico, props),
    agora = () => new Date(), versao = '0.0.0', intervaloMs = 1000
} = {}) {
    const args = lerArgumentos(argv);
    if (args.erro) {
        stderr.write(`${args.erro}\n`);
        return 2;
    }
    const tatico = args.tatico && !estiloAntigo; // `estiloAntigo` só o dão os testes do estilo antigo; a linha de comandos não o alcança e a T8 apaga-o
    const caminhoRegisto = args.registo ?? REGISTO_POR_OMISSAO;
    const modo = modoEscolhido({ modo: args.modo, env, doRegisto: args.modo ? null : lerModo(caminhoRegisto) });
    const ler = () => lerDados({ caminhoEstado: args.estado, caminhoRegisto, linhasDeRegisto: 8, largura: stdout.columns || 100 });
    const escreverResumo = () => {
        let dados;
        try { dados = ler(); } catch (err) { dados = { erro: /** @type {Error} */ (err).message, resumo: null, registo: [] }; }
        stdout.write(`${resumoNormal({ dados, modo, hora: agora(), caminhoRegisto })}\n`);
    };

    if (!terminalInterativo({ stdin, stdout, env })) {
        escreverResumo();
        return 0;
    }

    if (tatico && !terminalDe24Bits({ env, cores: args.cores })) { // D167: o ecrã assume 24 bits; sem eles avisa em vez de desenhar com cores erradas
        stderr.write(`${AVISO_SEM_24_BITS}\n`);
        return 1;
    }

    const lerTaticoAoVivo = () => lerTatico({ caminhoEstado: args.estado, caminhoRegisto, agora: agora(), env }); // R152: só leitura, a cada intervalo
    let codigo = 0;
    let instancia;
    let fundo = null; // D170: só o --tatico, e só no Terminal.app
    const manipuladores = new Map();
    try {
        for (const [sinal, saida] of Object.entries(CODIGO_DO_SINAL)) {
            const aoSinal = () => { codigo = saida; instancia?.unmount(); };
            manipuladores.set(sinal, aoSinal);
            sinais.on(sinal, aoSinal);
        }
        const credenciais = lerCreds('.env', env); // só booleanos (D106)
        let turmasPorEscolher = 0;
        try { const proposta = lerTurmas(); if (proposta && !proposta.erro) turmasPorEscolher = proposta.grupos?.length ?? 0; } catch { /* sem proposta legível não há grupos por escolher */ }
        const primeiroArranque = precisaDeBoasVindas({ credenciais, turmasPorEscolher }); // D121: só no primeiro arranque
        const arranque = args.arranque || primeiroArranque ? credenciais : null; // D108
        const boasVindas = primeiroArranque ? { turmasPorEscolher } : null;
        if (tatico) fundo = fundoDoTerminal({ env });
        instancia = renderizar(tatico ? criarElementoTatico({ rato: { ligar: () => stdout.write(ATIVAR_RATO), desligar: () => stdout.write(DESATIVAR_RATO) }, ler: args.demo ? undefined : lerTaticoAoVivo, caminhos: { estado: args.estado ?? 'estado.json', agendador: caminhoDoAgendador(env), registo: caminhoRegisto }, ...(args.demo ? {} : { arranque, boasVindas, comAutomacao: Boolean(boasVindas) && automacaoDisponivel(lerAutomacao), escreverCredenciais: escreverCreds, relerCredenciais: () => lerCreds('.env', env), lerTurmas, gravarTurmas, lancarEnsaio, semMovimento: args.semMovimento, ...(automacaoDisponivel(lerAutomacao) ? { lerAutomacao, executarAutomacao } : {}) }) }) : args.mockup ? criarElementoMockup({ modo, versao }) : args.fundos ? criarElementoFundos({ modo, versao }) : criarElemento({ ler, lerTurmas, gravarTurmas, lancarEnsaio, lerAutomacao, executarAutomacao, modo, versao, intervaloMs, compacto: false, semMovimento: args.semMovimento, arranque, boasVindas, escreverCredenciais: escreverCreds, relerCredenciais: () => lerCreds('.env', env), caminhos: { estado: args.estado, registo: caminhoRegisto } }), {
            alternateScreen: true, exitOnCtrlC: true, patchConsole: false, stdout, stderr, stdin
        });
        await instancia.waitUntilExit();
    } catch (err) {
        codigo = 1;
        try { instancia?.unmount(); } catch { /* já estava desmontado */ }
        stderr.write(`Erro na interface: ${/** @type {Error} */ (err).message}\n`);
    } finally {
        for (const [sinal, aoSinal] of manipuladores) sinais.removeListener(sinal, aoSinal);
        if (tatico) stdout.write(DESATIVAR_RATO); // D168: o terminal nunca fica com o rato capturado
        fundo?.repor(); // D170: o separador volta à cor que tinha
    }
    if (instancia) escreverResumo();
    return codigo;
}
