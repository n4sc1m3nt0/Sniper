// O relógio da hora H, o único movimento da página: conta de 09:59:57 até a primeira UC ficar pronta a gravar, 665 ms depois das
// 10:00 (a mediana medida no ensaio, docs/MEDIR-ABERTURA.md). Sem JavaScript, ou com o movimento reduzido, fica o estado final,
// que já está no HTML.
const relogio = document.querySelector<HTMLElement>('[data-relogio]');
const legenda = document.querySelector<HTMLElement>('[data-legenda]');
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (relogio && legenda && !reduzido) {
    const final = { hms: relogio.querySelector('.hms')!.textContent, ms: relogio.querySelector('.ms')!.textContent, legenda: legenda.innerHTML };
    const INICIO = -3000, DETETADO = 412, PRONTO = 665;
    const hms = relogio.querySelector<HTMLElement>('.hms')!, ms = relogio.querySelector<HTMLElement>('.ms')!;
    const desenhar = (t: number) => {
        const total = 10 * 3600 * 1000 + Math.floor(t);
        const h = Math.floor(total / 3600000), m = Math.floor(total / 60000) % 60, s = Math.floor(total / 1000) % 60;
        hms.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        ms.textContent = `,${String(total % 1000).padStart(3, '0')}`;
        relogio.dataset.estado = t >= 0 ? 'aberto' : 'antes';
    };
    legenda.textContent = 'A sessão já está aberta. À espera da hora H.';
    const comeco = performance.now();
    let fase = 0;
    const passo = (agora: number) => {
        const t = Math.min(INICIO + (agora - comeco), PRONTO);
        desenhar(t);
        if (fase === 0 && t >= DETETADO) { fase = 1; legenda.textContent = 'Inscrições abertas. A escolher a melhor turma com vagas…'; }
        if (t >= PRONTO) { hms.textContent = final.hms; ms.textContent = final.ms; legenda.innerHTML = final.legenda; return; }
        requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
}
