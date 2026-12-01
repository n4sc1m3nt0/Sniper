// Dados fixos dos quatro estados do modelo tático (docs/modelo, R146, D162): contam a mesma história de ponta a ponta
// (hora H 16:46). Nada daqui é estado real; as frases do registo são de exemplo e as reais vêm do núcleo (D136).
const ALVOS = [['Álgebra Linear', 'TP2'], ['Programação II', 'T1'], ['Bases de Dados', 'PL3'], ['Redes de Computadores', 'TP1'], ['Sistemas Operativos', 'T2']];
const PRONTIDAO = ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos'];
const alvo = (i, simbolo, estado, detalhe) => ({ nome: ALVOS[i][0], simbolo, estado, detalhe });
const feitos = ate => [0, 1, 2].slice(0, ate).map(i => alvo(i, '✓', 'assegurado', `turma ${ALVOS[i][1]}`));
const registo = linhas => linhas.map(([hora, texto]) => ({ hora, texto }));
const pontos = fez => [['T-60', '15:46'], ['T-10', '16:36'], ['T-2 ', '16:44']].map(([nome, hora]) => ({ nome, hora, feito: fez }));
const base = { horaH: '16:46', prontidao: PRONTIDAO.map(nome => ({ nome, ok: true })) };

export const ESTADOS_TATICOS = [
    {
        ...base, id: 'espera', modo: 'simulacao', agora: '14:32:00', hora: '14:32', janela: false, selecionado: 0,
        selo: { tom: 'sucesso', texto: 'EM POSIÇÃO' }, titulo: 'Pronto para a hora H', contador: 'T-2:14:00',
        subtitulo: 'Simulação: nada será gravado no site.', contagem: '0/5', pontos: pontos(false),
        alvos: ALVOS.map((a, i) => alvo(i, '○', 'em mira', 'à espera da abertura')),
        situacao: ['A aguardar a abertura', 'próximo ponto: T-60 às 15:46'],
        registo: registo([['14:02:40', 'Agendador iniciado (simulação).'], ['14:02:41', 'Sessão válida; a aguardar a abertura.'], ['14:03:10', 'Verificações do computador: tudo certo.'], ['14:03:12', 'Horários lidos: 5 UCs, 14 grupos.'], ['14:30:00', 'Faltam 2.3 horas. A verificar de novo em 30 min...']])
    },
    {
        ...base, id: 'incerta', modo: 'gravacao', agora: '16:46:44', hora: '16:46', janela: true, selecionado: 3,
        selo: { tom: 'aviso', texto: 'ATENÇÃO' }, titulo: 'Um alvo incerto', contador: 'H+0:00:44',
        subtitulo: 'Incerto não é falhado: o bot confere a lista antes de gravar de novo.', contagem: '3/5', pontos: pontos(true),
        alvos: [...feitos(3), alvo(3, '▲', 'incerto', 'gravações sem confirmação: 1'), alvo(4, '○', 'em mira', 'na fila')],
        situacao: ['A conferir a lista: Redes de Computadores', 'próxima verificação em 30 s'],
        registo: registo([['16:46:00', 'Abertura detetada. A inscrever 5 UCs.'], ['16:46:02', 'Álgebra Linear: turma TP2 confirmada na lista.'], ['16:46:04', 'Programação II: turma T1 confirmada na lista.'], ['16:46:06', 'Bases de Dados: turma PL3 confirmada na lista.'], ['16:46:09', 'Redes de Computadores: gravação sem confirmação.'], ['16:46:10', 'Reconciliação com a lista...'], ['16:46:40', 'Redes de Computadores: ainda sem inscrição na lista; nova verificação em 30 s.']])
    },
    {
        ...base, id: 'falha', modo: 'gravacao', agora: '16:46:31', hora: '16:46', janela: true, selecionado: 3,
        selo: { tom: 'vermelho', texto: 'FALHA' }, titulo: 'Um alvo falhado', contador: 'H+0:00:31',
        subtitulo: 'Redes de Computadores: sem vagas em TP1. O bot continua com os outros alvos.', contagem: '3/5', pontos: pontos(true),
        alvos: [...feitos(3), alvo(3, '✗', 'falhado', 'sem vagas em TP1'), alvo(4, '○', 'em mira', 'na fila')],
        situacao: ['A inscrever: Sistemas Operativos', 'próxima ronda em 1.5 s'],
        registo: registo([['16:46:00', 'Abertura detetada. A inscrever 5 UCs.'], ['16:46:06', 'Bases de Dados: turma PL3 confirmada na lista.'], ['16:46:09', 'Redes de Computadores: sem vagas em TP1.'], ['16:46:30', 'Sistemas Operativos: a inscrever...']])
    },
    {
        ...base, id: 'terminou', modo: 'simulacao', agora: '16:49:05', hora: '16:49', janela: false, selecionado: 0,
        selo: { tom: 'dados', texto: 'SIMULADO' }, titulo: '5 de 5 simuladas · nada gravado', contador: 'encerrado 16:46',
        subtitulo: 'Nenhuma inscrição foi feita no site.', contagem: '5/5', pontos: pontos(true),
        alvos: ALVOS.map((a, i) => alvo(i, '◇', 'simulado', `turma ${a[1]} · nada gravado`)),
        situacao: ['Processo parado', 'sem próxima ronda'],
        registo: registo([['16:46:20', 'Redes de Computadores: simulada, nada gravado.'], ['16:46:22', 'Sistemas Operativos: simulada, nada gravado.'], ['16:46:23', 'inscrever.js terminou normalmente.'], ['16:46:23', 'Lock do agendador libertado.']])
    }
];
