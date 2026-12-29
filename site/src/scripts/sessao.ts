// R571 (D505): a abertura do Início mostra o dia da hora H com os ecrãs verdadeiros da CLI (`scripts/ecras-do-inicio.mjs`), um a seguir ao outro: pronto, a contar, a turma que
// esgota, o plano B e o resultado. Sem JavaScript, ou com o movimento reduzido, fica o primeiro ecrã.
const filme = document.querySelector<HTMLElement>('[data-sessao]');

if (filme && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const quadros = [...filme.querySelectorAll<HTMLImageElement>('img')];
    const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));
    const correr = async () => {
        await Promise.all(quadros.map(q => { q.loading = 'eager'; return q.decode(); }));
        for (;;) for (const q of quadros) {
            for (const outro of quadros) outro.classList.toggle('visivel', outro === q); // de uma vez, como num terminal
            await esperar(Number(q.dataset.pausa));
        }
    };
    correr().catch(() => { /* uma imagem que não chegou: fica o primeiro ecrã */ });
}
