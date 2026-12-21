// Paleta de comandos da tecla «:» (D95, D103 a D105). Só lista, pesquisa e mostra o comando
// equivalente: nunca o executa (D103). A lista é fixa no código (D104): nenhum comando que
// grava inscrições, apaga, captura ou abre o site real; um teste obriga a classificar cada script novo.

const comando = (nome, descricao) => Object.freeze({ nome, comando: `npm run ${nome}`, descricao });

/** Comandos que a paleta mostra: não abrem o site real e não gravam inscrições. */
export const COMANDOS = Object.freeze([
    comando('estado', 'Estado de cada UC, lido do ficheiro de estado'),
    comando('relatorio', 'Relatório em Markdown de uma corrida (escreve em outputs/)'),
    comando('diagnostico', 'Pacote de diagnóstico para enviar, sem segredos (escreve em outputs/)'),
    comando('diagnostico-host', 'Verifica o computador: corrente, rede, disco (escreve em outputs/)'),
    comando('ics', 'Calendário .ics das aulas escolhidas (escreve em outputs/)')
]);

/** Scripts do package.json que ficam de fora de propósito (gravam, apagam, abrem o site real, escrevem fora do projeto ou são do desenvolvimento). */
export const EXCLUIDOS = Object.freeze([
    'enviar-diagnostico', // R515: mostra o diagnóstico e pergunta antes de o enviar; corre-se fora da CLI (D422)
    'entrar', // R530: liga este computador à conta de beta tester, com um código confirmado no site; corre-se fora da CLI
    'atualizar', // R497: instala a versão nova noutra pasta e reaponta o comando; corre-se fora da CLI (D413)
    'comando', // R485: escreve ~/.local/bin/sniper e o ficheiro do shell, fora do projeto (D405)
    'lancar', // R492: publica a release no R2 (D410); é do agente, à ordem do dono
    'testers', // R514: lista e revoga os beta testers no D1 do site (D420; aprovar faz-se no /dev desde a R530); só do dono
    'supabase-auth', // R521: aplica a configuração da entrada das contas no Supabase (D431); só do dono
    'inscrever-agora', 'agendar', 'limpar', 'login-manual', 'capturar', 'ensaio', 'ensaio-caos', 'preflight',
    'verificar', 'deriva', 'listar', 'exportar', 'vigia', 'configurar', 'ler-plataforma', 'prontidao', 'vigia-plataforma', 'autopiloto', 'compatibilidade', 'otimizar', 'anonimizar',
    'test', 'cli:test', 'cli', 'check', 'typecheck', 'mock', 'medir-espaco', 'medir-abertura', 'postinstall'
]);

/** Minúsculas e sem acentos, para a pesquisa (D105). */
export function normalizarPesquisa(texto) {
    return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function filtrarComandos(texto) {
    const procura = normalizarPesquisa(texto).trim();
    if (!procura) return [...COMANDOS];
    return COMANDOS.filter(c => normalizarPesquisa(`${c.nome} ${c.descricao}`).includes(procura));
}

/** Mantém o índice dentro da lista filtrada. */
export function indiceValido(indice, total) {
    return total ? Math.min(Math.max(indice, 0), total - 1) : 0;
}
