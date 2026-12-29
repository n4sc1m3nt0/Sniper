// R559 (D487): a demonstração no browser. O motor (src/demonstracao/motor.mjs) decide tudo; aqui só se desenha, se ouvem as teclas e se conta o
// tempo. As teclas só contam com o foco no terminal, para a página continuar a responder ao teclado como qualquer outra.
import { inicio, tecla, espera, passar, desenhar, irPara, etapaDe } from '../demonstracao/motor.mjs';

type Parte = [texto: string, cor: string, forte?: boolean, bloco?: number, cheio?: boolean | 'curso'];
interface Linha { partes?: Parte[]; painel?: string; nota?: string; linhas?: Linha[]; titulo?: string; contagem?: string; alvo?: Parte[]; nomes?: boolean; legenda?: boolean; conta?: string; cor?: string; lado?: Parte[]; colunas?: Linha[][]; sel?: boolean; toque?: string; dias?: string[]; fixa?: boolean; curta?: boolean }
interface Botao { nome: string; tecla: string }

const raiz = document.querySelector<HTMLElement>('[data-demonstracao]');
const peca = (nome: string) => raiz?.querySelector<HTMLElement>(`[data-${nome}]`) as HTMLElement;

if (raiz) {
    const terminal = peca('terminal'), linhas = peca('linhas'), teclas = peca('teclas'), guia = peca('guia'), botoes = peca('botoes'), aviso = peca('aviso');
    const etapas = [...raiz.querySelectorAll<HTMLButtonElement>('[data-etapa]')];
    let estado = inicio();
    let faseVista = '', textoVisto = '';
    let relogio: number | undefined;

    const criar = (tag: string, classe = '', texto = '') => { const n = document.createElement(tag); if (classe) n.className = classe; if (texto) n.textContent = texto; return n; };
    const pedaco = ([texto, cor, forte, bloco, cheio]: Parte) => criar(forte ? 'b' : 'span', `c-${cor}${bloco === undefined ? '' : ` f f-${bloco}${texto === '▌' ? ' barra' : ''}${cheio === 'curso' ? ' curso' : cheio ? ' cheio' : ''}`}`, texto);
    const botao = (classe: string, acao: string) => { const b = criar('button', classe) as HTMLButtonElement; b.type = 'button'; b.dataset.acao = acao; return b; };

    const linha = (l: Linha): HTMLElement => {
        if (l.colunas) { const c = criar('div', 'l-colunas'); for (const parte of l.colunas) { const d = criar('div'); d.append(...parte.map(linha)); c.append(d); } return c; }
        if (l.painel !== undefined) { // R568: um painel, com o nome e a nota na borda de cima
            const d = criar('div', 'l-painel'), t = criar('p', 'l-titulo');
            t.append(criar('b', 'c-marca', l.painel));
            if (l.nota) t.append(criar('span', 'c-secundario', l.nota));
            const corpo = criar('div', 'l-corpo');
            corpo.append(...(l.linhas ?? []).map(linha));
            d.append(t, corpo);
            return d;
        }
        if (l.titulo !== undefined) { const t = criar('p', 'l-titulo'); t.append(criar('b', 'c-marca', l.titulo)); if (l.contagem) t.append(criar('b', 'c-texto', l.contagem)); return t; }
        if (l.conta !== undefined) { // R570: o contador, em grande, com a legenda ao lado
            const d = criar('div', 'l-conta'), lado = criar('div');
            lado.append(...(l.lado ?? []).map(p => { const n = criar('p'); n.append(pedaco(p)); return n; }));
            d.append(criar('b', `c-${l.cor}`, l.conta), lado);
            return d;
        }
        if (l.alvo) { const a = criar('p', `l-alvo${l.nomes ? ' l-nomes' : ''}`); a.append(...l.alvo.map(pedaco)); return a; }
        const classe = `l${l.sel ? ' sel' : ''}${l.fixa ? ' fixa' : ''}${l.curta ? ' curta' : ''}${l.legenda ? ' legenda' : ''}`;
        const partes = l.partes ?? [];
        if (l.toque) { const b = botao(`${classe} l-toque`, l.toque); b.append(...partes.map(pedaco)); return b; }
        const p = criar('p', classe);
        if (l.dias) { // a linha dos dias livres: cada dia é um botão
            p.append(...partes.slice(0, 2).map(pedaco));
            l.dias.forEach((dia, i) => { const b = botao('l-dia', `dia:${i}`); b.textContent = dia; p.append(b); });
        } else p.append(...partes.map(pedaco));
        return p;
    };

    const mostrar = () => {
        const comFoco = document.activeElement instanceof HTMLElement && raiz.contains(document.activeElement) ? document.activeElement : null;
        const acaoComFoco = comFoco?.dataset.acao, noGuia = Boolean(comFoco && guia.contains(comFoco));
        const d = desenhar(estado, { estreito: matchMedia('(max-width: 40rem)').matches });
        const modo = peca('modo');
        modo.textContent = d.modo; modo.dataset.real = String(d.modo !== 'SIMULAÇÃO');
        peca('hora').textContent = d.hora;
        linhas.replaceChildren(...(d.linhas as Linha[]).map(linha));
        teclas.replaceChildren(...d.teclas.map((t: { tecla: string; nome: string; acao: string }) => { const b = botao('demo-tecla', t.acao); b.append(criar('b', '', t.tecla), ` ${t.nome}`); return b; }));
        const texto = peca('guia-texto');
        if (texto.textContent !== d.guia) texto.textContent = d.guia;
        botoes.replaceChildren(
            ...(d.botoes as Botao[]).map(b => { const n = botao('botao', b.tecla); n.textContent = b.nome; return n; }),
            ...(d.outros as Botao[]).map(b => { const n = botao('botao fantasma', b.tecla); n.textContent = b.nome; return n; })
        );
        if (d.fim) {
            const instalar = criar('a', 'botao', 'Instalar o sniper') as HTMLAnchorElement; instalar.href = '/instalar';
            const outra = botao('botao fantasma', 'de-novo'); outra.textContent = 'Ver outra vez';
            botoes.append(instalar, outra);
        }
        aviso.hidden = !d.notificacao;
        peca('aviso-texto').textContent = d.notificacao ?? '';
        const atual = etapaDe(estado);
        for (const b of etapas) if (b.dataset.etapa === atual) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        if (comFoco && !comFoco.isConnected) { // o botão carregado foi redesenhado: o foco segue para o que ficou no lugar dele
            const igual = [...raiz.querySelectorAll<HTMLElement>('[data-acao]')].find(b => b.dataset.acao === acaoComFoco && guia.contains(b) === noGuia);
            (igual ?? (noGuia ? botoes.querySelector<HTMLElement>('button, a') : null) ?? terminal).focus({ preventScroll: true });
        }
        if (faseVista && faseVista !== estado.fase) peca('cabeca').scrollIntoView({ block: 'nearest' }); // um ecrã novo lê-se do princípio
        else if (textoVisto !== estado.texto) linhas.querySelector('.c-cursor')?.scrollIntoView({ block: 'nearest' }); // a escrever, o campo por cima do guia
        faseVista = estado.fase; textoVisto = estado.texto;
        clearTimeout(relogio);
        const ms = espera(estado);
        if (ms !== null) relogio = window.setTimeout(() => { estado = passar(estado); mostrar(); }, ms);
    };
    const premir = (t: string) => { estado = tecla(estado, t); mostrar(); };

    raiz.addEventListener('click', evento => {
        const alvo = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-acao], [data-etapa]') : null;
        if (alvo?.dataset.etapa) { estado = irPara(alvo.dataset.etapa); mostrar(); }
        else if (alvo?.dataset.acao) premir(alvo.dataset.acao);
        else if (alvo === null && evento.target instanceof Element && evento.target.closest('[data-terminal]')) terminal.focus({ preventScroll: true });
    });
    const NOMES: Record<string, string> = { Enter: 'Enter', Escape: 'Esc', ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esquerda', ArrowRight: 'direita', ' ': 'espaco', Backspace: 'apagar' };
    terminal.addEventListener('keydown', evento => {
        if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
        const noBotao = evento.target !== terminal && (evento.key === 'Enter' || evento.key === ' ');
        const nome = NOMES[evento.key] ?? (evento.key.length === 1 ? evento.key : null);
        if (!nome || noBotao) return; // o Tab segue o seu caminho, e um botão com o foco carrega-se a si próprio
        evento.preventDefault();
        premir(nome);
    });

    terminal.tabIndex = 0;
    guia.hidden = false;
    for (const b of etapas) b.disabled = false;
    mostrar();
}
