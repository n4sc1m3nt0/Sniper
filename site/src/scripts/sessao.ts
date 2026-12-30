// R571 (D505): a abertura do Início mostra o dia da hora H com os ecrãs verdadeiros da CLI (`scripts/ecras-do-inicio.mjs`), um a seguir ao outro. R577 (D511): com a página pronta, passa a
// mostrar o ciclo que o sniper mostra enquanto não tem conta, ao vivo e desenhado pelo mesmo código. Sem JavaScript, ou com o movimento reduzido, fica o primeiro ecrã; com a
// poupança de dados ligada, ficam as imagens. R589 (D524): num telemóvel na vertical é o mesmo filme, num terminal estreito.
const filme = document.querySelector<HTMLElement>('[data-sessao]');
const vivo = filme?.querySelector<HTMLElement>('[data-vivo]');
const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));
const estreito = matchMedia('(max-width: 40rem)');
let aVista = true, aoVivo = false;

async function correrImagens(quadros: HTMLImageElement[]) {
    await Promise.all(quadros.map(q => { q.loading = 'eager'; return q.decode(); }));
    while (!aoVivo) for (const q of quadros) {
        if (aoVivo) return;
        for (const outro of quadros) outro.classList.toggle('visivel', outro === q); // de uma vez, como num terminal
        await esperar(Number(q.dataset.pausa));
    }
}

async function correrAoVivo(vivo: HTMLElement) {
    await import('../demonstracao/ambiente.mjs');
    const [{ CICLO_ESTREITO, IMAGEM_MS, momentoDoCiclo, quadroDoCiclo }, { svg, svgDaLinha, COLUNAS, LINHAS }] = await Promise.all([import('../demonstracao/ecras.mjs'), import('../../scripts/terminal-svg.mjs')]);
    const desenhar = (ms: number) => (quadroDoCiclo(momentoDoCiclo(ms).quadro, tamanho, ms) as string).split('\n').slice(0, tamanho.linhas);
    let tamanho = { colunas: COLUNAS, linhas: LINHAS }, vistas: string[] = [], linhas: SVGGElement[] = [];
    const preparar = () => {
        tamanho = estreito.matches ? CICLO_ESTREITO : { colunas: COLUNAS, linhas: LINHAS };
        vivo.innerHTML = svg('', 'O sniper em demonstração', tamanho);
        const grupo = vivo.querySelector('svg > g[font-family]') as SVGGElement; // o grupo que dá a letra de largura fixa
        vistas = []; linhas = Array.from({ length: tamanho.linhas }, () => grupo.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g')));
    };
    await Promise.all(['400', '700'].map(peso => document.fonts.load(`${peso} 14px "JetBrains Mono Terminal"`, 'a✓'))); // a letra chega antes do filme, para não mudar à vista
    preparar();
    const pintar = (ms: number) => desenhar(ms).forEach((texto, y) => { if (vistas[y] !== texto) { vistas[y] = texto; linhas[y].innerHTML = svgDaLinha(texto, y); } }); // só as linhas que mudaram
    pintar(0);
    aoVivo = true; vivo.hidden = false;
    estreito.addEventListener('change', () => { preparar(); pintar(andou); }); // o telemóvel rodou
    let andou = 0, antes = performance.now(), espera = IMAGEM_MS;
    const imagem = (agora: number) => {
        requestAnimationFrame(imagem);
        if (!aVista || document.hidden) { antes = agora; return; } // fora da vista não se desenha nada
        if (agora - antes < espera - 4) return;
        andou += Math.min(agora - antes, 200); antes = agora;
        const inicio = performance.now();
        pintar(andou);
        espera = Math.max(IMAGEM_MS, 2 * (performance.now() - inicio)); // num computador lento, menos imagens, para a página continuar a responder
    };
    requestAnimationFrame(imagem);
}

if (filme && vivo && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new IntersectionObserver(([e]) => { aVista = e.isIntersecting; }).observe(filme);
    const poupar = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const comImagens = () => { aoVivo = false; vivo.hidden = true; correrImagens([...filme.querySelectorAll<HTMLImageElement>('img')]).catch(() => { /* uma imagem que não chegou: fica o primeiro ecrã */ }); };
    if (poupar) comImagens();
    else {
        const comecar = () => { correrAoVivo(vivo).catch(comImagens); };
        if (document.readyState === 'complete') comecar(); else window.addEventListener('load', comecar, { once: true });
    }
}
