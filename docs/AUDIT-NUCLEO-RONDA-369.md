# Auditoria ao Sniper (ronda 369, versão 2.0.369)

Data: 2026-12-09. Âmbito: o zip `sniper-round369-2026-12-09`, extraído para uma pasta isolada. Não se tocou no site real nem em contas; tudo correu contra o mock e as fixtures.

## 1. Resumo

O projeto está muito acima da média em disciplina: modo de simulação por omissão, máquina de estados com reconciliação («incerta» nunca regrava às cegas), escritas atómicas com `fsync` e modo 0600, lock com recuperação, testes extensos e verificação de coerência entre ficheiros. Não encontrei nenhum defeito que faça gravar a mais ou a menos na conta.

Os achados são de endurecimento e de processo. Os mais relevantes: o `auth.json` (cookies de sessão) fica legível por outros utilizadores, os restantes ficheiros com dados pessoais também, e o agendador (o caminho crítico do dia D) tem só 39,6 % de cobertura de linhas.

| Severidade | Quantidade |
| --- | --- |
| Alta | 0 |
| Média | 4 |
| Baixa | 8 |

## 2. O que foi feito e medido

| Verificação | Resultado |
| --- | --- |
| `npm ci` na raiz e em `cli/` (com `--ignore-scripts`), chicla 0.4.0 incluído | ok |
| `npm audit` (raiz e `cli/`) | 0 vulnerabilidades |
| Testes da raiz (`npm test`) | 1025 de 1025 passam (124 s) |
| Testes da CLI (`npm --prefix cli test`) | 1261 de 1261 passam (319 s) |
| `npm run check` (sintaxe, mock, tipos, coerência) | passa |
| `tsc --noEmit` | limpo (com `strict: false`, ver M4/B6) |
| `chicla bump-round --verify`, `check-manifest`, `doctor` | ok (684 de 684 ficheiros; `doctor` nota que o `CLAUDE.md` difere dos modelos, sem falha) |
| Cobertura de linhas, testes da raiz | 93,6 % (ramos 92,6 %; funções 93,1 %) |

Não foi feito: nenhum ensaio contra o site real; nenhum teste em macOS ou Windows; o código-fonte do chicla não foi auditado; não corri `ensaio-caos`; não revi linha a linha `ciclos`, `cicloDeInscricao`, `otimizador`, `leitorIcs`, `anonimizar` nem os ecrãs Ink da CLI.

## 3. Pontos fortes (verificados no código)

1. `modoDeGravacao`: só `DRY_RUN=false` escrito grava; vazio ou valor desconhecido simula e avisa.
2. Em `escrever-env.js` o único caminho para `DRY_RUN=false` exige `sim: true`, `.env` existente e conta preenchida.
3. Antes do clique em «Gravar» a fase «gravada» vai para o disco; se o processo morre, o arranque seguinte passa-a a «incerta» e reconcilia com a lista antes de regravar. Há teto de 3 gravações sem confirmação.
4. A seleção da turma recusa ambiguidades (várias linhas, checkboxes a mais) em vez de adivinhar.
5. Estado, lock, `.env`, evidência e retratos: escrita em temporário 0600, `fsync`, `rename`, `fsync` da pasta.
6. Regra 5 (uma sessão por conta) aplicada por lock de sessão, com token passado ao processo filho.
7. O resolvedor de fixtures do mock é por lista permitida (`^(lista|\d{2}(-feed)?)$`), sem travessia de diretórios.
8. Existe um teste que impede a rede nos testes e outro que impede dados pessoais nas fixtures. Procurei números de aluno e emails reais nas fixtures e não encontrei.
9. CI sem segredos, permissões `contents: read`, timeout de 15 min.

## 4. Achados

### Média

**M1. `auth.json` fica com modo 644 (cookies de sessão legíveis por outros utilizadores da máquina).**
`inscrever.js:535` faz `context.storageState({ path: 'auth.json' })`. Verifiquei com Playwright 1.63 e `umask 022`: o ficheiro sai com modo `100644`. Todos os outros ficheiros sensíveis do projeto usam 0600, por isso é uma incoerência e não uma decisão.
Correção: gravar com `storageState()` sem `path`, e escrever o JSON com `escreverDuravel`/`openSync(..., 0o600)` e `chmod` do ficheiro já existente.

**M2. Logs, HTML de depuração e capturas com permissões por omissão.**
`nucleo.js:85-88` (`debug/*.html`, a página inteira com nome e número de aluno), `guardarScreenshot`, `outputs/execucao-*.log` (`inscrever.js:482`), `agendador.log`, `debug/latencias/`, `diagnostico-*.zip`: tudo criado com a máscara do sistema (normalmente 644/755). O `CLAUDE.md` diz que são dados pessoais, e `evidencia.js` já faz o certo (pastas 0700, ficheiros 0600).
Correção: um ajudante único «escrever privado» usado por todos estes caminhos, mais `mkdirSync(..., { mode: 0o700 })`.

**M3. Cobertura baixa justamente no caminho do dia D.**
Cobertura de linhas dos módulos críticos: `agendar.js` 39,6 %, `warmup.js` 60,7 %, `inscrever.js` 77,3 %, `cicloDeInscricao.js` 82,8 %, `vigia.js` 80,3 % de linhas mas 18 % de ramos, `preflight.js` 33,8 %. A média global de 93,6 % esconde isto.
Correção: limiar mínimo por ficheiro no CI para estes módulos; testes de `main()` do agendador com mock (espera, NO-GO, três tentativas, libertação do lock em erro).

**M4. Os tipos dão menos garantia do que parece.**
`tsconfig.json` tem `"strict": false` (sem `noImplicitAny`), e há muitos `any` explícitos nas anotações JSDoc. Além disso `@types/node@^26` com `engines: node >=22`: os tipos aceitam APIs que o Node 22 pode não ter. «tsc limpo» é um sinal fraco.
Correção: `noImplicitAny` por pastas (começar por `src/lock.js`, `estado.js`, `modo.js`), e fixar `@types/node` à linha 22.

### Baixa

**B1. Lock tratado como «caducado» quando o ficheiro está vazio ou parcial.**
`lock.js`: `criarFicheiroExclusivo` abre com `wx` e só depois escreve; `lerDono` devolve `null` para JSON ilegível e `donoVivo(null)` é `false`. Reproduzi: com um `x.lock` vazio, `adquirirLock` toma-o sem erro. A janela de corrida é de microssegundos, mas, se acontecer, dois processos acham que têm a sessão (regra 5).
Correção: escrever num temporário e publicar com `link()` (atómico), ou tratar um ficheiro ilegível com `mtime` recente (< 2 s) como vivo.

**B2. `mascararTexto` (pacote de diagnóstico) não mascara `*_API_KEY`, o tópico ntfy nem URLs de ping do Healthchecks.**
Testei: `INFORESTUDANTE_EMAIL_API_KEY=re_abcdef`, `INFORESTUDANTE_HEARTBEAT_API_KEY=...`, `"ntfyTopic":"..."` e `https://hc-ping.com/<uuid>` passam intactos. Hoje nada disto é escrito nos registos (os registos do heartbeat não imprimem URLs), por isso é defesa em profundidade.
Correção: acrescentar `/(?:API_KEY|SECRET)\s*=.*/`, `ntfyTopic` e `hc-ping.com/<segredo>` à lista.

**B3. Tópico ntfy: segredo em URL pública, sem validação nem codificação.**
`notificacoes.js:21` faz `https://ntfy.sh/${topico}`; `config.js:187` só exige texto não vazio. Um tópico com `/`, `?` ou `#` altera o caminho. Quem adivinhar o tópico lê os resultados das inscrições (nomes de UCs e turmas). É um segredo-por-obscuridade num serviço público.
Correção: validar `^[A-Za-z0-9_-]{16,}$`, `encodeURIComponent`, e documentar a opção de ntfy próprio ou com token.

**B4. Mock a ouvir em todas as interfaces.**
`mock/servidor.js:508` chama `listen(PORTA, ...)` sem host: fica acessível na rede local, aceita qualquer credencial e lê o corpo dos POST sem limite de tamanho. `ensaioCaos.js` já usa `127.0.0.1`. Correção: `listen(PORTA, '127.0.0.1')` e limite de 1 MB no corpo.

**B5. `agendar.js`: libertação do lock e da sessão no mesmo `try`.**
Se `libertarSessao()` lançar (só em erro de disco que não seja `ENOENT`), `libertarLock()` não corre e o `agendador.lock` fica preso até o PID morrer. Correção: dois `try` independentes.

**B6. Escrita síncrona de registo no caminho quente.**
`inscrever.js:482` faz `appendFileSync` a cada linha de registo durante a ronda de inscrição. Não medi o custo; com «velocidade é objetivo do produto» (regra 5), vale medir e, se contar, usar um `WriteStream` com descarga no fim e antes de «Gravar».

**B7. CI e cadeia de fornecimento.**
Ações do GitHub fixadas por etiqueta (`@v4`) e não por SHA; sem `npm audit` nem Dependabot; sem limiar de cobertura; só Ubuntu (já assumido no comentário do ficheiro). O `chicla` é um pacote de um só mantenedor (criado em 2026-10-08, repositório do próprio dono); a versão está fixada no lockfile com hash de integridade, mas é a ferramenta que fecha as entregas e eu não li o seu código.

**B8. Documentação que o agente tem de ler a cada sessão é gigante.**
`CLAUDE.md` manda ler `SNIPER_PROJECT_STATUS-369.md` no início de cada sessão: tem 840 KB (ordem de 200 mil tokens), mais `ROADMAP.md` com 185 KB e `CHANGELOG.md` com 43 KB. Isto custa tempo e dinheiro e aumenta o risco de o agente não o ler inteiro. Já existe `chicla archive` e `docs/archive/`; usar `--keep N`.

## 5. Ordem de correção sugerida

1. M1 e M2 (um só ajudante de escrita privada; meia hora de trabalho e um teste de modo por ficheiro).
2. B5 e B1 (lock e libertação).
3. M3 (testes do `main()` do agendador e limiar por ficheiro no CI).
4. B3, B2, B4 (validação do tópico, máscara, mock em 127.0.0.1).
5. M4, B7, B8 (tipos, CI, arquivo do estado).

Tudo isto cabe no limite do projeto de «uma tarefa pequena por ronda»; sugiro M1+M2 como a ronda 370.

## 6. Decisões em aberto para o dono

Seguindo o `CLAUDE.md` (secção 1, ponto 3), estas são as decisões que este relatório levanta, com sugestão:

1. Aplicar M1 e M2 já, como ronda 370? Sugestão: sim, é o risco real mais barato de eliminar.
2. Aceitar um limiar de cobertura por ficheiro no CI para `agendar.js`, `inscrever.js`, `warmup.js`? Sugestão: sim, começando no valor atual e a subir.
3. Mudar o tópico ntfy para um valor longo e aleatório (e validar o formato)? Sugestão: sim, e rodar o atual.
4. Arquivar o ficheiro de estado com `chicla archive --keep`? Sugestão: sim, é uma mudança de regra do projeto, por isso é só tua.
