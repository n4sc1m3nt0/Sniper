// R595 (D535): um terminal que guarda a cor de cada célula e que se pode parar a meio de uma escrita: é o que o Terminal do Mac faz quando desenha antes de ter recebido a imagem toda.
const PECAS = /\u001B\[([?0-9;]*)([A-Za-z])|\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)|\u001B[78=>]|([\s\S])/gu;
const NADA = Object.freeze({ letra: '39', fundo: '49', tracos: '' });

/** O estilo depois de mais um código. @param {{ letra: string, fundo: string, tracos: string }} de @param {string} codigos */
function estiloCom(de, codigos) {
    const p = (codigos || '0').split(';').map(Number), tracos = new Set(de.tracos.split(',').filter(Boolean));
    let { letra, fundo } = de;
    for (let k = 0; k < p.length; k++) {
        const c = p[k];
        if (c === 0) { letra = '39'; fundo = '49'; tracos.clear(); }
        else if (c === 38 || c === 48) { const n = p[k + 1] === 2 ? 5 : 3, cor = p.slice(k, k + n).join(';'); if (c === 38) letra = cor; else fundo = cor; k += n - 1; }
        else if (c === 22) { tracos.delete('1'); tracos.delete('2'); }
        else if (c >= 23 && c <= 29) tracos.delete(String(c - 20));
        else if (c < 10) tracos.add(String(c));
        else if ((c >= 30 && c <= 39) || (c >= 90 && c <= 97)) letra = String(c);
        else fundo = String(c);
    }
    return { letra, fundo, tracos: [...tracos].sort().join(',') };
}

export class TerminalDeCores {
    /** @param {number} colunas @param {number} linhas */
    constructor(colunas, linhas) { Object.assign(this, { colunas, linhas, x: 0, y: 0, pendente: false, estilo: NADA }); this.celulas = Array.from({ length: linhas }, () => Array(colunas).fill(this.com(' '))); }
    /** Num espaço não se vê a cor da letra: só o fundo. */
    com(c) { const { letra, fundo, tracos } = this.estilo; return c === ' ' ? ` |${fundo}` : `${c}|${fundo}|${letra}|${tracos}`; }
    copia() { return this.celulas.map(l => [...l]); }
    descer() { if (this.y < this.linhas - 1) this.y++; else { this.celulas.shift(); this.celulas.push(Array(this.colunas).fill(` |49`)); this.rolou = true; } }
    /** @param {string} s @param {(t: TerminalDeCores) => void} [aCadaPasso] corre depois de cada letra e de cada código */
    escrever(s, aCadaPasso) {
        for (const [, p, k, c] of s.matchAll(PECAS)) {
            const n = parseInt(p, 10) || 0, u = n || 1;
            if (k && k !== 'm') this.pendente = false;
            if (k === 'm') this.estilo = estiloCom(this.estilo, p);
            else if (k === 'A') this.y = Math.max(0, this.y - u);
            else if (k === 'B') this.y = Math.min(this.linhas - 1, this.y + u);
            else if (k === 'E') { this.y = Math.min(this.linhas - 1, this.y + u); this.x = 0; }
            else if (k === 'C') this.x = Math.min(this.colunas - 1, this.x + u);
            else if (k === 'G') this.x = Math.min(this.colunas, u) - 1;
            else if (k === 'H') { const [y, x] = p.split(';').map(Number); this.y = Math.min(this.linhas, y || 1) - 1; this.x = Math.min(this.colunas, x || 1) - 1; }
            else if (k === 'J') { this.celulas[this.y].fill(this.com(' '), this.x); for (const l of this.celulas.slice(this.y + 1)) l.fill(this.com(' ')); }
            else if (k === 'K') this.celulas[this.y].fill(this.com(' '), n ? 0 : this.x, n === 1 ? this.x + 1 : undefined);
            else if (c === '\n') { this.x = 0; this.pendente = false; this.descer(); }
            else if (c === '\r') { this.x = 0; this.pendente = false; }
            else if (c) {
                if (this.pendente) { this.pendente = false; this.x = 0; this.descer(); }
                this.celulas[this.y][this.x] = this.com(c);
                if (this.x === this.colunas - 1) this.pendente = true; else this.x++;
            }
            aCadaPasso?.(this);
        }
    }
}
