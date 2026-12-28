'use strict';
/**
 * R565 (D496): cursos inventados, muito diferentes uns dos outros, com a forma exata das páginas do InforEstudante (as fixtures anonimizadas de
 * `test/fixtures/real/`): a lista com o regime e as datas, uma tabela por tipo de turma com o tipo no `alt` da caixa, e o feed com as aulas.
 * Servem para provar que nada no sniper depende de um curso. Puro: sem rede nem ficheiros.
 */
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const escapar = (/** @type {unknown} */ t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * @typedef {{ dia: string, de: string, ate: string, semanas?: [number, number], cada?: number }} Aula `semanas`: da primeira à última, a contar de `inicioDasAulas`
 * @typedef {{ codigo: string, aulas: Aula[], vagas?: number, estado?: 'escolhida' | 'livre' | 'sem-vagas', docente?: string }} Turma
 * @typedef {{ codigo: string, nome: string, regime: string, inicio?: string, fim?: string, turmasNaLista?: string[], tipos: Record<string, Turma[]>, inicioDasAulas?: string }} Cadeira
 */

/** @param {Cadeira[]} cadeiras @param {{ abertas?: boolean }} [opcoes] @returns {{ listaHtml: string, paginas: { html: string, feed: any[] }[] }} */
function paginasDoCurso(cadeiras, { abertas = false } = {}) {
    const td = (/** @type {string} */ x) => `<td class="contentCenter">${x}</td>`;
    const listaHtml = `<table class="page"><tbody><tr><td><table class="displaytable"><thead><tr>${['Código', 'Nome', 'Regime', 'Turmas', 'Data Início Inscrições', 'Data Fim Inscrições', '&nbsp;'].map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${cadeiras.map(c => `<tr class="lightrow">${td(c.codigo)}${td(escapar(c.nome))}${td(escapar(c.regime))}${td((c.turmasNaLista ?? []).map(t => `<label title="Turma">${escapar(t)}</label>`).join(' e '))}${td(c.inicio ?? '')}${td(c.fim ?? '')}${td('<a class="botaodetalhes" href="inscrever.do?args=ANON">Inscrições</a>')}</tr>`).join('')}</tbody></table></td></tr></tbody></table>`;
    let id = 500000;
    const paginas = cadeiras.map(c => {
        /** @type {any[]} */
        const feed = [];
        const tabelas = Object.entries(c.tipos).map(([tipo, turmas]) => `<table class="displaytable"><thead><tr>${['Turma', 'Docente(s)', 'Número Aulas', 'Vagas', 'Ver Horário', ...(abertas ? ['Inscrever'] : [])].map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${turmas.map(t => {
            const n = String(++id);
            for (const a of t.aulas) {
                const [de, ate] = a.semanas ?? [0, 13];
                for (let s = de; s <= ate; s += a.cada ?? 1) {
                    const dia = new Date(Date.parse(`${c.inicioDasAulas ?? '2027-02-08'}T00:00:00Z`) + (s * 7 + DIAS.indexOf(a.dia)) * 86400000).toISOString().slice(0, 10);
                    feed.push({ id: n, title: `X${t.codigo}(FX - 1)`, start: `${dia} ${a.de}`, end: `${dia} ${a.ate}`, className: '', description: `${c.nome} (${c.codigo})`, text: `<b>Turma:</b> ${t.codigo}<br/><b>Hora:</b> ${a.de}<br/><b>Docente(s):</b> ${t.docente ?? 'Docente A'}` });
                }
            }
            const inscrever = t.estado === 'sem-vagas' ? '<span class="remember">Sem vagas</span>' : `<input type="checkbox" title="Inscrever" id="inscrever${n}" name="inscrever" alt="${tipo}" value="${n}"${t.estado === 'escolhida' ? ' checked="checked"' : ''}>`;
            return `<tr class="lightrow">${td(escapar(t.codigo))}${td(t.docente ?? 'Docente A')}${td('14')}${td(String(t.vagas ?? 30))}${td(`<input type="checkbox" title="Visibilidade" id="visibilidade${n}" name="visibilidade" alt="${tipo}" value="${n}" checked="checked">`)}${abertas ? td(inscrever) : ''}</tr>`;
        }).join('')}</tbody></table>`).join('');
        return { html: `<table class="page"><tbody><tr><td class="subtitle">\n ${escapar(c.nome)} - ${c.codigo}\n</td></tr></tbody></table>${tabelas || '<table><tr><td>Os horários das aulas desta unidade curricular ainda não se encontram disponíveis.</td></tr></table>'}`, feed };
    });
    return { listaHtml, paginas };
}

/** @param {{ listaHtml: string, paginas: { html: string, feed: any[] }[] }} curso */
const fonteDoCurso = curso => ({ lista: async () => curso.listaHtml, pagina: async (/** @type {{ posicao: number }} */ uc) => curso.paginas[uc.posicao - 1] });

const duas = (/** @type {number} */ n) => String(n).padStart(2, '0');
/** `quantas` turmas de `horas` horas, espalhadas pela semana entre as 8h e as 20h. */
const espalhadas = (/** @type {string} */ tipo, /** @type {number} */ quantas, desvio = 0, horas = 2) => Array.from({ length: quantas }, (_, i) => {
    const vaga = i + desvio, de = 8 + (Math.floor(vaga / 5) * 2) % 12;
    return { codigo: `${tipo}${i + 1}`, aulas: [{ dia: DIAS[vaga % 5], de: `${duas(de)}:00`, ate: `${duas(de + horas)}:00` }] };
});

const S2 = '2.º Semestre';
const abre = { inicio: '08-02-2027 10:00', fim: '19-02-2027 18:00' };

/** @type {Record<string, Cadeira[]>} */
const CURSOS = {
    // Blocos de algumas semanas (as aulas à mesma hora não se cruzam), muitas turmas pequenas, três tipos por cadeira, numerais altos.
    medicina: [
        ...['Anatomia Clínica VII', 'Fisiologia e Biofísica VIII', 'Medicina Interna IX', 'Pediatria', 'Ginecologia/Obstetrícia', 'Saúde Pública (Epidemiologia)', 'Farmacologia II', 'Farmacologia III'].map((nome, u) => ({
            codigo: `0300${1000 + u}`, nome, regime: S2, ...abre,
            tipos: { T: [{ codigo: 'T1', aulas: [{ dia: DIAS[u % 5], de: u < 5 ? '08:00' : '09:00', ate: u < 5 ? '09:00' : '10:00' }] }], TP: espalhadas('TP', 12, u * 3), PL: espalhadas('PL', 24, u * 7, 2) }
        }))
    ],
    blocos: [
        { codigo: '03011111', nome: 'Bloco Cardiovascular', regime: S2, ...abre, tipos: { T: [{ codigo: 'T1', aulas: [{ dia: 'seg', de: '09:00', ate: '13:00', semanas: [0, 4] }] }] } },
        { codigo: '03011112', nome: 'Bloco Respiratório', regime: S2, ...abre, tipos: { T: [{ codigo: 'T1', aulas: [{ dia: 'seg', de: '09:00', ate: '13:00', semanas: [5, 9] }] }] } }
    ],
    // Pós-laboral: só à noite e ao sábado, uma aula ao domingo.
    posLaboral: [
        { codigo: '04000001', nome: 'Direito das Obrigações', regime: S2, ...abre, tipos: { T: [{ codigo: 'T1', aulas: [{ dia: 'seg', de: '18:30', ate: '20:30' }, { dia: 'qua', de: '21:00', ate: '23:00' }] }], TP: [{ codigo: 'TP1', aulas: [{ dia: 'sáb', de: '09:00', ate: '13:00' }] }, { codigo: 'TP2', aulas: [{ dia: 'ter', de: '20:00', ate: '22:30' }] }] } },
        { codigo: '04000002', nome: 'Direito Penal', regime: S2, ...abre, tipos: { TP: [{ codigo: 'TP1', aulas: [{ dia: 'dom', de: '10:00', ate: '12:00' }] }] } }
    ],
    // Trimestres, quadrimestres, anuais e um regime por preencher, tudo no mesmo semestre.
    regimes: [
        { codigo: '05000001', nome: 'Seminário', regime: 'Anual', ...abre, tipos: { S: [{ codigo: 'S1', aulas: [{ dia: 'seg', de: '09:00', ate: '10:00' }] }] } },
        { codigo: '05000002', nome: 'Marketing', regime: '3.º Trimestre', ...abre, tipos: { TP: [{ codigo: 'TP1', aulas: [{ dia: 'ter', de: '09:00', ate: '11:00' }] }] } },
        { codigo: '05000003', nome: 'Finanças', regime: '4.º Trimestre', tipos: { TP: [{ codigo: 'TP1', aulas: [{ dia: 'qua', de: '09:00', ate: '11:00' }] }] } },
        { codigo: '05000004', nome: 'Gestão', regime: '2.º Semestre', ...abre, tipos: { TP: [{ codigo: 'TP1', aulas: [{ dia: 'qui', de: '09:00', ate: '11:00' }] }] } },
        { codigo: '05000005', nome: 'Estágio Curricular', regime: '', ...abre, tipos: { E: [{ codigo: 'E1', aulas: [{ dia: 'sex', de: '09:00', ate: '11:00' }] }] } },
        { codigo: '05000006', nome: 'Contabilidade', regime: '1.º Semestre', inicio: '14-09-2026 10:00', fim: '30-09-2026 18:00', turmasNaLista: ['TP1'], tipos: { TP: [{ codigo: 'TP1', aulas: [] }] } }
    ],
    // Uma cadeira do 1.º semestre que nunca fecha e já tem turma: não pode esconder o semestre a preparar.
    semprAberta: [
        { codigo: '06000001', nome: 'Língua Alemã A1', regime: '1.º Semestre', inicio: '14-09-2026 10:00', turmasNaLista: ['TP1'], tipos: { TP: [{ codigo: 'TP1', aulas: [] }] } },
        { codigo: '06000002', nome: 'Língua Alemã A2', regime: S2, ...abre, tipos: { TP: espalhadas('TP', 3) } }
    ],
    // Códigos de turma com outros feitios: o tipo é o que a página diz.
    codigos: [
        { codigo: '07000001', nome: 'História da Arte', regime: S2, ...abre, tipos: { TP: [{ codigo: 'TP1A', aulas: [{ dia: 'seg', de: '09:00', ate: '11:00' }] }, { codigo: 'TP1B', aulas: [{ dia: 'ter', de: '09:00', ate: '11:00' }] }], O: [{ codigo: 'O1', aulas: [{ dia: 'qua', de: '09:00', ate: '10:00' }] }] } },
        { codigo: '07000002', nome: 'Filosofia', regime: S2, ...abre, tipos: { T: [{ codigo: 'T', aulas: [{ dia: 'qua', de: '10:00', ate: '12:00' }] }], TP: [{ codigo: 'TP 1', aulas: [{ dia: 'qui', de: '09:00', ate: '11:00' }] }, { codigo: 'TP 2', aulas: [{ dia: 'qui', de: '11:00', ate: '13:00' }] }] } },
        { codigo: '07000003', nome: 'Latim', regime: S2, ...abre, tipos: { TP: [{ codigo: 'A', aulas: [{ dia: 'sex', de: '09:00', ate: '11:00' }] }, { codigo: 'B', aulas: [{ dia: 'sex', de: '11:00', ate: '13:00' }] }], PL: [{ codigo: 'PL1.2', aulas: [{ dia: 'sex', de: '14:00', ate: '16:00' }] }] } }
    ],
    // Códigos de cadeira com outro comprimento e letras, e nomes difíceis.
    nomes: [
        { codigo: '1000096', nome: 'e-Learning e Média Digitais', regime: S2, ...abre, tipos: { TP: espalhadas('TP', 2) } },
        { codigo: '020012345', nome: '3D e Animação | Oficina', regime: S2, ...abre, tipos: { TP: espalhadas('TP', 2, 5) } },
        { codigo: 'LET1023', nome: 'Études Françaises: l’Âge classique (XVIIe - XVIIIe)', regime: S2, ...abre, tipos: { TP: espalhadas('TP', 2, 10) } },
        { codigo: '02000001', nome: 'Opção & Projeto <Livre>', regime: S2, ...abre, tipos: { TP: espalhadas('TP', 2, 15) } },
        { codigo: '02000002', nome: 'Temas Avançados de Planeamento, Ordenamento do Território e Desenvolvimento Regional Sustentável em Contexto Europeu', regime: S2, ...abre, tipos: { TP: espalhadas('TP', 2, 20) } },
        { codigo: '02000003', nome: '日本語 I', regime: S2, ...abre, tipos: { TP: espalhadas('TP', 2, 25) } }
    ],
    // Quinze cadeiras de uma vez (anos em atraso), dois tipos cada.
    muitas: Array.from({ length: 15 }, (_, u) => ({ codigo: `0200${2000 + u}`, nome: `Opção Livre ${u + 1}`, regime: S2, ...abre, tipos: { T: [{ codigo: 'T1', aulas: [{ dia: DIAS[u % 5], de: `${duas(8 + Math.floor(u / 5))}:00`, ate: `${duas(9 + Math.floor(u / 5))}:00` }] }], TP: espalhadas('TP', 6, u * 2, 2) } })),
    // Duas teóricas únicas à mesma hora, com muitas turmas à volta: a sobreposição é inevitável, e tem de se provar.
    inevitavel: Array.from({ length: 9 }, (_, u) => ({ codigo: `0201${3000 + u}`, nome: `Unidade Clínica ${u + 1}`, regime: S2, ...abre, tipos: { T: [{ codigo: 'T1', aulas: [{ dia: DIAS[Math.floor(u / 2)], de: '08:00', ate: '09:00' }] }], TP: espalhadas('TP', 14, u * 3), PL: espalhadas('PL', 24, u * 7) } })),
    uma: [{ codigo: '02000009', nome: 'Dissertação', regime: 'Anual', tipos: { OT: [{ codigo: 'OT1', aulas: [{ dia: 'sex', de: '17:00', ate: '18:00' }] }] } }],
    // Aulas quinzenais em semanas alternadas, em cadeiras diferentes, à mesma hora.
    quinzenal: [
        { codigo: '08000001', nome: 'Química Orgânica', regime: S2, ...abre, tipos: { PL: [{ codigo: 'PL1', aulas: [{ dia: 'seg', de: '14:00', ate: '17:00', semanas: [0, 12], cada: 2 }] }] } },
        { codigo: '08000002', nome: 'Física Experimental', regime: S2, ...abre, tipos: { PL: [{ codigo: 'PL1', aulas: [{ dia: 'seg', de: '14:00', ate: '17:00', semanas: [1, 13], cada: 2 }] }] } }
    ]
};

module.exports = { CURSOS, paginasDoCurso, fonteDoCurso, espalhadas };
