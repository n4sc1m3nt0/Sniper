// R571 (D505): a abertura do Início mostra o dia da hora H com os ecrãs verdadeiros da CLI (`scripts/ecras-do-inicio.mjs`), um a seguir ao outro. R577 (D511): com a página pronta, passa a
// mostrar o ciclo que o sniper mostra enquanto não tem conta, ao vivo e desenhado pelo mesmo código. Sem JavaScript, ou com o movimento reduzido, fica o primeiro ecrã; num telemóvel, ou
// com a poupança de dados ligada, ficam as imagens.
const filme = document.querySelector<HTMLElement>('[data-sessao]');
const vivo = filme?.querySelector<HTMLElement>('[data-vivo]');
const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));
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
    const [{ CICLO, quadroDoCiclo }, { svg, COLUNAS, LINHAS }] = await Promise.all([import('../demonstracao/ecras.mjs'), import('../../scripts/terminal-svg.mjs')]);
    for (let i = 0; ; i = (i + 1) % CICLO.length) {
        while (!aVista || document.hidden) await esperar(300); // fora da vista não se desenha nada
        vivo.innerHTML = svg(quadroDoCiclo(CICLO[i], { colunas: COLUNAS, linhas: LINHAS }), 'O sniper em demonstração');
        aoVivo = true; vivo.hidden = false;
        await esperar(CICLO[i].dura);
    }
}

if (filme && vivo && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new IntersectionObserver(([e]) => { aVista = e.isIntersecting; }).observe(filme);
    const poupar = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const comImagens = () => { aoVivo = false; vivo.hidden = true; correrImagens([...filme.querySelectorAll<HTMLImageElement>('img')]).catch(() => { /* uma imagem que não chegou: fica o primeiro ecrã */ }); };
    if (matchMedia('(max-width: 40rem)').matches || poupar) comImagens();
    else {
        const comecar = () => { correrAoVivo(vivo).catch(comImagens); };
        if (document.readyState === 'complete') comecar(); else window.addEventListener('load', comecar, { once: true });
    }
}
