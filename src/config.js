const fs = require('node:fs');

function validarConfig(config) {
    const erros = [];
    const numeroPositivo = (valor, caminho) => {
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
        const data = new Date(`${config.diaExecucao}T00:00:00.000Z`);
        if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== config.diaExecucao) erros.push('diaExecucao não é uma data válida.');
    }
    if (config.horaExecucao !== undefined && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(config.horaExecucao)) {
        erros.push('horaExecucao tem de usar o formato HH:MM ou HH:MM:SS.');
    }
    if (config.conflitosReserva !== undefined && !['ignorar', 'avisar', 'saltar'].includes(config.conflitosReserva)) {
        erros.push('conflitosReserva tem de ser "ignorar", "avisar" ou "saltar".');
    }

    if (!Array.isArray(config.unidadesCurriculares) || config.unidadesCurriculares.length === 0) {
        erros.push('unidadesCurriculares tem de ser uma lista com pelo menos uma UC.');
    } else {
        config.unidadesCurriculares.forEach((uc, indice) => {
            const campo = `unidadesCurriculares[${indice}]`;
            if (!uc || typeof uc !== 'object' || Array.isArray(uc)) {
                erros.push(`${campo} tem de ser um objeto.`);
                return;
            }
            if (typeof uc.nome !== 'string' || !uc.nome.trim()) erros.push(`${campo}.nome é obrigatório.`);
            if (typeof uc.nome === 'string' && /PREENCHER/i.test(uc.nome)) erros.push(`${campo}.nome ainda contém "PREENCHER".`);
            if (!Array.isArray(uc.opcoes) || uc.opcoes.length === 0) {
                erros.push(`${campo}.opcoes tem de conter pelo menos uma turma.`);
            } else {
                uc.opcoes.forEach((opcao, i) => {
                    if (typeof opcao !== 'string' || !opcao.trim()) erros.push(`${campo}.opcoes[${i}] tem de ser texto não vazio.`);
                    else if (/PREENCHER/i.test(opcao)) erros.push(`${campo}.opcoes[${i}] ainda contém "PREENCHER".`);
                });
                const opcoesValidas = uc.opcoes.filter(opcao => typeof opcao === 'string');
                if (new Set(opcoesValidas).size !== opcoesValidas.length) erros.push(`${campo}.opcoes contém turmas repetidas.`);
            }
            numeroPositivo(uc.timeoutEsperaMinutos, `${campo}.timeoutEsperaMinutos`);
        });
    }

    if (config.notificacao !== undefined) {
        if (!config.notificacao || typeof config.notificacao !== 'object' || Array.isArray(config.notificacao)) {
            erros.push('notificacao tem de ser um objeto.');
        } else {
            const notificacao = config.notificacao;
            if (notificacao.ativa !== undefined && typeof notificacao.ativa !== 'boolean') erros.push('notificacao.ativa tem de ser true ou false.');
            if (notificacao.ativa && (typeof notificacao.ntfyTopic !== 'string' || !notificacao.ntfyTopic.trim())) erros.push('notificacao.ntfyTopic é obrigatório quando as notificações estão ativas.');
            if (typeof notificacao.ntfyTopic === 'string' && /PREENCHER/i.test(notificacao.ntfyTopic)) erros.push('notificacao.ntfyTopic ainda contém "PREENCHER".');
            numeroPositivo(notificacao.timeoutMs, 'notificacao.timeoutMs');
        }
    }

    if (erros.length) throw new Error(`config.json inválido:\n- ${erros.join('\n- ')}`);
    return config;
}

function lerConfig(caminho = './config.json') {
    let config;
    try {
        config = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    } catch (err) {
        throw new Error(`Não foi possível ler ${caminho}: ${err.message}`);
    }
    return validarConfig(config);
}

module.exports = { validarConfig, lerConfig };
