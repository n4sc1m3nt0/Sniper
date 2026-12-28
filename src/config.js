const fs = require('node:fs');
const { validarIndisponiveis } = require('./indisponiveis');
const { validarCalendarioIcs } = require('./calendarioIcs');
const { validarCustosDoDia } = require('./custosDoDia');
const { TIPO_DE_TURMA } = require('./turmaNaLista');

/**
 * `perfis` (C1.9): uma turma por tipo de aula (TP, PL, ...), com alternativas
 * por ordem de preferência dentro de cada tipo, por exemplo
 * {"TP": ["TP1", "TP2"], "PL": ["PL9", "PL7"]}. A página real só deixa marcar
 * uma turma por tipo (fixture 04), por isso um tipo é o código sem o número.
 * Preenche `opcoes` com todas as turmas, para as ferramentas que só leem.
 * @param {Record<string, any>} uc @param {string} campo @param {string[]} erros
 */
function validarPerfis(uc, campo, erros) {
    const perfis = uc.perfis;
    if (!perfis || typeof perfis !== 'object' || Array.isArray(perfis) || Object.keys(perfis).length === 0) {
        erros.push(`${campo}.perfis tem de ser um objeto com pelo menos um tipo, por exemplo {"TP": ["TP1"]}.`);
        return;
    }
    const todas = [];
    for (const [tipo, lista] of Object.entries(perfis)) {
        const caminho = `${campo}.perfis.${tipo}`;
        if (!TIPO_DE_TURMA.test(tipo)) { erros.push(`${caminho}: o tipo tem de ser letras maiúsculas (TP, PL, T/TP, ...).`); continue; }
        if (!Array.isArray(lista) || lista.length === 0) { erros.push(`${caminho} tem de ser uma lista com pelo menos uma turma.`); continue; }
        for (const turma of lista) {
            if (typeof turma !== 'string' || !turma.trim()) erros.push(`${caminho} só pode ter texto não vazio.`);
            else if (/PREENCHER/i.test(turma)) erros.push(`${caminho} ainda contém "PREENCHER".`);
            else if (/^[A-Z]+(?:\/[A-Z]+)*\d+$/.test(turma) && !new RegExp(`^${tipo}\\d+$`).test(turma)) erros.push(`${caminho}: a turma "${turma}" não é do tipo ${tipo} (deve ser ${tipo} seguido de número).`);
            else todas.push(turma);
        }
    }
    if (new Set(todas).size !== todas.length) erros.push(`${campo}.perfis contém turmas repetidas.`);
    if (erros.some(e => e.startsWith(campo))) return;
    // `opcoes` só pode existir se for a que nós própria preenchemos (validar duas vezes é inofensivo).
    if (uc.opcoes !== undefined && JSON.stringify(uc.opcoes) !== JSON.stringify(todas)) {
        erros.push(`${campo} não pode ter ao mesmo tempo opcoes e perfis.`);
        return;
    }
    uc.opcoes = todas;
}

/** Grupos de alternativas de uma UC: um por tipo (`perfis`) ou um só (`opcoes`). */
/** @param {Record<string, any>} uc */
function perfisDaUC(uc) {
    if (uc.perfis) return Object.entries(uc.perfis).map(([perfil, opcoes]) => ({ perfil, opcoes }));
    return [{ perfil: null, opcoes: uc.opcoes }];
}

/** @param {any} preferencias valor lido do ficheiro, ainda por validar @param {string[]} erros */
function validarPreferenciasHorario(preferencias, erros) {
    if (!preferencias || typeof preferencias !== 'object' || Array.isArray(preferencias)) {
        erros.push('preferenciasHorario tem de ser um objeto.');
        return;
    }
    const diasValidos = new Set(['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']);
    if (preferencias.diasLivres !== undefined && (!Array.isArray(preferencias.diasLivres) || preferencias.diasLivres.some((/** @type {string} */ dia) => !diasValidos.has(dia)))) {
        erros.push('preferenciasHorario.diasLivres só pode conter seg, ter, qua, qui, sex, sáb ou dom.');
    }
    if (preferencias.janelasPreferidas !== undefined) {
        if (!Array.isArray(preferencias.janelasPreferidas)) erros.push('preferenciasHorario.janelasPreferidas tem de ser uma lista.');
        else preferencias.janelasPreferidas.forEach((/** @type {any} */ janela, /** @type {number} */ indice) => {
            const campo = `preferenciasHorario.janelasPreferidas[${indice}]`;
            const hora = (/** @type {any} */ valor) => {
                const m = /^(\d{2}):(\d{2})$/.exec(valor || '');
                return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
            };
            const inicio = hora(janela?.inicio);
            const fim = hora(janela?.fim);
            if (inicio === null || fim === null || inicio >= fim) erros.push(`${campo} precisa de início e fim válidos (HH:MM), com início anterior ao fim.`);
        });
    }
    erros.push(...validarIndisponiveis(preferencias.indisponiveis)); // P2c-1: as horas indisponíveis
    erros.push(...validarCalendarioIcs(preferencias.calendarioIcs)); // P2c-2b-2: o nome do .ics em calendarios/
    erros.push(...validarCustosDoDia(preferencias)); // P2d-1: buracos, máximo por dia e almoço
    const pesosEsperados = ['diaLivre', 'foraJanela', 'ordemOpcoes', 'buraco', 'diaCarregado', 'almoco', 'edificio', 'docentePreferido', 'docenteEvitar'];
    if (preferencias.pesos !== undefined) {
        if (!preferencias.pesos || typeof preferencias.pesos !== 'object' || Array.isArray(preferencias.pesos)) erros.push('preferenciasHorario.pesos tem de ser um objeto.');
        else for (const [peso, valor] of Object.entries(preferencias.pesos)) {
            if (!pesosEsperados.includes(peso) || !Number.isFinite(valor) || valor < 0) erros.push(`preferenciasHorario.pesos.${peso} tem de ser um peso conhecido, numérico e não negativo.`);
        }
    }
}

const FORMATO_DO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_DA_HORA = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

/**
 * I5a-1 (D207): o momento de abertura de cada UC. O dia e a hora da UC mandam, campo a campo; o que faltar vem do par global (`diaExecucao`, `horaExecucao`).
 * Sem nenhum dos dois o campo fica `null`: nunca se inventa. `propria` diz se a UC trouxe pelo menos um campo seu. Não valida (é o `validarConfig`).
 * @param {any} config
 * @returns {{ nome: string, dia: string | null, hora: string | null, propria: boolean }[]}
 */
function momentosPorUC(config) {
    if (!config || !Array.isArray(config.unidadesCurriculares)) return [];
    const texto = (/** @type {unknown} */ v) => (typeof v === 'string' ? v : null);
    return config.unidadesCurriculares.map((/** @type {any} */ uc) => ({
        nome: String(uc?.nome ?? ''),
        dia: texto(uc?.diaExecucao) ?? texto(config.diaExecucao),
        hora: texto(uc?.horaExecucao) ?? texto(config.horaExecucao),
        propria: uc?.diaExecucao !== undefined || uc?.horaExecucao !== undefined
    }));
}

/** @param {string} dia AAAA-MM-DD */
function dataExiste(dia) {
    const data = new Date(`${dia}T00:00:00.000Z`);
    return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === dia;
}

/** @param {any} config o JSON lido do ficheiro, ainda por validar (devolve-se tal como veio: quem a usa depois fixa o tipo) */
function validarConfig(config) {
    /** @type {string[]} */
    const erros = [];
    const numeroPositivo = (/** @type {unknown} */ valor, /** @type {string} */ caminho) => {
        if (valor !== undefined && (!Number.isFinite(Number(valor)) || Number(valor) <= 0)) {
            erros.push(`${caminho} tem de ser um número maior que zero.`);
        }
    };

    if (!config || typeof config !== 'object' || Array.isArray(config)) {
        throw new Error('config.json inválido: esperado um objeto JSON.');
    }
    numeroPositivo(config.timeoutEsperaMinutos, 'timeoutEsperaMinutos');
    numeroPositivo(config.warmupMinutos, 'warmupMinutos');
    numeroPositivo(config.keepAliveSegundos, 'keepAliveSegundos');
    if (config.diaExecucao !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(config.diaExecucao)) {
        erros.push('diaExecucao tem de usar o formato AAAA-MM-DD.');
    }
    if (typeof config.diaExecucao === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(config.diaExecucao)) {
        if (!dataExiste(config.diaExecucao)) erros.push('diaExecucao não é uma data válida.');
    }
    if (config.horaExecucao !== undefined && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(config.horaExecucao)) {
        erros.push('horaExecucao tem de usar o formato HH:MM ou HH:MM:SS.');
    }
    if (config.conflitosReserva !== undefined && !['ignorar', 'avisar', 'saltar'].includes(config.conflitosReserva)) {
        erros.push('conflitosReserva tem de ser "ignorar", "avisar" ou "saltar".');
    }
    // Beta F2 (decisão 4): a ordem por que o bot tenta as UCs (opção; por omissão, a da lista).
    if (config.depoisDaHoraH !== undefined && !['avisar', 'inscrever', 'nada'].includes(config.depoisDaHoraH)) erros.push('depoisDaHoraH tem de ser "avisar", "inscrever" ou "nada".');
    if (config.ordemDasUCs !== undefined && !['lista', 'escassez'].includes(config.ordemDasUCs)) erros.push('ordemDasUCs tem de ser "lista" ou "escassez".');
    if (config.choques !== undefined && !(config.choques && typeof config.choques === 'object' && !Array.isArray(config.choques) // R557: os pares de turmas que se sobrepõem
        && Object.values(config.choques).every(l => Array.isArray(l) && l.every(c => typeof c === 'string')))) erros.push('choques tem de ser um objeto com listas de turmas (escreve-o o iA; podes apagá-lo).');
    if (config.preferenciasHorario !== undefined) validarPreferenciasHorario(config.preferenciasHorario, erros);

    if (!Array.isArray(config.unidadesCurriculares) || config.unidadesCurriculares.length === 0) {
        erros.push('unidadesCurriculares tem de ser uma lista com pelo menos uma UC.');
    } else {
        config.unidadesCurriculares.forEach((/** @type {Record<string, any>} */ uc, /** @type {number} */ indice) => {
            const campo = `unidadesCurriculares[${indice}]`;
            if (!uc || typeof uc !== 'object' || Array.isArray(uc)) {
                erros.push(`${campo} tem de ser um objeto.`);
                return;
            }
            if (typeof uc.nome !== 'string' || !uc.nome.trim()) erros.push(`${campo}.nome é obrigatório.`);
            if (typeof uc.nome === 'string' && /PREENCHER/i.test(uc.nome)) erros.push(`${campo}.nome ainda contém "PREENCHER".`);
            if (uc.perfis !== undefined) {
                validarPerfis(uc, campo, erros);
            } else if (!Array.isArray(uc.opcoes) || uc.opcoes.length === 0) {
                erros.push(`${campo}.opcoes (ou ${campo}.perfis) tem de conter pelo menos uma turma.`);
            } else {
                uc.opcoes.forEach((/** @type {unknown} */ opcao, /** @type {number} */ i) => {
                    if (typeof opcao !== 'string' || !opcao.trim()) erros.push(`${campo}.opcoes[${i}] tem de ser texto não vazio.`);
                    else if (/PREENCHER/i.test(opcao)) erros.push(`${campo}.opcoes[${i}] ainda contém "PREENCHER".`);
                });
                const opcoesValidas = uc.opcoes.filter((/** @type {unknown} */ opcao) => typeof opcao === 'string');
                if (new Set(opcoesValidas).size !== opcoesValidas.length) erros.push(`${campo}.opcoes contém turmas repetidas.`);
            }
            numeroPositivo(uc.timeoutEsperaMinutos, `${campo}.timeoutEsperaMinutos`);
            // Beta F2 (decisão 4): as vagas nas turmas aceites (lidas pelo iA desde a R557, ou escritas à mão), o sinal da ordem por escassez.
            if (uc.vagasVistas !== undefined && !(Number.isInteger(uc.vagasVistas) && uc.vagasVistas >= 0)) erros.push(`${campo}.vagasVistas tem de ser um número inteiro maior ou igual a zero.`);
            // I5a-1 (D207): dia e hora próprios da UC (opcionais; o que faltar vem do par global).
            if (uc.diaExecucao !== undefined) {
                if (typeof uc.diaExecucao !== 'string' || !FORMATO_DO_DIA.test(uc.diaExecucao)) erros.push(`${campo}.diaExecucao tem de usar o formato AAAA-MM-DD.`);
                else if (!dataExiste(uc.diaExecucao)) erros.push(`${campo}.diaExecucao não é uma data válida.`);
            }
            if (uc.horaExecucao !== undefined && (typeof uc.horaExecucao !== 'string' || !FORMATO_DA_HORA.test(uc.horaExecucao))) {
                erros.push(`${campo}.horaExecucao tem de usar o formato HH:MM ou HH:MM:SS.`);
            }
        });
    }

    if (Array.isArray(config.unidadesCurriculares)) { // R564: tudo se guarda pelo nome; com dois iguais, uma das cadeiras perdia-se sem se dizer
        const nomes = config.unidadesCurriculares.map((/** @type {any} */ uc) => (typeof uc?.nome === 'string' ? uc.nome.replace(/\s+/g, ' ').trim().toLowerCase() : '')).filter(Boolean);
        const repetido = nomes.find((/** @type {string} */ n, /** @type {number} */ i) => nomes.indexOf(n) !== i);
        if (repetido) erros.push(`unidadesCurriculares tem um nome repetido (${JSON.stringify(repetido)}): junta as turmas numa só entrada.`);
    }
    if (config.notificacao !== undefined) {
        if (!config.notificacao || typeof config.notificacao !== 'object' || Array.isArray(config.notificacao)) {
            erros.push('notificacao tem de ser um objeto.');
        } else {
            const notificacao = config.notificacao;
            if (notificacao.ativa !== undefined && typeof notificacao.ativa !== 'boolean') erros.push('notificacao.ativa tem de ser true ou false.');
            const email = notificacao.email;
            const emailAtivo = !!email && typeof email === 'object' && email.ativo === true;
            if (email !== undefined) {
                if (!email || typeof email !== 'object' || Array.isArray(email)) {
                    erros.push('notificacao.email tem de ser um objeto.');
                } else {
                    if (email.ativo !== undefined && typeof email.ativo !== 'boolean') erros.push('notificacao.email.ativo tem de ser true ou false.');
                    if ('apiKey' in email) erros.push('notificacao.email não leva a chave da API: ela vai no .env (INFORESTUDANTE_EMAIL_API_KEY).');
                    if (email.ativo === true) {
                        for (const campo of ['para', 'de']) {
                            const valor = email[campo];
                            if (typeof valor !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor) || /PREENCHER/i.test(valor)) erros.push(`notificacao.email.${campo} tem de ser um endereço de email válido (sem "PREENCHER").`);
                        }
                    }
                }
            }
            if (notificacao.ativa && !emailAtivo && (typeof notificacao.ntfyTopic !== 'string' || !notificacao.ntfyTopic.trim())) erros.push('notificacao.ntfyTopic é obrigatório quando as notificações estão ativas (a menos que o email esteja ativo).');
            if (typeof notificacao.ntfyTopic === 'string' && /PREENCHER/i.test(notificacao.ntfyTopic)) erros.push('notificacao.ntfyTopic ainda contém "PREENCHER".');
            numeroPositivo(notificacao.timeoutMs, 'notificacao.timeoutMs');
        }
    }

    if (erros.length) throw new Error(`config.json inválido:\n- ${erros.join('\n- ')}`);
    return config;
}

/**
 * C3.6: caminho do config ativo. Sem perfil, `./config.json`; com `INFORESTUDANTE_PERFIL=2s-lei`,
 * `./configs/2s-lei.json`. O nome do perfil não pode trazer caminhos nem pontos.
 * @param {Record<string, string | undefined>} [env]
 */
function caminhoConfig(env = process.env) {
    return caminhoDoPerfil('json', env) ?? './config.json';
}

/**
 * B2: ficheiro do perfil ativo na pasta `configs/` (`configs/<perfil>.<sufixo>`), ou `null` sem perfil.
 * Valida o nome do perfil: só letras, números, `-` e `_`.
 * @param {string} sufixo por exemplo `json` ou `estado.json`
 * @param {Record<string, string | undefined>} [env]
 * @returns {string | null}
 */
function caminhoDoPerfil(sufixo, env = process.env) {
    const perfil = (env.INFORESTUDANTE_PERFIL ?? '').trim();
    if (!perfil) return null;
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(perfil)) {
        throw new Error(`INFORESTUDANTE_PERFIL inválido (${JSON.stringify(perfil)}): usa só letras, números, "-" e "_", por exemplo 2s-lei.`);
    }
    return `./configs/${perfil}.${sufixo}`;
}

function lerConfig(caminho = caminhoConfig()) {
    let config;
    try {
        config = lerJson(fs.readFileSync(caminho, 'utf8'));
    } catch (err) {
        throw new Error(`Não foi possível ler ${caminho}: ${/** @type {Error} */ (err).message}`);
    }
    return validarConfig(config);
}

/** R564: alguns editores gravam uma marca invisível (BOM) no início, que o `JSON.parse` recusa. Todos os que leem o config passam por aqui. @param {string} texto @returns {any} */
function lerJson(texto) { return JSON.parse(texto.replace(/^\uFEFF/, '')); }

module.exports = { lerJson, validarConfig, momentosPorUC, lerConfig, perfisDaUC, caminhoConfig, caminhoDoPerfil };
