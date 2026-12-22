// R540 (o dono: «uma animação de roleta em que as claims vão rodando entre si»): os quatro rolos do Início rodam em cascata, como os de uma
// slot machine. Cada jogada dá uma volta inteira e pára na claim seguinte, por isso todas aparecem. Só roda à vista, pára com o rato em cima
// e no botão. Sem JavaScript, ou com prefers-reduced-motion, as claims ficam todas à vista, paradas.
const roleta = document.querySelector<HTMLElement>('[data-roleta]');
const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const ENTRE_JOGADAS_MS = 3800;
const RODAR_MS = 1500;
const CASCATA_MS = 170;
const COPIAS = 3; // uma volta inteira mais uma claim cabe sempre em três cópias

if (roleta && !menosMovimento.matches) {
    const botao = roleta.querySelector<HTMLButtonElement>('.roleta-pausa');
    const originais = [...roleta.querySelectorAll<HTMLElement>('.fita')].map(fita => ({ fita, claims: [...fita.children] }));
    let jogada = 0;
    let parada = false;
    let aVista = false;
    let comORato = false;
    let relogio = 0;

    for (const { fita, claims } of originais) {
        for (let i = 1; i < COPIAS; i++) {
            for (const c of claims) {
                const copia = c.cloneNode(true) as HTMLElement;
                copia.setAttribute('aria-hidden', 'true'); // um leitor de ecrã lê cada claim uma vez
                fita.append(copia);
            }
        }
    }

    const posicao = (n: number, total: number) => `translateY(${-(n / (total * COPIAS)) * 100}%)`;
    const rodar = () => {
        originais.forEach(({ fita, claims }, i) => {
            const total = claims.length;
            const de = jogada % total;
            fita.style.transform = posicao((de + 1) % total, total); // onde fica depois; a animação cobre-o até lá
            fita.animate([{ transform: posicao(de, total) }, { transform: posicao(de + total + 1, total) }],
                { duration: RODAR_MS + i * CASCATA_MS, delay: i * CASCATA_MS, easing: 'cubic-bezier(.3, .05, .12, 1)', fill: 'backwards' });
        });
        jogada++;
    };
    const acertar = () => {
        clearInterval(relogio);
        if (!parada && aVista && !comORato && !document.hidden) relogio = window.setInterval(rodar, ENTRE_JOGADAS_MS);
    };

    roleta.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { comORato = true; acertar(); } });
    roleta.addEventListener('pointerleave', () => { comORato = false; acertar(); });
    document.addEventListener('visibilitychange', acertar);
    new IntersectionObserver(([e]) => { aVista = e.isIntersecting; acertar(); }, { threshold: 0.4 }).observe(roleta);
    if (botao) {
        botao.hidden = false;
        botao.addEventListener('click', () => {
            parada = !parada;
            botao.textContent = parada ? 'Rodar outra vez' : 'Parar a roleta';
            acertar();
        });
    }
    roleta.dataset.pronta = '';
}
