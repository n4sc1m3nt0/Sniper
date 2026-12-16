// O terminal do Início conta o que o sniper faz, linha a linha: o iA prepara, a hora H chega, as turmas ficam gravadas. Volta ao
// início depois de uma pausa e, a cada volta, conta outro cenário inteiro (R503): outra hora H e outras horas antes dela, outras
// preferências, outras UCs e turmas, outros tempos de abertura e de gravação, e outro destino do resultado. Sem JavaScript, ou com
// o movimento reduzido, fica o primeiro cenário, que já está no HTML. R507: a barra do terminal tem a hora; antes da abertura conta os
// últimos segundos ao milissegundo, a borda acende e, na hora H, o terminal dá um clarão.

interface Cenario {
    /** A hora H, "HH:MM". */
    hora: string;
    ucs: number;
    turmas: number;
    preferencias: string;
    /** Segundos antes da hora H em que o iA leu a conta, e quanto tempo levou o «sim». */
    leituraAntes: number;
    decisao: number;
    /** Milissegundos depois da hora H: a abertura vista, cada gravação e o resultado enviado. */
    aberta: number;
    gravadas: [number, number, number];
    enviado: number;
    disciplinas: [string, string, string];
    destino: 'telemóvel' | 'email';
}

const CENARIOS: Cenario[] = [
    { hora: '10:00', ucs: 5, turmas: 14, preferencias: 'sem aulas à sexta, almoço livre', leituraAntes: 1138, decisao: 38, aberta: 412, gravadas: [665, 1104, 1690], enviado: 2318,
        disciplinas: ['Sistemas Operativos · PL3', 'Bases de Dados · TP2', 'Redes de Computadores · PL1'], destino: 'telemóvel' },
    { hora: '14:00', ucs: 6, turmas: 19, preferencias: 'só de manhã, sem buracos', leituraAntes: 2412, decisao: 51, aberta: 388, gravadas: [602, 1047, 1533], enviado: 2164,
        disciplinas: ['Análise Matemática II · TP4', 'Física Geral · PL2', 'Probabilidades e Estatística · TP1'], destino: 'telemóvel' },
    { hora: '09:30', ucs: 4, turmas: 11, preferencias: 'tardes livres, terças sem aulas', leituraAntes: 1805, decisao: 27, aberta: 455, gravadas: [711, 1189, 1702], enviado: 2391,
        disciplinas: ['Programação Orientada a Objetos · PL5', 'Arquitetura de Computadores · TP3', 'Álgebra Linear · TP2'], destino: 'email' },
    { hora: '18:00', ucs: 7, turmas: 23, preferencias: 'à volta do emprego, sem sábados', leituraAntes: 3020, decisao: 64, aberta: 371, gravadas: [598, 1012, 1477], enviado: 2056,
        disciplinas: ['Microeconomia · TP6', 'Contabilidade Financeira · TP2', 'Estatística Aplicada · PL1'], destino: 'telemóvel' },
    { hora: '11:00', ucs: 5, turmas: 16, preferencias: 'manhãs, almoço livre, sem mudar de polo', leituraAntes: 1460, decisao: 45, aberta: 433, gravadas: [689, 1131, 1648], enviado: 2275,
        disciplinas: ['Anatomia I · PL4', 'Bioquímica · TP1', 'Histologia · PL2'], destino: 'email' },
    { hora: '16:30', ucs: 6, turmas: 18, preferencias: 'quarta livre, nada antes das 10h', leituraAntes: 2210, decisao: 33, aberta: 396, gravadas: [640, 1078, 1561], enviado: 2202,
        disciplinas: ['Mecânica dos Materiais · TP3', 'Termodinâmica · PL2', 'Desenho Técnico · PL6'], destino: 'telemóvel' },
    { hora: '10:00', ucs: 5, turmas: 15, preferencias: 'dias compactos, sexta livre', leituraAntes: 960, decisao: 41, aberta: 404, gravadas: [651, 1090, 1612], enviado: 2240,
        disciplinas: ['Inteligência Artificial · PL2', 'Engenharia de Software · TP1', 'Compiladores · PL3'], destino: 'email' }
];

const dois = (n: number) => String(n).padStart(2, '0');
/** A hora H mais `ms` milissegundos (negativos para antes), como o registo a escreve: "HH:MM:SS" ou "HH:MM:SS,mmm". */
function relogio(hora: string, ms: number, comMs: boolean): string {
    const [h, m] = hora.split(':').map(Number);
    const total = ((h * 3600 + m * 60) * 1000 + ms + 86_400_000) % 86_400_000;
    const s = Math.floor(total / 1000);
    const texto = `${dois(Math.floor(s / 3600))}:${dois(Math.floor(s / 60) % 60)}:${dois(s % 60)}`;
    return comMs ? `${texto},${String(total % 1000).padStart(3, '0')}` : texto;
}

const sessao = document.querySelector<HTMLElement>('[data-sessao]');
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (sessao && !reduzido) {
    const linhas = [...sessao.querySelectorAll<HTMLLIElement>('li')];
    const horas = [...sessao.querySelectorAll<HTMLElement>('.t')];
    const campo = (nome: string) => sessao.querySelector<HTMLElement>(`[data-c="${nome}"]`);
    const ucs = [...sessao.querySelectorAll<HTMLElement>('[data-uc]')];
    const comando = sessao.querySelector<HTMLElement>('.eu');
    const terminal = sessao.closest<HTMLElement>('.terminal');
    const barra = terminal?.querySelector<HTMLElement>('[data-hora]');
    let atual: Cenario = CENARIOS[0];
    const porNaBarra = (texto: string) => { if (barra) barra.textContent = texto; };
    /** Os últimos segundos antes da abertura, ao milissegundo, até à abertura vista. */
    const contagem = (c: Cenario) => new Promise<void>(fim => {
        const de = -2600, ate = c.aberta, duracao = 1700, inicio = performance.now();
        const passo = (agora: number) => {
            const f = Math.min(1, (agora - inicio) / duracao);
            const ms = Math.round(de + (ate - de) * (1 - Math.pow(1 - f, 2)));
            porNaBarra(relogio(c.hora, ms, true));
            if (f < 1) requestAnimationFrame(passo); else fim();
        };
        requestAnimationFrame(passo);
    });
    const textoComando = comando?.textContent ?? '';
    const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));

    const mostrar = (c: Cenario) => {
        const leitura = -c.leituraAntes * 1000;
        const tempos: [number, boolean][] = [
            [leitura, false], [leitura + c.decisao * 1000, false], [-600_000, false], [-120_000, false],
            [c.aberta, true], [c.gravadas[0], true], [c.gravadas[1], true], [c.gravadas[2], true], [c.enviado, true]
        ];
        tempos.forEach(([ms, comMs], i) => { if (horas[i]) horas[i].textContent = relogio(c.hora, ms, comMs); });
        const l = campo('leitura'); if (l) l.textContent = `${c.ucs} UCs, ${c.turmas} turmas lidas da tua conta`;
        const p = campo('preferencias'); if (p) p.textContent = c.preferencias;
        const d = campo('destino'); if (d) d.textContent = c.destino === 'email' ? 'resultado enviado por email' : 'resultado enviado para o telemóvel';
        c.disciplinas.forEach((nome, i) => { if (ucs[i]) ucs[i].textContent = nome; });
        atual = c;
        porNaBarra(relogio(c.hora, leitura - 4000, false));
    };

    sessao.dataset.animado = '';
    const correr = async () => {
        for (let volta = 0; ; volta++) {
            linhas.forEach(l => l.classList.remove('visivel', 'cursor'));
            mostrar(CENARIOS[volta % CENARIOS.length]);
            if (comando) comando.textContent = '';
            await esperar(500);
            for (const [i, linha] of linhas.entries()) {
                if (linha.querySelector('.m') && terminal) {
                    terminal.classList.add('ao-vivo');
                    await contagem(atual);
                    terminal.classList.add('hora-h');
                    setTimeout(() => terminal.classList.remove('hora-h'), 1500);
                }
                linha.classList.add('visivel');
                if (i > 0 && horas[i - 1]) porNaBarra(horas[i - 1].textContent ?? '');
                if (i === 0 && comando) {
                    linha.classList.add('cursor');
                    for (let n = 1; n <= textoComando.length; n++) { comando.textContent = textoComando.slice(0, n); await esperar(90); }
                    await esperar(350);
                    linha.classList.remove('cursor');
                    continue;
                }
                await esperar(Number(linha.dataset.pausa ?? 650));
            }
            terminal?.classList.remove('ao-vivo');
            linhas.at(-1)?.classList.add('cursor');
            await esperar(5200);
        }
    };
    correr();
}
