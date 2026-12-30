// Paleta de comandos da tecla «/» (até à R557, «:») (D95, D104, D105). R532 (D461, o dono: «Quero a paleta a correr os comandos todos»): a paleta corre
// os comandos, todos os do package.json, dentro do sniper. Substitui a D103 (até à R531 só mostrava o comando para correr noutro
// terminal). Corre no ecrã do comando, sem sair do sniper (R558, D486; `ecra-comando.js`). Os que mexem em algo real (gravam inscrições, armam a
// gravação, apagam, publicam) pedem um segundo Enter, com o aviso à vista. Um teste obriga a classificar cada script novo.

/**
 * @typedef {'conta' | 'inscricoes' | 'diagnostico' | 'desenvolvimento'} Grupo
 * @typedef {{ nome: string, comando: string, descricao: string, grupo: Grupo, cuidado: string | null, interno?: boolean, pedeSim?: boolean }} Comando
 */
/** @param {string} nome @param {Grupo} grupo @param {string} descricao @param {string | null} [cuidado] @returns {Readonly<Comando>} */
const comando = (nome, grupo, descricao, cuidado = null) => Object.freeze({ nome, comando: `npm run ${nome}`, descricao, grupo, cuidado });

/** Os grupos, pela ordem em que aparecem; o de desenvolvimento só na cópia do git (a do dono). */
export const GRUPOS = Object.freeze({ conta: 'Conta e versões', inscricoes: 'Inscrições', diagnostico: 'Diagnóstico', desenvolvimento: 'Desenvolvimento' });

const porNome = (a, b) => (a.nome < b.nome ? -1 : 1);
/** Todos os comandos que a paleta corre, por ordem alfabética (R595, D537). */
export const COMANDOS = Object.freeze([
    // por grupo
    comando('atualizar', 'conta', 'Instala a versão mais recente do teu canal e abre-a no fim'),
    comando('entrar', 'conta', 'Liga este computador à tua conta, com um código que confirmas no site'),
    comando('enviar-diagnostico', 'conta', 'Mostra o diagnóstico (sem segredos) e pergunta antes de o enviar'),
    comando('comando', 'conta', 'Instala o comando «sniper» no teu shell (~/.local/bin)'),
    Object.freeze({ nome: 'demo', comando: '/demo', descricao: 'Mostra uma demonstração do sniper, com dados de exemplo', grupo: /** @type {Grupo} */ ('conta'), cuidado: null, interno: true }), // R577 (D511): não é um script; o próprio sniper mostra-a
    Object.freeze({ nome: 'screensaver', comando: '/screensaver', descricao: 'Mostra os painéis em movimento contínuo; qualquer tecla volta', grupo: /** @type {Grupo} */ ('conta'), cuidado: null, interno: true }), // R584 (D519)
    Object.freeze({ nome: 'limpar-configuracoes', comando: '/limpar-configuracoes', descricao: 'Repõe o sniper como na primeira utilização, com ou sem as credenciais', grupo: /** @type {Grupo} */ ('conta'), cuidado: null, interno: true, pedeSim: true }), // R591 (D526): o ecrã dele pede o «sim»
    comando('estado', 'inscricoes', 'Estado de cada UC, lido do ficheiro de estado'),
    comando('autopiloto', 'inscricoes', 'Lê as tuas UCs e propõe o horário, sem sobreposições'),
    comando('configurar', 'inscricoes', 'Lê a tua conta (só leitura) e escreve a proposta em config.proposto.json'),
    comando('otimizar', 'inscricoes', 'Sugere uma combinação de turmas sem sobreposições e guarda-a à parte (só leitura)'),
    comando('listar', 'inscricoes', 'Reconhecimento: abre a lista de inscrições no browser, sem inscrever'),
    comando('ler-plataforma', 'inscricoes', 'Mostra o retrato da tua conta: a lista, cada UC e os horários (só leitura)'),
    comando('vigia-plataforma', 'inscricoes', 'Compara a tua conta com a leitura anterior e avisa do que mudou (só leitura)'),
    comando('verificacao-diaria', 'inscricoes', 'Notificação de publicações e alterações até abrirem as inscrições: ativar ou desativar'),
    comando('vigia', 'inscricoes', 'Vigia as vagas sem inscrever e avisa quando uma abre'),
    comando('caca', 'inscricoes', 'Caça às vagas: avisa quando abre uma; com --inscrever, apanha-a nas UCs onde não tens turma', 'Com --inscrever, inscreve-te a sério quando abrir uma vaga, se o modo real estiver ligado.'),
    comando('verificar', 'inscricoes', 'Confere as turmas do config.json contra os horários reais (só leitura)'),
    comando('ensaio-geral', 'inscricoes', 'Lê a tua conta uma vez (só leitura) e diz se estás pronto para a hora H ou o que falta'),
    comando('prontidao', 'inscricoes', 'Mede o que se mede sem a conta: credenciais, computador, relógio do servidor'),
    comando('preflight', 'inscricoes', 'Verificação completa antes da hora H: entra na conta e confere tudo, sem gravar'),
    comando('login-manual', 'inscricoes', 'Abre o browser para entrares à mão no InforEstudante (guarda a sessão)'),
    comando('agendar', 'inscricoes', 'Espera pela hora H do config.json e grava as inscrições', 'Arma a gravação: à hora H grava as inscrições a sério se o modo real estiver ligado.'),
    comando('inscrever-agora', 'inscricoes', 'Grava as inscrições já, sem esperar pela hora H', 'Grava as inscrições já, a sério, se o modo real estiver ligado.'),
    comando('relatorio', 'diagnostico', 'Relatório em Markdown de uma corrida (escreve em outputs/)'),
    comando('diagnostico', 'diagnostico', 'Pacote de diagnóstico, sem segredos (escreve em outputs/)'),
    comando('diagnostico-host', 'diagnostico', 'Verifica o computador: corrente, rede, disco (escreve em outputs/)'),
    comando('compatibilidade', 'diagnostico', 'Descreve o formato das páginas do teu curso, sem dados pessoais, e pergunta antes de enviar'),
    comando('ics', 'diagnostico', 'Calendário .ics das aulas escolhidas (escreve em outputs/)'),
    comando('ensaio-caos', 'diagnostico', 'Ensaio de ponta a ponta contra o site de treino local, sem tocar no real'),
    comando('ensaio', 'diagnostico', 'Ensaia o fluxo na coluna «Ver Horário» da tua conta, sem gravar'),
    comando('exportar', 'diagnostico', 'Guarda o HTML e um screenshot da primeira UC em debug/ (só leitura)'),
    comando('capturar', 'diagnostico', 'Guarda o HTML e os horários de cada UC em capturas/ (só leitura)'),
    comando('anonimizar', 'diagnostico', 'Tira os dados pessoais de uma pasta de capturas/'),
    comando('deriva', 'diagnostico', 'Compara as páginas reais com as de referência, para saber cedo se o site mudou'),
    comando('mock', 'diagnostico', 'Arranca o site de treino local (Ctrl+C para parar)'),
    comando('limpar', 'diagnostico', 'Mostra os ficheiros de debug antigos; com --confirmar, apaga-os (as evidências ficam)'),
    comando('test', 'desenvolvimento', 'Testes unitários e de integração'),
    comando('cli:test', 'desenvolvimento', 'Testes da CLI'),
    comando('check', 'desenvolvimento', 'Todas as verificações da ronda'),
    comando('typecheck', 'desenvolvimento', 'Tipos JSDoc'),
    comando('medir-abertura', 'desenvolvimento', 'Mede o tempo da abertura até cada UC pronta (só no site de treino)'),
    comando('medir-espaco', 'desenvolvimento', 'Mede o planeador num cenário inventado'),
    comando('testers', 'desenvolvimento', 'Lista, revoga e apaga contas de testers na D1 do site'),
    comando('supabase-auth', 'desenvolvimento', 'Confere a configuração das contas no Supabase (com --aplicar, muda-a)'),
    comando('avisar-versao', 'desenvolvimento', 'Envia por email as notas de uma versão (--canal, --versao)', 'Envia emails a sério aos testers.'),
    comando('lancar', 'desenvolvimento', 'Publica uma release no R2 e envia as notas', 'Publica uma release a sério e envia as notas aos testers.')
].sort(porNome));

/** Scripts do package.json que a paleta não corre, porque não se podem correr de dentro do sniper. */
export const EXCLUIDOS = Object.freeze([
    'cli', // é o próprio sniper: abriria um sniper dentro do sniper
    'postinstall' // reinstala as dependências da CLI que está a correr
]);

/** Minúsculas e sem acentos, para a pesquisa (D105). */
export function normalizarPesquisa(texto) {
    return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Os comandos que batem com o texto, por ordem alfabética: primeiro os que começam por ele, depois os que o têm no nome, e no fim os que só o têm na descrição ou no grupo. Os de desenvolvimento só com `comDesenvolvimento` (a cópia do git).
 * @param {string} texto @param {{ comDesenvolvimento?: boolean }} [opcoes]
 */
/**
 * O que está escrito na pesquisa: o texto que filtra e, se começar pelo nome exato de um comando seguido de espaço, os argumentos
 * para ele (`limpar --confirmar`, `entrar --canal nightly`). @param {string} texto
 */
export function lerPesquisa(texto) {
    const t = String(texto).trim();
    const [primeiro, ...resto] = t.split(/\s+/);
    if (resto.length && COMANDOS.some(c => c.nome === primeiro)) return { filtro: primeiro, nome: primeiro, argumentos: resto };
    return { filtro: t, nome: null, argumentos: [] };
}

export function filtrarComandos(texto, { comDesenvolvimento = false } = {}) {
    const { filtro, nome } = lerPesquisa(texto);
    if (nome) return COMANDOS.filter(c => c.nome === nome);
    const procura = normalizarPesquisa(filtro);
    const lugar = c => { const onde = c.nome.indexOf(procura); return onde === 0 ? 0 : onde > 0 ? 1 : 2; };
    return COMANDOS.filter(c => (comDesenvolvimento || c.grupo !== 'desenvolvimento')
        && (!procura || normalizarPesquisa(`${c.nome} ${c.descricao} ${GRUPOS[c.grupo]}`).includes(procura))).sort((a, b) => lugar(a) - lugar(b)); // a ordem alfabética mantém-se em cada lugar
}

/** Mantém o índice dentro da lista filtrada. */
export function indiceValido(indice, total) {
    return total ? Math.min(Math.max(indice, 0), total - 1) : 0;
}
