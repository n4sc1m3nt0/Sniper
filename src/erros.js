/** @param {any} [erro] */
function classificarErro(erro = {}) {
    const status = Number(erro.status ?? erro.statusCode ?? 0);
    const mensagem = typeof erro === 'string' ? erro : [erro.message, erro.mensagem, ...(erro.mensagens || [])].filter(Boolean).join(' ');
    const texto = mensagem.normalize('NFC').toLowerCase();

    if (/sess[aã]o.{0,30}(?:expirada|terminada)|session expired|login required/.test(texto)) return 'sessao_expirada';
    if (/vaga.{0,30}(?:esgot|indispon)|sem vagas|turma.{0,20}lotad/.test(texto)) return 'vaga_esgotada';
    if (/conflito.{0,30}hor[aá]rio|hor[aá]rio.{0,30}conflito/.test(texto)) return 'conflito_horario';
    if (/j[aá].{0,25}(?:inscrit|inscri[cç][aã]o existente)/.test(texto)) return 'ja_inscrita';
    if (status === 503 || status === 429 || /\bhttp 429\b|too many requests|demasiados pedidos/.test(texto) || /\b503\b|service(?: temporarily)? unavailable|servi[cç]o.{0,30}indispon[ií]vel|manuten[cç][aã]o/.test(texto)) return 'servico_indisponivel';
    if (status >= 500 || /erro do servidor|erro ao processar|internal server error/.test(texto)) return 'erro_servidor';
    if (/timeout|timed out|tempo limite/.test(texto)) return 'timeout';
    if (/econn|net::|network|socket|fetch failed|falha de rede/.test(texto)) return 'erro_rede';
    if (status >= 400) return 'erro_http';
    return 'desconhecido';
}

module.exports = { classificarErro };
