// Entrada da CLI (R106, D96): decide entre interface e texto simples, escolhe o modo e os
// caminhos, corre o ecrã no ecrã alternativo e garante que o terminal fica restaurado
// (Ctrl+C duas vezes, SIGINT/SIGTERM/SIGHUP ou erro), com um resumo no ecrã normal (R219: já não; só fora de um terminal interativo se escreve um resumo, em texto simples: `resumo-ao-sair.js`).
// Nunca escreve no estado nem no registo (regra 2); as únicas escritas são as das credenciais no `.env` (R112) e as da escolha das turmas em `config.proposto.json` (R114), e a opção «depois da hora H» no `config.json` (R549, D478), a pedido do dono; lança o ensaio do bot como processo filho, só depois de o dono escrever «sim» (R116); e a automação (R155, tecla `a`) instala o agente do launchd e agenda o despertar do Mac, só depois do «sim» e só no macOS; do `config.json` lê só o dia e a hora (D173).
import { createElement as h } from 'react';
import { render } from 'ink';
import { createRequire } from 'node:module';
import { App, ATIVAR_RATO, DESATIVAR_RATO } from './app.js';
import { ligarFonteDoRato } from './fonte-do-rato.js';
import { semMovimentoPedido, movimentoReduzidoDoSistema } from './movimento.js';
import { caminhoParaMostrar } from './raiz-do-projeto.js';
import { ligarFundoDoTerminal } from './fundo-terminal.js';
import { GUARDAR_TITULO, REPOR_TITULO, sequenciaDoTitulo } from './titulo-janela.js';
import { textoDeAjudaDaLinha } from './ajuda-da-linha.js';
import { lerDadosEstado } from './dados-estado.js';
import { lerDadosReais, limparPainel } from './dados-reais.js';
import { lerModoDoRegisto } from './modo-do-registo.js';
import { lerDryRunDoEnv } from './dry-run-do-env.js';
import { lerCredenciais, credenciaisCompletas } from './credenciais.js';
import { escreverCredenciais, escreverModoSimulacao, escreverModoGravacaoReal } from './escrever-env.js';
import { lerConta as lerContaDoEnv } from './armar-gravacao.js';
import { lerProposta } from './proposta.js';
import { precisaDeBoasVindas } from './onboarding.js';
import { boasVindasJaVistas, marcarBoasVindasVistas as marcarVistasNoDisco } from './boas-vindas-vistas.js';
import { gravarEscolhas } from './gravar-escolhas.js';
import { lancarEnsaio as lancarProcessoDoEnsaio } from './ensaio.js';
import { createRequire as criarRequire } from 'node:module';
import { lerDepoisDaHoraH, gravarDepoisDaHoraH } from './depois-da-hora-h.js';
import { bloqueioDaLimpeza, limparConfiguracoes } from './limpar-configuracoes.js';
import { lancarConfigurar as lancarProcessoDoConfigurar } from './configurar.js';
import { lancarAutopiloto as lancarProcessoDoAutopiloto } from './autopiloto.js';
import { motivoParaNaoAbrir } from './screensaver.js';
import { criarLeitorDaConsola } from './consola.js';
import { pedidoDoSistema, lerAutomacao as lerAutomacaoDoSistema, instalar as instalarAutomacao, remover as removerAutomacao, lerTemUCs } from './automacao.js';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { lerResultado, guardarCalendario } from './resultado.js';
import { lancarComando as lancarComandoDoSniper, abrirOutraVersao } from './correr-comando.js';
import { procurarVersaoNova } from './versao-nova.js';
import { atualizarAoAbrir } from './atualizar-sozinho.js';
import { join } from 'node:path';
import { resumoEmTexto, resumoComCor } from './resumo-ao-sair.js';

const requerer = createRequire(import.meta.url);
const { modoDeGravacao } = requerer('../../src/modo.js'); // a regra do modo é do núcleo (D28)
const { criarPainel } = requerer('../../src/painel.js'); // R568 (D501): o que os painéis mostram, só leitura
const { caminhoEstadoAgendador: caminhoDoAgendador } = requerer('../../src/estadoAgendador.js'); // o ficheiro que o ecrã lê, para os detalhes (R163)

const REGISTO_POR_OMISSAO = 'agendador.log';
const CODIGO_DO_SINAL = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };

/** Interface só com entrada e saída num terminal, fora de CI e sem TERM=dumb (o caminho do dia D é o texto simples). */
export function terminalInterativo({ stdin, stdout, env = {} }) {
    const ci = env.CI && env.CI !== 'false' && env.CI !== '0';
    return Boolean(stdin?.isTTY && stdout?.isTTY) && !ci && env.TERM !== 'dumb';
}

/** @param {string[]} argv */
export function lerArgumentos(argv) {
    const r = { atualizar: false, entrar: /** @type {string[] | null} */ (null), diagnostico: false, ensaioMeu: false, estado: undefined, registo: undefined, modo: undefined, cores: undefined, arranque: false, demo: false, screensaver: false, semMovimento: false, texto: false, ajuda: false, versao: false, erro: null };
    const chaves = { '--estado': 'estado', '--registo': 'registo', '--modo': 'modo', '--cores': 'cores' };
    if (argv[0] === 'atualizar') { // R497 (D413): `sniper atualizar`, um subcomando sozinho
        return argv.length === 1 ? { ...r, atualizar: true } : { ...r, erro: '«sniper atualizar» não leva opções.' };
    }
    if (argv[0] === 'entrar') { // R530: liga este computador à conta de beta tester, com um código confirmado no site
        const resto = argv.slice(1);
        const certo = resto.length === 0 || (resto.length === 2 && resto[0] === '--canal' && ['beta', 'nightly'].includes(resto[1]));
        return certo ? { ...r, entrar: resto } : { ...r, erro: '«sniper entrar» só aceita «--canal beta» ou «--canal nightly».' };
    }
    if (argv[0] === 'enviar-diagnostico') { // R515 (D422): só para beta testers; mostra tudo e pergunta antes de enviar
        return argv.length === 1 ? { ...r, diagnostico: true } : { ...r, erro: '«sniper enviar-diagnostico» não leva opções.' };
    }
    if (argv[0] === 'ensaio') { // R526 (item 7): o ensaio do dia D com as tuas UCs, no mock (sempre em simulação)
        return argv.length === 1 ? { ...r, ensaioMeu: true } : { ...r, erro: '«sniper ensaio» não leva opções.' };
    }
    for (let i = 0; i < argv.length; i++) {
        const nome = argv[i];
        if (nome === '--tema' || nome === '--compact') return { ...r, erro: `${nome} já não existe: o sniper tem um só ecrã (D182).` }; // do estilo antigo, recusadas desde a T7
        if (nome === '--arranque') { r.arranque = true; continue; } // força o ecrã de arranque (D108)
        if (nome === '--demo') { r.demo = true; continue; } // os estados fixos do modelo em vez dos dados reais (R152)
        if (nome === '--screensaver') { r.screensaver = true; continue; } // R584 (D519)
        if (nome === '--help' || nome === '-h') { r.ajuda = true; continue; } // C5.5e (AC-U7)
        if (nome === '--version' || nome === '-v') { r.versao = true; continue; }
        if (nome === '--texto') { r.texto = true; continue; } // C5.5c (AC-U1, AC-U12): o resumo em texto simples, mesmo num terminal que faz 24 bits
        if (nome === '--no-motion') { r.semMovimento = true; continue; } // sem spinner nem brilho (D128)
        if (!(nome in chaves)) return { ...r, erro: `Argumento desconhecido: ${nome}. Usa --estado, --registo, --modo, --cores, --arranque, --demo, --screensaver, --texto, --no-motion, --help ou --version (--help lista tudo).` };
        const valor = argv[i + 1];
        if (valor === undefined || valor.startsWith('--')) return { ...r, erro: `Falta o valor de ${nome}.` };
        if (nome === '--modo' && !['simulacao', 'gravacao'].includes(valor)) return { ...r, erro: `--modo aceita simulacao ou gravacao, não «${valor.slice(0, 20)}».` };
        if (nome === '--cores' && !['24', '256', '16', '0'].includes(valor)) return { ...r, erro: `--cores aceita 24, 256, 16 ou 0, não «${valor.slice(0, 20)}».` };
        r[chaves[nome]] = valor;
        i++;
    }
    return r;
}

/**
 * C5.2a (C1, D261): o modo mostrado é o pior caso entre o registo (o que o bot fez na última corrida), o `DRY_RUN` do ambiente e o do `.env`
 * (onde o dono o escreve e o agendador o lê); basta uma dizer gravação (pela regra do núcleo, D28) para a CLI dizer gravação, porque esconder
 * uma gravação seria o erro perigoso (regra 1). O `--modo` só vale com `--demo` (os estados fixos do modelo); com dados reais é ignorado.
 */
export function modoEscolhido({ modo, demo = false, env = {}, doRegisto = null, doEnv }) {
    if (modo && demo) return modo;
    if (doRegisto === 'gravacao' || !modoDeGravacao(env.DRY_RUN).simular) return 'gravacao';
    if (doEnv !== undefined && !modoDeGravacao(doEnv).simular) return 'gravacao';
    return 'simulacao';
}

/** Texto simples (sem escapes): o que se escreve quando não há terminal interativo. As linhas são as de `resumo-ao-sair.js` (R211, U6c), as mesmas que ao sair levam cor. */
export function resumoNormal({ dados, modo, hora, caminhoRegisto, semTurmas = false }) {
    return resumoEmTexto({ dados, modo, hora, caminhoRegisto, semTurmas });
}

/** O passo «Automação» só entra na barra onde a automação existe (macOS); uma leitura que falha conta como «não existe» (R157, R164). */
function automacaoDisponivel(lerAutomacao) {
    try { return Boolean(lerAutomacao?.()?.plano?.ok); } catch { return false; }
}

/** A4c-2: o que o `DRY_RUN` do `.env` quer dizer, pela regra do núcleo (D28): `true` escrito, não escrito, `false` (gravação) ou um valor que não se reconhece. */
export function estadoDoModoNoEnv(valor) {
    const m = modoDeGravacao(valor);
    if (m.explicito) return m.simular ? 'simulacao-escrita' : 'gravacao';
    return String(valor ?? '').trim() === '' ? 'nao-escrito' : 'desconhecido';
}

/** Escreve no `.env` desta pasta; sem ele, parte do `.env.example` (D109). */
function escreverNoEnv(pedido) {
    let modelo = '';
    try { modelo = readFileSync('.env.example', 'utf8'); } catch { /* sem modelo, só as duas linhas */ }
    return escreverCredenciais({ caminho: '.env', modelo, ...pedido });
}

/** R497 (D413), R515, R530: corre um script desta instalação (o atualizar.js, o enviar-diagnostico.js, o entrar.js) no mesmo terminal e devolve o código dele. @param {string} raiz @param {string} [script] */
function correrAtualizarDaPasta(raiz, script = 'atualizar.js', argumentos = [], pasta = 'scripts') {
    const r = spawnSync(process.execPath, [join(raiz, pasta, script), ...argumentos], { stdio: 'inherit' });
    return r.status ?? 1;
}

/** Devolve o código de saída: 0 normal, 1 erro, 2 argumentos inválidos, 129/130/143 por sinal. */
export async function executar({
    argv = [], env = process.env, stdin = process.stdin, stdout = process.stdout, stderr = process.stderr,
    sinais = process, lerDados = lerDadosEstado, lerModo = lerModoDoRegisto, lerDryRun = lerDryRunDoEnv, lerReais = opcoes => lerDadosReais(opcoes), lerCredenciais: lerCreds = lerCredenciais, escreverCredenciais: escreverCreds = escreverNoEnv, lerTurmas = () => lerProposta(), lerTemTurmas = () => lerTemUCs(), gravarTurmas = (grupos, escolhas) => gravarEscolhas({ grupos, escolhas }), lancarEnsaio = pedido => lancarProcessoDoEnsaio(pedido), lancarConfigurar = pedido => lancarProcessoDoConfigurar(pedido), lancarAutopiloto = pedido => lancarProcessoDoAutopiloto(pedido), lerConta = () => lerContaDoEnv('.env'),
    lerMovimentoReduzido = movimentoReduzidoDoSistema, raiz = process.cwd(), armarGravacao = () => escreverModoGravacaoReal({ caminho: '.env', sim: true }), lerAutomacao = () => lerAutomacaoDoSistema(pedidoDoSistema()), executarAutomacao = qual => (qual === 'remover' ? removerAutomacao(pedidoDoSistema()) : instalarAutomacao(pedidoDoSistema())), renderizar = render, fundoDoTerminal = ligarFundoDoTerminal, criarElementoDaApp = props => h(App, props),
    lerVerificacao = () => { const { lerVerificacao: ler, textoDaVerificacao } = criarRequire(import.meta.url)('../../src/verificacaoDiaria.js'); const v = ler(); return v.disponivel ? textoDaVerificacao(v) : null; }, // R563
    criarLeitorDoPainel = (/** @type {any} */ p) => criarPainel(p),
    lerOpcaoDasVagas = () => lerDepoisDaHoraH(), gravarOpcaoDasVagas = valor => gravarDepoisDaHoraH(valor),
    lerBoasVindasVistas = () => boasVindasJaVistas(), marcarBoasVindasVistas = () => marcarVistasNoDisco(),
    agora = () => new Date(), versao = '', correrAtualizar = () => correrAtualizarDaPasta(raiz), correrDiagnostico = () => correrAtualizarDaPasta(raiz, 'enviar-diagnostico.js'), correrEntrar = (/** @type {string[]} */ resto) => correrAtualizarDaPasta(raiz, 'entrar.js', resto), correrEnsaioMeu = () => correrAtualizarDaPasta(raiz, 'ensaioCaos.js', ['--meu'], 'src'), procurarVersao = () => procurarVersaoNova({ atual: versao, raiz, env }),
    lancarComando = (/** @type {any} */ p, /** @type {any} */ ouvintes) => lancarComandoDoSniper(p, ouvintes, { raiz, env }), abrirVersao = (/** @type {string} */ pasta, /** @type {string[]} */ comArgumentos = []) => abrirOutraVersao(pasta, { argv: comArgumentos }),
    atualizarSozinho = () => atualizarAoAbrir({ atual: versao, raiz, stdout, env, sinais: /** @type {any} */ (sinais) })
} = {}) {
    const args = lerArgumentos(argv);
    if (args.erro) {
        stderr.write(`${args.erro}\n`);
        return 2;
    }
    if (args.atualizar) return correrAtualizar(); // R497 (D413): antes de ler ou desenhar o que quer que seja
    if (args.diagnostico) return correrDiagnostico(); // R515 (D422)
    if (args.entrar) return correrEntrar(args.entrar); // R530
    if (args.ensaioMeu) return correrEnsaioMeu(); // R526 (item 7)
    if (args.versao) { stdout.write(`${versao}\n`); return 0; } // C5.5e (AC-U7): antes de ler nada
    if (args.ajuda) { stdout.write(`${textoDeAjudaDaLinha()}\n`); return 0; }
    const caminhoRegisto = args.registo ?? REGISTO_POR_OMISSAO;
    const modo = modoEscolhido({ modo: args.modo, demo: args.demo, env, doRegisto: lerModo(caminhoRegisto), doEnv: lerDryRun('.env') });
    const ler = () => lerDados({ caminhoEstado: args.estado, caminhoRegisto, linhasDeRegisto: 8, largura: stdout.columns || 100 });
    const escreverResumo = ({ comCor = false } = {}) => { // R211 (U6c): a cor só ao sair da interface (24 bits garantidos antes); fora de um terminal interativo, texto simples
        let dados;
        try { dados = ler(); } catch (err) { dados = { erro: /** @type {Error} */ (err).message, resumo: null, registo: [] }; }
        let temTurmas = null;
        try { temTurmas = lerTemTurmas(); } catch { temTurmas = null; } // Beta E1 (U4): só «há UCs ou não»
        const pedido = { dados, modo, hora: agora(), caminhoRegisto, semTurmas: temTurmas === false };
        stdout.write(`${comCor ? resumoComCor(pedido) : resumoNormal(pedido)}\n`);
    };

    if (!terminalInterativo({ stdin, stdout, env })) {
        escreverResumo();
        return 0;
    }

    if (args.texto) { // C5.5c/C5.5d (AC-U1, D374): o ecrã desenha-se em 24 bits, 256 cores, 16 cores e sem cor (o chalk do Ink arredonda); `--texto` pede o resumo em texto simples, e `TERM=dumb` já o dava acima
        escreverResumo();
        return 0;
    }

    if (!args.demo) { // R538: antes de ler ou desenhar o que quer que seja; com a versão nova instalada, é essa que se abre
        const nova = await atualizarSozinho();
        if (nova) return abrirVersao(nova, argv);
    }

    const lerConsolaAoVivo = criarLeitorDaConsola(caminhoRegisto); // C5.5m: só relê o log quando ele muda; identidade estável
    const lerPainel = limparPainel(criarLeitorDoPainel({ raiz, env, agora })); // R568 (D502)
    const lerReaisAoVivo = () => lerReais({ caminhoEstado: args.estado, caminhoRegisto, agora: agora(), env }); // R152: só leitura, a cada intervalo
    let codigo = 0;
    // R558 (D486): os comandos da paleta correm dentro da interface (`ecra-comando.js`). Depois de um `atualizar`, pode pedir-se a versão nova:
    // a interface fecha e abre-se essa.
    const comDesenvolvimento = existsSync(join(raiz, '.git'));
    /** @type {string | null} */
    let versaoPedida = null;
    let instancia;
    let fundo = null; // D170: só no Terminal.app
    let fonteDoRato = null; // R312 (U12b): toma a leitura do stdin para a app receber o rato; desfaz-se à saída
    let tituloGuardado = false; // D196: o título da janela só se repõe se se guardou
    const manipuladores = new Map();
    try {
        for (const [sinal, saida] of Object.entries(CODIGO_DO_SINAL)) {
            const aoSinal = () => { codigo = saida; instancia?.unmount(); };
            manipuladores.set(sinal, aoSinal);
            sinais.on(sinal, aoSinal);
        }
        const credenciais = lerCreds('.env', env); // só booleanos (D106)
        const semMovimento = semMovimentoPedido({ opcao: args.semMovimento, env, lerSistema: lerMovimentoReduzido });
        if (args.screensaver) { // R584 (D519): não abrindo, diz porquê antes de tocar no terminal
            const lido = args.demo ? null : lerReaisAoVivo(), motivo = motivoParaNaoAbrir(lido ?? {}, { semMovimento, deExemplo: !lido || (!credenciaisCompletas(credenciais) && !lido.botACorrer) });
            if (motivo) { stderr.write(`${motivo}\n`); return 1; }
        }
        let turmasPorEscolher = 0;
        try { const proposta = lerTurmas(); if (proposta && !proposta.erro) turmasPorEscolher = proposta.grupos?.length ?? 0; } catch { /* sem proposta legível não há grupos por escolher */ }
        const primeiroArranque = precisaDeBoasVindas({ credenciais, turmasPorEscolher }) && (args.arranque || !lerBoasVindasVistas()); // D121: só no primeiro arranque; C5.5h (AC-U5, D376): depois de vistas só voltam com `--arranque`
        const arranque = args.arranque || primeiroArranque ? credenciais : null; // D108
        const boasVindas = primeiroArranque ? { turmasPorEscolher } : null;
        let temTurmas = null;
        try { temTurmas = lerTemTurmas(); } catch { temTurmas = null; } // Beta E1 (U4): o painel do iA diz o passo seguinte sem turmas
        stdout.write(GUARDAR_TITULO); // D196 (R200): guarda o título atual; repõe-se à saída
        tituloGuardado = true;
        fundo = fundoDoTerminal({ env });
        fonteDoRato = typeof stdin?.read === 'function' ? ligarFonteDoRato(stdin) : null;
        instancia = renderizar(criarElementoDaApp({ comArranque: true, agora, versao, comDesenvolvimento, ...(args.demo ? {} : { lerPainel, lancarComando, abrirVersaoNova: (/** @type {string} */ pasta) => { versaoPedida = pasta; } }), procurarVersaoNova: args.demo ? undefined : procurarVersao, rato: { ligar: () => stdout.write(ATIVAR_RATO), desligar: () => stdout.write(DESATIVAR_RATO), ouvir: fonteDoRato?.ouvir }, titulo: { definir: texto => stdout.write(sequenciaDoTitulo(texto)) }, ler: args.demo ? undefined : lerReaisAoVivo, caminhos: { estado: caminhoParaMostrar(args.estado ?? 'estado.json', raiz), agendador: caminhoParaMostrar(caminhoDoAgendador(env), raiz), registo: caminhoParaMostrar(caminhoRegisto, raiz) }, ...(args.demo ? {} : { temTurmas, lerTemTurmas: () => lerTemTurmas(), semConta: !credenciaisCompletas(credenciais), arranque, boasVindas, marcarBoasVindasVistas, comAutomacao: Boolean(boasVindas) && automacaoDisponivel(lerAutomacao), escreverCredenciais: escreverCreds, relerCredenciais: () => lerCreds('.env', env), lerTurmas, gravarTurmas, lancarEnsaio, lancarAutopiloto, lerModoEnv: () => estadoDoModoNoEnv(lerDryRun('.env')), escreverModo: () => escreverModoSimulacao({ caminho: '.env' }), lerConta, armarGravacao, lancarConfigurar, lerResultado: () => lerResultado({ caminhoEstado: args.estado }), guardarCalendario, lerConsola: lerConsolaAoVivo, semMovimento, ...(args.screensaver ? { comScreensaver: true } : {}), ...(automacaoDisponivel(lerAutomacao) ? { lerAutomacao, executarAutomacao } : { lerDiaD: () => lerAutomacao() }), lerDepoisDaHoraH: lerOpcaoDasVagas, gravarDepoisDaHoraH: gravarOpcaoDasVagas, limpeza: { bloqueio: () => bloqueioDaLimpeza({ raiz }), limpar: (/** @type {{ comCredenciais: boolean }} */ pedido) => limparConfiguracoes(pedido, { raiz }), reabrir: () => { versaoPedida = raiz; } }, lerVerificacao }) }), { // beta, decisão 22: fora do macOS, só os alvos para o guia do dia D
            maxFps: 60, // R578 (D512): quem marca as 30 imagens é o `useTempo`; com o mesmo limite aqui, uma em cada duas perdia-se
            incrementalRendering: true, // R582 (D517): só escreve no terminal o que mudou
            alternateScreen: true, exitOnCtrlC: false, patchConsole: false, stdout, stderr, stdin,
            interactive: true // R494: só se chega aqui num terminal interativo; sem isto, o Ink 8 com CI=true no ambiente não desenha o ecrã
        });
        await instancia.waitUntilExit();
    } catch (err) {
        codigo = 1;
        try { instancia?.unmount(); } catch { /* já estava desmontado */ }
        stderr.write(`Erro na interface: ${/** @type {Error} */ (err).message}\n`);
    } finally {
        for (const [sinal, aoSinal] of manipuladores) sinais.removeListener(sinal, aoSinal);
        fonteDoRato?.desfazer();
        stdout.write(DESATIVAR_RATO); // D168: o terminal nunca fica com o rato capturado
        fundo?.repor(); // D170: o separador volta à cor que tinha
        if (tituloGuardado) stdout.write(REPOR_TITULO); // D196: o título volta ao que era (por confirmar no Terminal.app, G-12)
    }
    if (versaoPedida && codigo === 0) return abrirVersao(versaoPedida);
    return codigo; // R219: ao sair da interface não fica resumo no terminal (pedido do dono); o texto simples só se escreve fora de um terminal interativo

}
