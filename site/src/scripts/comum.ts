// O que todas as páginas fazem: copiar o comando, mostrar a versão mais recente (do latest.json deste site) e fazer aparecer as
// secções quando entram no ecrã. Sem JavaScript, tudo fica visível e o comando seleciona-se à mão.
document.documentElement.classList.add('js');

for (const botao of document.querySelectorAll<HTMLButtonElement>('[data-copiar]')) {
    const estado = botao.parentElement?.querySelector<HTMLElement>('[data-estado-copia]');
    botao.addEventListener('click', async () => {
        const texto = document.getElementById(botao.dataset.copiar ?? '')?.textContent ?? '';
        try {
            await navigator.clipboard.writeText(texto.trim());
            botao.dataset.copiado = '';
            botao.setAttribute('aria-label', 'Copiado');
            if (estado) estado.textContent = 'Comando copiado.';
            setTimeout(() => { delete botao.dataset.copiado; botao.setAttribute('aria-label', 'Copiar o comando'); if (estado) estado.textContent = ''; }, 1800);
        } catch {
            const sel = getSelection(); const alvo = document.getElementById(botao.dataset.copiar ?? '');
            if (sel && alvo) { const r = document.createRange(); r.selectNodeContents(alvo); sel.removeAllRanges(); sel.addRange(r); }
        }
    });
}

const alvos = document.querySelectorAll<HTMLElement>('[data-versao]');
if (alvos.length) {
    fetch('/latest.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : null))
        .then((dados: { versao?: unknown } | null) => {
            const versao = typeof dados?.versao === 'string' && /^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(dados.versao) ? dados.versao : null;
            if (!versao) return;
            for (const alvo of alvos) {
                const sitio = alvo.querySelector('[data-versao-texto]');
                if (sitio) sitio.textContent = `v${versao}`;
                alvo.dataset.versao = versao;
            }
        })
        .catch(() => {});
}

const aparecem = document.querySelectorAll<HTMLElement>('[data-aparece]');
if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(entradas => {
        for (const e of entradas) if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: .12 });
    aparecem.forEach(el => obs.observe(el));
} else aparecem.forEach(el => el.classList.add('visto'));
