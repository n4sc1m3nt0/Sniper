// Dados fixos dos estados do modelo (docs/modelo, R146, D162; os seis da D161 na R150): contam a mesma história de ponta a ponta
// (hora H 16:46). Nada daqui é estado real; as frases do registo são as que o núcleo escreve (R571; um teste confere-as em `src/`).
const ALVOS = [['Álgebra Linear', 'TP2'], ['Programação II', 'T1'], ['Bases de Dados', 'PL3'], ['Redes de Computadores', 'TP1'], ['Sistemas Operativos', 'T2']];
const PRONTIDAO = ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos'];
const alvo = (i, simbolo, estado, detalhe) => ({ nome: ALVOS[i][0], simbolo, estado, detalhe });
const feitos = ate => [0, 1, 2].slice(0, ate).map(i => alvo(i, '✓', 'assegurado', `turma ${ALVOS[i][1]}`));
const registo = linhas => linhas.map(([hora, texto]) => ({ hora, texto }));
const pontos = fez => [['T-60', '15:46'], ['T-10', '16:36'], ['T-2 ', '16:44']].map(([nome, hora]) => ({ nome, hora, feito: fez }));
const base = { horaH: '16:46', prontidao: PRONTIDAO.map(nome => ({ nome, ok: true })) };
const semFalhar = (...nomes) => PRONTIDAO.map(nome => ({ nome, ok: !nomes.includes(nome) }));

export const ESTADOS_DEMO = [
    {
        ...base, id: 'espera', modo: 'simulacao', agora: '14:32:00', hora: '14:32', janela: false, selecionado: 0,
        selo: { tom: 'sucesso', texto: 'EM POSIÇÃO' }, titulo: 'Pronto para a hora H', contador: 'T-2:14:00',
        subtitulo: 'Simulação: nada será gravado no site.', contagem: '0/5', pontos: pontos(false),
        alvos: ALVOS.map((a, i) => alvo(i, '○', 'em mira', 'à espera da abertura')),
        situacao: ['A aguardar a abertura', 'próximo ponto: T-60 às 15:46'],
        registo: registo([['14:02:40', 'Lock do agendador adquirido. PID 41268.'], ['14:02:41', '[OK] Host — Disco: 48210 MB livres; mínimo 250 MB'], ['14:02:41', 'Aquecimento 5 minutos antes.'], ['14:32:00', 'Faltam 134.0 minutos. A verificar de novo em 30s...']])
    },
    {
        ...base, id: 'incerta', modo: 'gravacao', agora: '16:46:44', hora: '16:46', janela: true, selecionado: 3,
        selo: { tom: 'aviso', texto: 'ATENÇÃO' }, titulo: 'Um alvo incerto', contador: 'H+0:00:44',
        subtitulo: 'Incerto não é falhado: o bot confere a lista antes de gravar de novo.', contagem: '3/5', pontos: pontos(true),
        alvos: [...feitos(3), alvo(3, '⚠', 'incerto', 'gravações sem confirmação: 1'), alvo(4, '○', 'em mira', 'na fila')],
        situacao: ['A conferir a lista: Redes de Computadores', 'próxima verificação em 30 s'],
        registo: registo([['16:46:00', '[Álgebra Linear] Coluna "Inscrever" detetada! A tentar inscrever...'], ['16:46:02', 'Confirmado na lista de inscrições: Álgebra Linear aparece com a turma TP2 ("TP2").'], ['16:46:04', 'Confirmado na lista de inscrições: Programação II aparece com a turma T1 ("T1").'], ['16:46:06', 'Confirmado na lista de inscrições: Bases de Dados aparece com a turma PL3 ("PL3").'], ['16:46:09', 'Sem confirmação de que a turma "TP1" ficou atribuída.'], ['16:46:40', '[Redes de Computadores] A lista ainda não mostra a gravação que ficou sem resposta; nova leitura a seguir.']])
    },
    {
        ...base, id: 'falha', modo: 'gravacao', agora: '16:46:31', hora: '16:46', janela: true, selecionado: 3,
        selo: { tom: 'vermelho', texto: 'FALHA' }, titulo: 'Um alvo falhado', contador: 'H+0:00:31',
        subtitulo: 'Redes de Computadores: sem vagas em TP1. O bot continua com os outros alvos.', contagem: '3/5', pontos: pontos(true),
        alvos: [...feitos(3), alvo(3, '✗', 'falhado', 'sem vagas em TP1'), alvo(4, '○', 'em mira', 'na fila')],
        situacao: ['A inscrever: Sistemas Operativos', 'próxima ronda em 1.5 s'],
        registo: registo([['16:46:00', '[Álgebra Linear] Coluna "Inscrever" detetada! A tentar inscrever...'], ['16:46:06', 'Confirmado na lista de inscrições: Bases de Dados aparece com a turma PL3 ("PL3").'], ['16:46:09', 'Turma "TP1" sem vagas ("Sem vagas" na coluna Inscrever).'], ['16:46:30', '[Sistemas Operativos] A tentar a turma T2...']])
    },
    {
        ...base, id: 'terminou', modo: 'simulacao', agora: '16:49:05', hora: '16:49', janela: false, selecionado: 0,
        selo: { tom: 'dados', texto: 'SIMULADO' }, titulo: '5 de 5 simuladas · nada gravado', contador: 'encerrado 16:46',
        subtitulo: 'Nenhuma inscrição foi feita no site.', contagem: '5/5', pontos: pontos(true),
        alvos: ALVOS.map((a, i) => alvo(i, '◇', 'simulado', `turma ${a[1]} · nada gravado`)),
        situacao: ['Processo parado', 'sem próxima ronda'],
        registo: registo([['--:--:--', 'sem corrida em curso']])
    },
    {
        ...base, id: 'espera-real', modo: 'gravacao', agora: '14:32:00', hora: '14:32', janela: false, selecionado: 0,
        selo: { tom: 'sucesso', texto: 'EM POSIÇÃO' }, titulo: 'Pronto para a hora H', contador: 'T-2:14:00',
        subtitulo: 'Gravação real: o bot vai inscrever no site à abertura.', contagem: '0/5', pontos: pontos(false),
        alvos: ALVOS.map((a, i) => alvo(i, '○', 'em mira', 'à espera da abertura')),
        situacao: ['A aguardar a abertura', 'próximo ponto: T-60 às 15:46'],
        registo: registo([['14:02:40', 'Lock do agendador adquirido. PID 41268.'], ['14:02:41', '[OK] Host — Disco: 48210 MB livres; mínimo 250 MB'], ['14:02:41', 'Aquecimento 5 minutos antes.'], ['14:32:00', 'Faltam 134.0 minutos. A verificar de novo em 30s...']])
    },
    {
        ...base, id: 'terminou-real', modo: 'gravacao', agora: '16:49:05', hora: '16:49', janela: false, selecionado: 0,
        selo: { tom: 'sucesso', texto: 'CONCLUÍDO' }, titulo: '5 de 5 inscritas', contador: 'encerrado 16:46',
        subtitulo: 'Todas as inscrições estão confirmadas na lista do site.', contagem: '5/5', pontos: pontos(true),
        alvos: ALVOS.map((a, i) => alvo(i, '✓', 'assegurado', `turma ${a[1]}`)),
        situacao: ['Processo parado', 'sem próxima ronda'],
        registo: registo([['--:--:--', 'sem corrida em curso']])
    },
    {
        ...base, id: 'verificacao', modo: 'gravacao', agora: '14:32:00', hora: '14:32', janela: false, selecionado: 0,
        prontidao: semFalhar('Rede e relógio'),
        selo: { tom: 'vermelho', texto: 'NÃO PRONTO' }, titulo: 'Uma verificação falhou: Rede e relógio', contador: 'T-2:14:00',
        subtitulo: 'O relógio difere do servidor em 3.2 s. Corrige antes da hora H; o bot volta a verificar em 5 min.', contagem: '0/5', pontos: pontos(false),
        alvos: ALVOS.map((a, i) => alvo(i, '○', 'em mira', 'à espera da abertura')),
        situacao: ['A aguardar a abertura', 'próxima verificação em 5 min'],
        registo: registo([['14:02:40', 'Lock do agendador adquirido. PID 41268.'], ['14:30:00', 'O relógio do computador saltou: nova medição do relógio do servidor.'], ['14:30:01', 'Relógio alinhado pelo cabeçalho Date do servidor (offset 3200 ms ± 41 ms).']])
    },
    {
        ...base, id: 'sessao', modo: 'gravacao', agora: '15:20:10', hora: '15:20', janela: false, selecionado: 0,
        prontidao: semFalhar('Sessão'),
        selo: { tom: 'vermelho', texto: 'SEM SESSÃO' }, titulo: 'Sessão expirada', contador: 'T-1:25:50',
        subtitulo: 'Entra de novo no InforEstudante com `npm run login-manual` antes da hora H.', contagem: '0/5', pontos: pontos(false),
        alvos: ALVOS.map((a, i) => alvo(i, '○', 'em mira', 'à espera da abertura')),
        situacao: ['A aguardar a abertura', 'sem sessão válida'],
        registo: registo([['14:02:41', 'Aquecimento 5 minutos antes.'], ['15:19:41', 'FALHA: login, UCs e turmas (código 1)']])
    },
    {
        ...base, id: 'parado', modo: 'gravacao', agora: '15:05:00', hora: '15:05', janela: false, selecionado: 0,
        prontidao: semFalhar('Monitor e avisos'),
        selo: { tom: 'vermelho', texto: 'PARADO' }, titulo: 'Agendador parado', contador: 'T-1:41:00',
        subtitulo: 'Sem sinal de vida há 6 min: ninguém vai inscrever à hora H. Volta a arrancar o agendador.', contagem: '0/5', pontos: pontos(false),
        alvos: ALVOS.map((a, i) => alvo(i, '○', 'em mira', 'à espera da abertura')),
        situacao: ['Processo parado', 'sem próxima ronda'],
        registo: registo([['14:02:40', 'Lock do agendador adquirido. PID 41268.'], ['14:59:00', 'Faltam 107.0 minutos. A verificar de novo em 30s...']])
    },
    {
        horaH: '--:--', id: 'sem-dados', modo: 'simulacao', agora: '14:32:00', hora: '14:32', janela: false, selecionado: null,
        prontidao: [], selo: { tom: 'dados', texto: 'SEM DADOS' }, titulo: 'Ainda não há dados', contador: 'sem hora H',
        subtitulo: 'O agendador ainda não escreveu o estado; nada a mostrar.', contagem: '', pontos: ['T-60', 'T-10', 'T-2 '].map(nome => ({ nome, hora: '--:--', feito: false })),
        alvos: [], situacao: ['Sem dados', 'a aguardar o primeiro estado'],
        registo: registo([['14:32:00', 'Sem estado do agendador: ainda não correu.']])
    }
];
