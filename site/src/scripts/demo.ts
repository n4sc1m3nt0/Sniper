// R509 (D417, D362): o passador da demonstração do Início. Mostra um ecrã de cada vez: os números escolhem o ecrã, as setas passam ao
// anterior ou ao seguinte, e as teclas ← → fazem o mesmo com o foco na demonstração. Não passa sozinho: lê-se cada ecrã ao seu ritmo.
// Sem JavaScript fica o primeiro ecrã, com a sua legenda, e os botões não aparecem.
const demo = document.querySelector<HTMLElement>('[data-demo]');

if (demo) {
    const quadros = [...demo.querySelectorAll<HTMLImageElement>('[data-quadro]')];
    const legendas = [...demo.querySelectorAll<HTMLElement>('[data-legenda]')];
    const passos = [...demo.querySelectorAll<HTMLButtonElement>('[data-passo]')];
    const conta = demo.querySelector<HTMLElement>('[data-conta]');
    const total = quadros.length;
    let atual = 0;

    const mostrar = (n: number) => {
        atual = (n + total) % total;
        quadros.forEach((q, i) => { q.hidden = i !== atual; });
        legendas.forEach((l, i) => { l.hidden = i !== atual; });
        passos.forEach((p, i) => { if (i === atual) p.setAttribute('aria-current', 'step'); else p.removeAttribute('aria-current'); });
        if (conta) conta.textContent = `${atual + 1} / ${total}`;
        const seguinte = quadros[(atual + 1) % total]; // o próximo já carregado, para a troca ser imediata
        if (seguinte) seguinte.loading = 'eager';
    };

    passos.forEach((p, i) => p.addEventListener('click', () => mostrar(i)));
    demo.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach(b => b.addEventListener('click', () => mostrar(atual + Number(b.dataset.ir))));
    demo.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') { mostrar(atual + 1); e.preventDefault(); }
        if (e.key === 'ArrowLeft') { mostrar(atual - 1); e.preventDefault(); }
    });
    demo.dataset.pronto = '';
}
