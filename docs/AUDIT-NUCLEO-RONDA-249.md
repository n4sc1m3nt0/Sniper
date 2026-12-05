# Auditoria C5.1, ronda 249 (só leitura, sem código): o núcleo

Data: 2026-12-05. Âmbito (D257, aceite com `avança`): os caminhos que gravam (regras 1 e 4), a máquina de estados, a reconciliação, os segredos e dados pessoais nos registos e nas evidências, a guarda do host e a regra 5 (uma sessão, uma aba). Árvore: o zip da ronda 248. **Nenhum ficheiro de código nem de teste foi alterado**; só este relatório e os docs.

## Como foi feito, e o que não foi

- **Lido por inteiro:** `src/modo.js`, `src/maquinaEstados.js`, `src/estado.js`, `src/lock.js`, `src/hostGuard.js`, `src/evidencia.js`, e os módulos novos da I6 (`src/retratosGuardados.js`, `src/vigiaLeituras.js`).
- **Lido em parte:** `src/inscrever.js` (973 linhas): a reconciliação de uma UC «incerta» (linhas 219 a 262), o `clicarConfirmar` (296 a 356), o arranque (`main`, 857 em diante) e as chamadas de push. Mais `grep` sobre `src/` e `cli/src/` à procura de quem abre o browser, quem toma o bloqueio e quem escreve ficheiros.
- **Não lido:** o resto do `inscrever.js` (o ciclo entre UCs, o teto de tentativas e o contador `gravacoesSemConfirmacao`), `ciclos.js` (como o agendador arranca o `inscrever`), `resiliencia.js`, `relogio.js`, `heartbeat.js`, `email.js`, `anonimizar.js`, `telemetria.js`, `rotacaoLog.js` e o `mock/`.
- **Não corrido:** nada. Esta ronda não correu testes, nem o `npm audit`, nem o mock, nem o site real. Nada foi visto num Windows, num Linux ou no histórico do git.

## O que está bem

- **Simula por omissão (regra 1):** `modoDeGravacao` só grava com `DRY_RUN=false` escrito; qualquer outro valor, ou a falta dele, simula. O `inscrever.js` lê o modo depois do `dotenv` (linha 1), e o agendador usa a mesma regra sobre o mesmo ambiente.
- **«gravada» antes do clique (regra 4):** `clicarConfirmar` chama `antesDoClique` (que escreve a fase em disco) antes de clicar. Se o processo morrer, `aposReinicio` passa «gravada» a «incerta».
- **«Incerta» não regrava às cegas:** a máquina de estados exige `reconciliada: true` para sair de «incerta» (e de «pendente» para «confirmada»); `reconciliarIncerta` lê a lista, e uma lista parcial ou ilegível pára (`desistir`).
- **Registos antigos lidos com prudência:** `faseDe` trata `desistir` como «incerta» e registo desconhecido como «pendente».
- **Segredos:** o estado e as evidências escrevem-se com 0600 (excepto o N5); `urlSemQuery` tira os `args` dos URLs; o `limpar` não apaga as evidências sem `--incluir-evidencias`.
- **Lock do agendador:** criação exclusiva (`wx`), `fsync`, recuperação com segundo ficheiro e *token*; só o dono liberta.

## Achados

Gravidade: **alta** pode gravar duas vezes ou perder a regra 4; **média** deve ficar resolvida antes de confiar no dia D; **baixa** é arrumação.

### N1, alta: o `inscrever` (que grava) não tem guarda de «uma só sessão»

- **Evidência:** `src/inscrever.js` (`main`, linha 857, e o arranque na 964) não chama `recusarSeAgendadorAtivo` nem toma bloqueio nenhum; o `grep` por `adquirirLock` só acha o `agendar.js:126`. O bloqueio é do agendador.
- **Cenário:** com o agendador ativo, correr `npm run inscrever-agora` abre uma segunda sessão na mesma conta (o site não a admite, regra 5) e os dois processos podem ver a UC «pendente» e clicar em «Gravar». Dois `inscrever-agora` ao mesmo tempo fazem o mesmo. O `estado.json` não tem bloqueio: cada processo lê-o no arranque e escreve por cima.
- **Porque ninguém reparou:** o `inscrever` é filho do agendador, que já tem o bloqueio; por isso a guarda não pode ser a mesma `recusarSeAgendadorAtivo` (o filho recusar-se-ia a si próprio). Como o agendador lança o filho (`ciclos.js`) **não foi lido**: a correção tem de deixar o filho do agendador passar.
- **Sugestão:** um bloqueio de sessão por conta (ficheiro `sessao.lock`, mesmo mecanismo do `lock.js`), tomado por qualquer processo que abra o site com a conta; o agendador toma-o e passa ao filho um *token* pelo ambiente. Cobre o N2 também.

### N2, média: a regra 5 só protege contra o agendador, não entre ferramentas

- **Evidência:** as ferramentas que chamam `recusarSeAgendadorAtivo` são `assistente`, `capturar`, `configurar`, `ler-plataforma`, `listar`, `vigia` e `vigia-plataforma`. **Não chamam** `exportarPagina.js` e `otimizar.js` (as duas fazem `loginAutomatico` com a conta do `.env`) nem `inscrever.js` (N1). Para `verificar`, `deriva`, `preflight` e `testarFluxoSemelhante` **não confirmei** se abrem o site real ou só o mock (todas aceitam `MOCK_BASE_URL`).
- **E entre si:** duas das ferramentas que se protegem do agendador não se protegem uma da outra (por exemplo `vigia` e `vigia-plataforma`): duas sessões na mesma conta, e o site invalida uma.
- **Sugestão:** o mesmo bloqueio de sessão do N1, tomado por todas as que abrem o site real.

### N3, média: o estado «gravada» não é forçado para o disco

- **Evidência:** `src/estado.js:47-48` escreve um temporário e renomeia, sem `fsync` do ficheiro nem da pasta; o `lock.js` faz `fsync` no seu ficheiro, o estado não.
- **Cenário:** o `rename` é atómico contra a morte do processo, não contra uma falha de energia ou do sistema (a guarda do host exige corrente, mas uma bateria pode acabar, ou o Mac pode reiniciar). Depois dela, o `estado.json` pode vir vazio (e o `carregarEstado` lança: pára, falha fechada) ou **sem** a fase «gravada» que se escreveu antes do clique, e aí a UC lê-se como «pendente» e **regrava às cegas** (regra 4). É a janela mais perigosa e a única em que a regra 4 depende de um byte que pode não ter chegado ao disco.
- **Não visto:** se o macOS (APFS) o deixa acontecer na prática; não se testou. A correção é barata, por isso não vale a pena discutir a probabilidade.
- **Sugestão:** `fsync` do ficheiro temporário antes do `rename` e da pasta depois, só para a escrita de «gravada» (ou para todas, são poucas).

### N4, baixa: um PID reutilizado deixa o bloqueio preso

- **Evidência:** `lock.js:10-17`, `processoAtivo` só testa se o PID existe (`process.kill(pid, 0)`).
- **Cenário:** o agendador morre sem libertar e, antes do dia D, o sistema dá o mesmo PID a outro processo: o `adquirirLock` diz «já existe um agendador» e recusa. Falha fechado (nunca grava duas vezes), mas pode custar a hora H, e a mensagem diz o ficheiro a apagar.
- **Sugestão:** o `lock.js` já guarda `iniciadoEm`; comparar com a hora de arranque do processo com esse PID (`ps -o lstart=`), e tratar como preso se não coincidir. Pequeno e com teste fácil (executor injetado).

### N5, baixa: a captura de ecrã da evidência fica sem 0600

- **Evidência:** `src/evidencia.js:46`, `page.screenshot(...)` não leva modo, e a pasta (`:24`, `mkdirSync`) também não; o HTML ao lado leva 0600 (`:47`).
- **Cenário:** o PNG é de página inteira e mostra o que o site mostra (nome, número de aluno). Fica com o modo do `umask` (normalmente legível por outros utilizadores da máquina). `debug/` está fora das entregas (policy e `.gitignore`), por isso o risco é só local.
- **Sugestão:** `mkdirSync(..., { mode: 0o700 })` e um `chmod 0o600` depois do `screenshot`.

### N6, média (meu, da R247/R248): os retratos não seguem o perfil nem a pasta do projeto

- **Evidência:** `src/retratosGuardados.js:14`, `PASTA_DOS_RETRATOS = 'retratos'`, relativa ao diretório de onde se corre; `src/vigiaLeituras.js:42` usa-a por omissão. O `config.js` põe o estado e o `config.json` por perfil (`caminhoDoPerfil`, `configs/<perfil>.estado.json`); os retratos não.
- **Cenário:** com dois perfis (D78), os dois partilham `retratos/ultimo.json`: o vigia compara a leitura de uma conta com a de outra (alertas falsos, ou nenhum) e a base de um perfil substitui a do outro. E corrido a partir de outra pasta, escreve um `retratos/` lá, fora do que a `chicla.policy.json` cobre.
- **Sugestão:** a pasta passa a `<raiz do projeto>/retratos/<perfil ou «padrao»>/`, a mesma raiz que o estado usa; um teste com dois perfis; e a `retratos/` da policy cobre as subpastas (a confirmar com o teste que já existe).

### N7, baixa (decisão do dono): os pushes já existentes levam o nome da UC

- **Evidência:** `inscrever.js:784` (`Inscrição concluída: <UC>`), `:845` e `:853` (`Resultado das inscrições`, com as UCs e as turmas) e `:899`; saem pelo ntfy e pelo Resend, ou seja, por terceiros.
- **Inconsistência:** a D256 (R248) tirou o nome da UC do push novo do vigia, mas estes mantêm-no. O tópico do ntfy é o único segredo do canal.
- **Decisão (D259):** manter (é o que o dono quer ver quando a inscrição fecha) ou pôr o mesmo regime (código da UC e turma). Não mexo sem resposta.

### N8, informação: a guarda do host só existe para macOS

- **Evidência:** `hostGuard.js`, `ADAPTADORES = { darwin: adaptadorMacos }`: Windows e Linux recusam o agendador (falha fechado, sem correr comando nenhum). É a S2 já conhecida (G-7 e G-9 abertos). **Não visto:** nenhum dos dois sistemas.

## Ordem de correção sugerida (D258)

1. **N1 + N2** numa ronda só: o bloqueio de sessão por conta (alta; mexe em `lock.js`, `inscrever.js`, `agendar.js` e nas ferramentas; pode pedir duas rondas pela regra dos três ficheiros).
2. **N3** (`fsync` do estado), uma ronda pequena.
3. **N6** (retratos por perfil e pela raiz).
4. **N5** e **N4**, juntas ou separadas.
5. **N7** quando o dono responder.

## O que se repete a cada correção

Teste primeiro e visto a falhar; um mutante por garantia; nenhuma gravação real; e, nas correções do N1, N2 e N3, uma verificação feita por outra coisa que o código que as produz (regra 2 de «How to work»).
