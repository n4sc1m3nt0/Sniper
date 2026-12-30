import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';
import { render } from 'ink';
import { App } from '../../src/app.js';
import { ESTADOS_DEMO } from '../../src/dados-demo.js';
import { painelDeDemonstracao } from '../../src/dados-dos-paineis.js';

// R575 (D509): um terminal pequeno, só com o que o Ink escreve: cursor, apagar, e a quebra das linhas mais largas do que a janela. Serve para mudar o tamanho com a app aberta.
export class Terminal {
    constructor(colunas, linhas) { Object.assign(this, { colunas, linhas, x: 0, y: 0, pendente: false, partidas: 0, recebidos: 0 }); this.celulas = this.vazias(); }
    vazias() { return Array.from({ length: this.linhas }, () => Array(this.colunas).fill(' ')); }
    mudar(colunas, linhas) {
        this.celulas = Array.from({ length: linhas }, (_, y) => Array.from({ length: colunas }, (_, x) => this.celulas[y]?.[x] ?? ' '));
        Object.assign(this, { colunas, linhas, x: Math.min(this.x, colunas - 1), y: Math.min(this.y, linhas - 1), pendente: false });
    }
    descer() { if (this.y === this.linhas - 1) { this.celulas.shift(); this.celulas.push(Array(this.colunas).fill(' ')); } else this.y++; }
    /** @param {string} s */
    escrever(s) {
        this.recebidos += s.length;
        for (const [, p, k, c] of s.matchAll(/\u001B\[([?0-9;]*)([A-Za-z])|\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)|\u001B[78=>]|([\s\S])/gu)) {
            const n = parseInt(p, 10) || 0, u = n || 1;
            if (k && k !== 'm') this.pendente = false;
            if (k === 'A') this.y = Math.max(0, this.y - u);
            else if (k === 'B') this.y = Math.min(this.linhas - 1, this.y + u);
            else if (k === 'E') { this.y = Math.min(this.linhas - 1, this.y + u); this.x = 0; }
            else if (k === 'C') this.x = Math.min(this.colunas - 1, this.x + u);
            else if (k === 'G') this.x = u - 1;
            else if (k === 'H') { const [y, x] = p.split(';').map(Number); this.y = Math.min(this.linhas, y || 1) - 1; this.x = Math.min(this.colunas, x || 1) - 1; }
            else if (k === 'J') { if (n) this.celulas = this.vazias(); else { this.celulas[this.y].fill(' ', this.x); for (const l of this.celulas.slice(this.y + 1)) l.fill(' '); } }
            else if (k === 'K') this.celulas[this.y].fill(' ', n ? 0 : this.x, n === 1 ? this.x + 1 : undefined);
            else if (c === '\n') { this.x = 0; this.pendente = false; this.descer(); }
            else if (c === '\r') { this.x = 0; this.pendente = false; }
            else if (c) {
                if (this.pendente) { this.pendente = false; this.x = 0; this.descer(); this.partidas++; }
                this.celulas[this.y][this.x] = c;
                if (this.x === this.colunas - 1) this.pendente = true; else this.x++;
            }
        }
    }
    texto() { return this.celulas.map(l => l.join('').trimEnd()).join('\n'); }
}

/** A app a sério neste terminal; `mudar` faz o que uma janela a mudar de tamanho faz. */
export function abrirApp(colunas, linhas, id = 'espera', opcoes = {}) {
    const terminal = new Terminal(colunas, linhas), estado = ESTADOS_DEMO.find(e => e.id === id);
    const stdout = Object.assign(new EventEmitter(), { columns: colunas, rows: linhas, isTTY: true, write: s => { terminal.escrever(String(s)); return true; } });
    const stdin = Object.assign(new EventEmitter(), { isTTY: true, setEncoding() {}, setRawMode() {}, resume() {}, pause() {}, ref() {}, unref() {}, fila: null, read() { const x = this.fila; this.fila = null; return x; } });
    const app = render(h(App, { ler: () => estado, lerPainel: () => painelDeDemonstracao(estado), intervaloMs: 60_000, semMovimento: true }), /** @type {any} */ ({ stdout, stdin, alternateScreen: true, exitOnCtrlC: false, patchConsole: false, interactive: true, ...opcoes }));
    return { terminal, fechar: () => app.unmount(), mudar(c, l) { terminal.mudar(c, l); stdout.columns = c; stdout.rows = l; stdout.emit('resize'); }, carregar(t) { stdin.fila = t; stdin.emit('readable'); } };
}
