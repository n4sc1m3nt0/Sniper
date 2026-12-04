// Regras puras de colar e de editar um campo de uma linha (R201, U3a, D193). Sem React, sem Ink, sem ficheiros.
// O estado é `{ t, c }`: o texto e a posição do cursor. A palavra-passe usa as mesmas funções, mas o cursor fica sempre no fim
// (não se vê, D107), e o texto vive numa referência, nunca no estado do React.

const CONTROLOS = /[\u0000-\u001F\u007F-\u009F]/g;

/** Colado no utilizador: sem mudanças de linha, sem controlos e sem espaços nas pontas. */
export function limparColadoVisivel(texto) {
    return String(texto).replace(CONTROLOS, '').trim();
}

/** Colado na palavra-passe: sai só uma mudança de linha do fim. O resto (espaços incluídos) conta; uma mudança de linha no meio fica para o escritor do `.env` recusar com o motivo. */
export function limparColadoSegredo(texto) {
    return String(texto).replace(/(\r\n|\n|\r)$/, '');
}

export const vazio = () => ({ t: '', c: 0 });

export function inserir({ t, c }, novo) {
    return { t: t.slice(0, c) + novo + t.slice(c), c: c + novo.length };
}

export function apagarAntes({ t, c }) {
    return c > 0 ? { t: t.slice(0, c - 1) + t.slice(c), c: c - 1 } : { t, c };
}

/** Ctrl+U: apaga tudo o que está antes do cursor. */
export function apagarAteInicio({ t, c }) {
    return { t: t.slice(c), c: 0 };
}

/** Ctrl+W: apaga os espaços e a palavra antes do cursor. */
export function apagarPalavra({ t, c }) {
    const antes = t.slice(0, c).replace(/\s+$/, '').replace(/\S+$/, '');
    return { t: antes + t.slice(c), c: antes.length };
}

export function mover({ t, c }, passo) {
    return { t, c: Math.min(t.length, Math.max(0, c + passo)) };
}
