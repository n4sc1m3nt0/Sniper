// R559 (D487), R571 (D505): a demonstração no browser. O motor (`motor.mjs`) decide o que acontece; os ecrãs (`ecras.mjs`) são os da CLI, desenhados pelo mesmo código; aqui
// pintam-se as células, ouvem-se as teclas e conta-se o tempo. As teclas só contam com o foco no terminal, para a página continuar a responder como qualquer outra.
import '../demonstracao/ambiente.mjs';
import { caminhoDosPontos } from '../demonstracao/pontos.mjs';
import { inicio, espera, passar, desenhar, irPara, etapaDe } from '../demonstracao/motor.mjs';

interface Botao { nome: string; tecla: string }
interface Tamanho { colunas: number; linhas: number }
type Pedaco = [texto: string, frente: string | null, fundo: string | null, forte: boolean];

const raiz = document.querySelector<HTMLElement>('[data-demonstracao]');
const peca = (nome: string) => raiz?.querySelector<HTMLElement>(`[data-${nome}]`) as HTMLElement;
/** O que se desenha em vez de se escrever: as molduras, as barras e os blocos têm de tocar uns nos outros, seja qual for a letra que o browser tem. */
const DESENHADOS: Record<string, string> = { '─': 'h', '│': 'v', '╭': 'se', '╮': 'so', '╰': 'ne', '╯': 'no', '━': 'hh', '▌': 'meio', '█': 'b8', '▇': 'b7', '▆': 'b6', '▅': 'b5', '▄': 'b4', '▃': 'b3', '▂': 'b2', '▁': 'b1', '▏': 'cursor', '●': 'cheio', '○': 'vazio', '◉': 'alvo', '▰': 'passo', '▱': 'passo d-oco' };

async function comecar(raiz: HTMLElement) {
    const { CICLO_ESTREITO, IMAGEM_MS, criarAnimacao, momentoDoCiclo, quadroDoCiclo, quadroDe, linhasDoQuadro, tamanhoPara, premir: premirNoEcra, toqueEm } = await import('../demonstracao/ecras.mjs');
    const terminal = peca('terminal'), ecra = peca('ecra'), guia = peca('guia'), botoes = peca('botoes'), aviso = peca('aviso');
    const etapas = [...raiz.querySelectorAll<HTMLButtonElement>('[data-etapa]')];
    let estado = inicio(), faseVista = '', relogio: number | undefined, celula = 8, alto = 18, vistas: string[] = [], tamanho: Tamanho = { colunas: 120, linhas: 36 };
    let alturaGuardada = '', ciclo: number | null = null, antesDoCiclo = 0, cenaVista = '', descanso: number | undefined, aVista = true, animar: number | undefined; // R577 (D511): sem ninguém a mexer, o terminal mostra o ciclo do sniper; um toque volta ao mesmo ponto
    // R583 (D518): as animações do sniper, com os mesmos acontecimentos
    const animador = criarAnimacao();
    const calmo = matchMedia('(prefers-reduced-motion: reduce)');

    const criar = (tag: string, classe = '', texto = '') => { const n = document.createElement(tag); if (classe) n.className = classe; if (texto) n.textContent = texto; return n; };
    const botao = (classe: string, acao: string, nome: string) => { const b = criar('button', classe, nome) as HTMLButtonElement; b.type = 'button'; b.dataset.acao = acao; return b; };

    const SVG = 'http://www.w3.org/2000/svg';
    /** A curva da ligação: um ponto redondo por cada ponto aceso, no lugar certo da célula. */
    const pontos = (t: string) => {
        const largura = [...t].length * celula, svg = document.createElementNS(SVG, 'svg'), caminho = document.createElementNS(SVG, 'path');
        for (const [nome, valor] of [['class', 'd d-pontos'], ['width', String(largura)], ['height', String(alto)], ['viewBox', `0 0 ${largura} ${alto}`], ['aria-hidden', 'true']]) svg.setAttribute(nome, valor);
        for (const [nome, valor] of [['d', caminhoDosPontos(t, celula, alto)], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', String(celula * 0.37)], ['stroke-linecap', 'round']]) caminho.setAttribute(nome, valor);
        svg.append(caminho);
        return svg;
    };
    /** Um pedaço com a largura certa em píxeis inteiros; os sinais que a letra pode não ter ficam cada um na sua célula. */
    const pedaco = ([texto, frente, fundo, forte]: Pedaco) => {
        const s = criar('span', 'p');
        s.style.width = `${[...texto].length * celula}px`;
        if (frente) s.style.color = frente;
        if (fundo) s.style.backgroundColor = fundo;
        if (forte) s.style.fontWeight = '700';
        for (const t of texto.match(/[\u0020-\u024F–]+|[\u2800-\u28FF]+|([─━█▇▆▅▄▃▂▁])\1*|./gu) ?? []) {
            if (/^[\u0020-\u024F–]/u.test(t)) { s.append(t); continue; }
            if (/^[\u2800-\u28FF]/u.test(t)) { if (frente !== fundo) s.append(pontos(t)); continue; } // R591: o gráfico pinta-se com o fundo
            const nome = DESENHADOS[[...t][0]], c = criar('i', nome ? `d d-${nome}` : 'g', t); // uma fila do mesmo sinal é uma peça só, sem emendas
            c.style.width = `${[...t].length * celula}px`;
            s.append(c);
        }
        return s;
    };
    const pintar = () => {
        // o lugar que há decide o terminal: 120 colunas como no sniper, menos num ecrã médio, e uma coluna de painéis num telemóvel
        const livre = ecra.clientWidth - parseFloat(getComputedStyle(ecra).paddingLeft) * 2;
        const antes = `${celula} ${tamanho.colunas}`;
        celula = livre >= 840 ? Math.min(9, Math.floor(livre / 120)) : livre >= 320 ? (livre >= 640 ? 8 : livre >= 560 ? 7 : 8) : 7;
        tamanho = tamanhoPara(estado, Math.floor(livre / celula));
        const maisBaixo = ciclo !== null && tamanho.colunas < 80; // R589 (D524): num telemóvel o ciclo tem uma altura só, e a caixa guarda a que tinha: a página não salta
        ecra.style.minHeight = maisBaixo ? alturaGuardada : '';
        if (maisBaixo) tamanho = { colunas: tamanho.colunas, linhas: CICLO_ESTREITO.linhas };
        alto = Math.round(celula * 2.2);
        if (antes !== `${celula} ${tamanho.colunas}`) vistas = [];
        ecra.style.fontSize = `${celula / 0.6}px`; ecra.style.lineHeight = `${alto}px`;
        ecra.style.setProperty('--celula', `${celula}px`); ecra.style.setProperty('--alto', `${alto}px`); ecra.style.setProperty('--largura', `${tamanho.colunas * celula}px`);
        clearTimeout(animar);
        const animacao = ciclo === null && !calmo.matches ? animador.em(estado, performance.now(), tamanho) : undefined;
        if (animacao && animacao.espera !== null && aVista) animar = window.setTimeout(pintar, Math.max(IMAGEM_MS, animacao.espera));
        const linhas = (ciclo === null ? quadroDe(estado, tamanho, undefined, animacao) : quadroDoCiclo(momentoDoCiclo(ciclo).quadro, tamanho, ciclo)).split('\n');
        while (linhas.length < tamanho.linhas) linhas.push('');
        const pedacos = linhasDoQuadro(linhas.join('\n')) as Pedaco[][];
        while (ecra.children.length > linhas.length) ecra.lastElementChild?.remove();
        linhas.forEach((l, i) => {
            const chave = JSON.stringify(pedacos[i]);
            if (vistas[i] === chave && ecra.children[i]) return;
            const linha = criar('div', 'l');
            linha.append(...pedacos[i].map(pedaco));
            if (ecra.children[i]) ecra.children[i].replaceWith(linha); else ecra.append(linha);
            vistas[i] = chave;
        });
        vistas.length = linhas.length;
    };

    const voltar = () => { ciclo = null; mostrar(); (botoes.querySelector<HTMLElement>('button, a') ?? terminal).focus({ preventScroll: true }); };
    /** R589: num telemóvel o ciclo pode ser mais baixo do que a caixa; quem está mais abaixo na página ficava com ela vazia. */
    const filmeAVista = () => tamanho.colunas >= 80 || ecra.getBoundingClientRect().top + CICLO_ESTREITO.linhas * alto > window.innerHeight / 3;
    /** O instante `ms` do ciclo. R578: 30 imagens por segundo, menos se o computador não acompanhar. */
    const mostrarCiclo = (ms: number) => {
        if (!aVista || document.hidden || !filmeAVista()) { ciclo = null; mostrar(); return; }
        const comecou = ciclo === null;
        const inicio = performance.now();
        if (comecou) { alturaGuardada = `${ecra.offsetHeight}px`; guia.style.minHeight = `${guia.offsetHeight}px`; } // R590: a barra também, porque o texto do filme pode ter menos linhas
        ciclo = ms; antesDoCiclo = inicio;
        pintar();
        if (comecou) {
            peca('guia-texto').textContent = 'Demonstração automática. Tecla ou toque para voltar.';
            botoes.replaceChildren(botao('botao', 'voltar', 'Voltar'));
        }
        const { cena, foco } = momentoDoCiclo(ms).quadro, vista = `${cena} ${foco}`;
        if (comecou || vista !== cenaVista) {
            cenaVista = vista;
            aviso.hidden = cena !== 'resultado' || foco > 0; // com um painel ampliado, a notificação tapava-o
            peca('aviso-texto').textContent = '5 de 5 turmas inscritas e confirmadas';
        }
        relogio = window.setTimeout(() => mostrarCiclo(ms + Math.min(200, performance.now() - antesDoCiclo)), Math.max(4, Math.max(IMAGEM_MS, 2 * (performance.now() - inicio)) - (performance.now() - inicio)));
    };
    const descansar = () => {
        clearTimeout(descanso);
        descanso = window.setTimeout(() => { if (ciclo === null && espera(estado) === null && !calmo.matches && aVista && !document.hidden) { clearTimeout(relogio); mostrarCiclo(0); } else if (ciclo === null) descansar(); }, 30_000);
    };

    const mostrar = () => {
        descansar();
        guia.style.minHeight = '';
        const comFoco = document.activeElement instanceof HTMLElement && guia.contains(document.activeElement) ? document.activeElement : null;
        const d = desenhar(estado);
        pintar();
        const texto = peca('guia-texto');
        if (texto.textContent !== d.guia) texto.textContent = d.guia;
        botoes.replaceChildren(...(d.botoes as Botao[]).map(b => botao('botao', b.tecla, b.nome)), ...(d.outros as Botao[]).map(b => botao('botao fantasma', b.tecla, b.nome)));
        if (d.fim) {
            const instalar = criar('a', 'botao', 'Instalar o sniper') as HTMLAnchorElement; instalar.href = '/instalar';
            botoes.append(instalar, botao('botao fantasma', 'de-novo', 'Ver outra vez'));
        }
        aviso.hidden = !d.notificacao;
        peca('aviso-texto').textContent = d.notificacao ?? '';
        const atual = etapaDe(estado);
        for (const b of etapas) if (b.dataset.etapa === atual) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        if (comFoco && !comFoco.isConnected) { // o botão carregado foi redesenhado: o foco segue para o que ficou no lugar dele
            const igual = [...botoes.querySelectorAll<HTMLElement>('[data-acao]')].find(b => b.dataset.acao === comFoco.dataset.acao);
            (igual ?? botoes.querySelector<HTMLElement>('button, a') ?? terminal).focus({ preventScroll: true });
        }
        if (faseVista && faseVista !== estado.fase) terminal.scrollIntoView({ block: 'nearest' }); // um ecrã novo lê-se do princípio
        faseVista = estado.fase;
        clearTimeout(relogio);
        const ms = espera(estado);
        if (ms !== null) relogio = window.setTimeout(() => { estado = passar(estado); mostrar(); }, ms);
    };
    const premir = (t: string) => { if (ciclo !== null) { voltar(); return; } animador.premir(t, performance.now()); estado = premirNoEcra(estado, t, tamanho); mostrar(); };

    raiz.addEventListener('click', evento => {
        if (!(evento.target instanceof Element)) return;
        const alvo = evento.target.closest<HTMLElement>('[data-acao], [data-etapa]');
        if (ciclo !== null && !alvo?.dataset.etapa) { voltar(); return; }
        if (alvo?.dataset.etapa) { ciclo = null; estado = irPara(alvo.dataset.etapa); mostrar(); return; }
        if (alvo?.dataset.acao) { premir(alvo.dataset.acao); return; }
        if (!evento.target.closest('[data-terminal]')) return;
        terminal.focus({ preventScroll: true });
        const primeira = ecra.firstElementChild?.getBoundingClientRect();
        if (!primeira || !ecra.contains(evento.target) || window.getSelection()?.toString()) return;
        const t = toqueEm(estado, Math.floor((evento.clientX - primeira.left) / celula), Math.floor((evento.clientY - primeira.top) / alto), tamanho);
        if (t) premir(t);
    });
    const NOMES: Record<string, string> = { Enter: 'Enter', Escape: 'Esc', ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esquerda', ArrowRight: 'direita', ' ': 'espaco', Backspace: 'apagar' };
    terminal.addEventListener('keydown', evento => {
        if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
        const nome = NOMES[evento.key] ?? (evento.key.length === 1 ? evento.key : null);
        if (!nome) return; // o Tab segue o seu caminho: sai do terminal, como em qualquer página
        evento.preventDefault();
        premir(nome);
    });
    let largura = 0;
    new ResizeObserver(() => { if (ecra.clientWidth !== largura) { largura = ecra.clientWidth; pintar(); } }).observe(ecra);

    new IntersectionObserver(([e]) => { const antes = aVista; aVista = e.isIntersecting; if (aVista && !antes && ciclo === null) pintar(); }).observe(terminal);
    window.addEventListener('keydown', evento => { if (ciclo === null || evento.ctrlKey || evento.metaKey || evento.altKey || ['Tab', 'Shift', 'Enter', ' '].includes(evento.key)) return; evento.preventDefault(); voltar(); }); // R578: também sem o terminal selecionado; o Enter e o espaço são do botão que tiver o foco
    for (const nome of ['pointermove', 'touchmove', 'keydown', 'wheel'] as const) window.addEventListener(nome, () => { if (ciclo === null) descansar(); }, { passive: true }); // quem está a ler a página não é interrompido
    ecra.replaceChildren();
    terminal.tabIndex = 0;
    guia.hidden = false;
    for (const b of etapas) b.disabled = false;
    mostrar();
}

if (raiz) comecar(raiz).catch(() => { peca('ecra').textContent = 'Não foi possível abrir a demonstração neste browser. Os ecrãs do sniper estão no Início.'; });
