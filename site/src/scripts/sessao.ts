// O terminal do Início conta o que o Sniper faz, linha a linha: o iA prepara, a hora H chega, a turma fica gravada. Volta ao
// início depois de uma pausa, e a cada volta grava outras disciplinas (R502). Sem JavaScript, ou com o movimento reduzido, a sessão inteira já está no HTML.
const sessao = document.querySelector<HTMLElement>('[data-sessao]');
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (sessao && !reduzido) {
    const linhas = [...sessao.querySelectorAll<HTMLLIElement>('li')];
    const comando = sessao.querySelector<HTMLElement>('.eu');
    const textoComando = comando?.textContent ?? '';
    const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));
    const ucs = [...sessao.querySelectorAll<HTMLElement>('[data-uc]')];
    const CONJUNTOS = [
        ucs.map(u => u.textContent ?? ''),
        ['Análise Matemática II · TP4', 'Física Geral · PL2', 'Probabilidades e Estatística · TP1'],
        ['Programação Orientada a Objetos · PL5', 'Arquitetura de Computadores · TP3', 'Álgebra Linear · TP2'],
        ['Microeconomia · TP6', 'Contabilidade Financeira · TP2', 'Estatística Aplicada · PL1'],
        ['Anatomia I · PL4', 'Bioquímica · TP1', 'Histologia · PL2'],
        ['Mecânica dos Materiais · TP3', 'Termodinâmica · PL2', 'Desenho Técnico · PL6'],
        ['Inteligência Artificial · PL2', 'Engenharia de Software · TP1', 'Compiladores · PL3']
    ];
    let volta = 0;
    sessao.dataset.animado = '';

    const correr = async () => {
        for (;;) {
            linhas.forEach(l => l.classList.remove('visivel', 'cursor'));
            CONJUNTOS[volta % CONJUNTOS.length].forEach((nome, i) => { if (ucs[i]) ucs[i].textContent = nome; });
            volta++;
            if (comando) comando.textContent = '';
            await esperar(500);
            for (const [i, linha] of linhas.entries()) {
                linha.classList.add('visivel');
                if (i === 0 && comando) {
                    linha.classList.add('cursor');
                    for (let n = 1; n <= textoComando.length; n++) { comando.textContent = textoComando.slice(0, n); await esperar(90); }
                    await esperar(350);
                    linha.classList.remove('cursor');
                    continue;
                }
                await esperar(Number(linha.dataset.pausa ?? 650));
            }
            linhas.at(-1)?.classList.add('cursor');
            await esperar(5200);
        }
    };
    correr();
}
