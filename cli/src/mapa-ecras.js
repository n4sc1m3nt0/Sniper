// O mapa único de ecrãs e teclas da CLI (R182, N6; D184, regra 8). É só um quadro de dados: o `App` não o lê, mas `cli/test/mapa-ecras.test.js`
// compara-o com o `acaoDaTecla` (o que o código faz) e com a tabela de `docs/DESIGN-CLI.md` (o que está escrito). Um ecrã novo sem entrada aqui falha o teste.
// `ecra`: o valor que o anfitrião guarda (`null` = o estado); `tecla` e `acao`: a tecla que o abre e o que o `acaoDaTecla` devolve; `desde`: os ecrãs onde essa tecla o abre;
// `requer`: a opção do `acaoDaTecla` sem a qual não abre; `foraDaJanela`: não abre perto da hora H (D160); `esc`: quem trata do Esc (`anfitriao` fecha, `ecra` é do ecrã).

/** @type {ReadonlyArray<{ ecra: string | null, nome: string, como: string, sai: string, tecla?: string, acao?: string, desde?: (string | null)[], requer?: string, foraDaJanela?: boolean, esc?: 'anfitriao' | 'ecra', escAcao?: string }>} */
export const MAPA_DE_ECRAS = Object.freeze([
    { ecra: null, nome: 'Estado', como: 'é o ecrã de base', sai: 'Ctrl+C, duas vezes, fecha a app (de qualquer ecrã; R569, D503)' },
    { ecra: 'ajuda', nome: 'Ajuda', tecla: '?', acao: 'alternar-ajuda', desde: [null, 'ajuda', 'detalhes'], como: '? no estado e nos detalhes', sai: '? ou Esc' },
    { ecra: 'detalhes', nome: 'Detalhes', tecla: 'd', acao: 'alternar-detalhes', desde: [null, 'ajuda', 'detalhes'], como: 'd no estado e na ajuda', sai: 'd ou Esc' },
    { ecra: 'paleta', nome: 'Paleta', tecla: '/', acao: 'abrir-paleta', desde: [null, 'ajuda', 'detalhes'], como: '/ no estado, na ajuda e nos detalhes', sai: 'Esc fecha' },
    { ecra: 'comando', nome: 'Comando', esc: 'ecra', como: 'Enter na paleta, ou começar a caça às vagas (R558, D486)', sai: 'Esc volta à paleta (da caça, ao estado); a correr, pergunta e o segundo Esc pára o comando' },
    { ecra: 'turmas', nome: 'Turmas', esc: 'ecra', como: 'Enter na linha Turmas das Configurações quando não há a tecla i, ou vindo do controlo manual dela (havendo, a linha abre o ecrã da tecla i: beta, decisão 23); sem tecla própria (R325, U15b)', sai: 'Esc volta sem gravar (às Configurações, se vieram de lá); com respostas por gravar ambos perguntam antes (Enter sai, n fica)' },
    { ecra: 'configurar', nome: 'Configurar', esc: 'ecra', como: 'Enter nas turmas, sem proposta ou com ela ilegível', sai: 'Esc volta às turmas (e pára o processo)' },
    { ecra: 'ensaio', nome: 'Ensaio', tecla: 'e', acao: 'abrir-ensaio', desde: [null, 'ajuda', 'detalhes'], requer: 'comEnsaio', foraDaJanela: true, esc: 'ecra', como: 'e no estado, na ajuda e nos detalhes', sai: 'Esc volta (e pára o processo)' },
    { ecra: 'autopiloto', nome: 'iA', tecla: 'i', acao: 'abrir-autopiloto', desde: [null, 'ajuda', 'detalhes'], requer: 'comAutopiloto', foraDaJanela: true, esc: 'ecra', como: 'i no estado, na ajuda e nos detalhes; Enter no estado (R334, A1, D316)', sai: 'Esc volta (e pára o processo)' },
    { ecra: 'automacao', nome: 'Automação', esc: 'ecra', como: 'Enter na linha Automação das Configurações (R325, U15b: sem tecla própria)', sai: 'Esc volta (menos a meio da ação)' },
    { ecra: 'dia-d', nome: 'Dia D', esc: 'ecra', como: 'Enter na linha Automação das Configurações, fora do macOS (beta, decisão 22)', sai: 'Esc volta às Configurações' },
    { ecra: 'resultado', nome: 'Resultado', tecla: 'r', acao: 'abrir-resultado', desde: [null, 'ajuda', 'detalhes'], requer: 'comResultado', esc: 'ecra', como: 'r no estado, na ajuda e nos detalhes', sai: 'Esc volta' },
    { ecra: 'vagas', nome: 'Caça às vagas', esc: 'ecra', como: 'v no resultado, fora da hora H', sai: 'Esc volta ao resultado' },
    { ecra: 'configuracoes', nome: 'Configurações', tecla: 'c', acao: 'abrir-configuracoes', desde: [null, 'ajuda', 'detalhes'], requer: 'comConfiguracoes', como: 'c no estado, na ajuda e nos detalhes', sai: 'Esc volta' },
    { ecra: 'depois-da-hora-h', nome: 'Vagas depois da hora H', esc: 'ecra', como: 'Enter na linha Vagas das Configurações, com uma configuração feita e fora da hora H (R549, D478)', sai: 'Esc volta às Configurações sem mudar nada' },
    { ecra: 'limpeza', nome: 'Limpar configurações', esc: 'ecra', como: 'Enter na linha Limpeza das Configurações, ou /limpar-configuracoes na paleta, fora da hora H (R591, D526)', sai: 'Esc volta sem limpar; depois da limpeza, Enter reabre o sniper' },
    { ecra: 'credenciais', nome: 'Credenciais', tecla: 'c', acao: 'abrir-credenciais', desde: ['arranque'], requer: 'comFluxo', esc: 'ecra', como: 'c no arranque; Enter nas Configurações; pedidas ao abrir o ecrã do Enter sem conta (R335, A2)', sai: 'Esc cancela (nas Configurações volta a elas)' },
    { ecra: 'boas-vindas', nome: 'Boas-vindas', esc: 'anfitriao', escAcao: null, como: 'no primeiro arranque', sai: 'Enter e → avançam as quatro páginas e a última continua; ← e Esc recuam; s salta' },
    { ecra: 'arranque', nome: 'Arranque', esc: 'anfitriao', escAcao: 'voltar-boas-vindas', como: 'depois das boas-vindas (ou com --arranque)', sai: 'Enter continua; Esc volta às boas-vindas (com --arranque não faz nada)' }
]);
