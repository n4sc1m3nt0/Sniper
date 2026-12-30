// Regras puras de colar e de editar um campo de uma linha (R201, U3a, D193). Sem React, sem Ink, sem ficheiros.
// O estado é `{ t, c }`: o texto e a posição do cursor. A palavra-passe usa as mesmas funções, mas o cursor fica sempre no fim
// (D107; no ecrã vê-se um asterisco por carácter, D513), e o texto vive numa referência, nunca no estado do React.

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

const limitar = ({ t, c }, maximo) => (t.length > maximo ? { t: t.slice(0, maximo), c: Math.min(c, maximo) } : { t, c });

/** A regra única das teclas de um campo curto (R202, U3b): devolve o estado novo, ou `null` se a tecla não é do campo (Enter, Esc, Tab, Ctrl+outra). */
export function editarComTecla(estado, entrada, chave, { maximo = Infinity } = {}) {
    if (chave.ctrl && entrada === 'u') return apagarAteInicio(estado);
    if (chave.ctrl && entrada === 'w') return apagarPalavra(estado);
    if (chave.leftArrow) return mover(estado, -1);
    if (chave.rightArrow) return mover(estado, 1);
    if (chave.backspace || chave.delete) return apagarAntes(estado);
    if (entrada && !chave.ctrl && !chave.meta && !chave.tab) return limitar(inserir(estado, entrada), maximo);
    return null;
}

/** Um colado num campo visível: limpo, no cursor e dentro do limite; se ficar vazio, devolve o mesmo estado. */
export function colarVisivel(estado, texto, maximo = Infinity) {
    const limpo = limparColadoVisivel(texto);
    return limpo ? limitar(inserir(estado, limpo), maximo) : estado;
}
