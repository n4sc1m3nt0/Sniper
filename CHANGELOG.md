<!-- CHANGELOG_FINGERPRINT: seq=24 file=INFORESTUDANTE_BOT_PROJECT_STATUS-24.md app_sha256_12=8991f88d13cf changelog_sha256_12=44b70663a7d1 (bump-round.mjs: app hash unchanged, changelog hash recomputed; C3.1 fechado; changelog ordenado por ronda) -->
# Changelog

## Round 24 — C3.1: planeador de horário com preferências (v2.0.24)

- O otimizador aceita dias livres, janelas preferidas e pesos para essas preferências e para a ordem das turmas.
- Minimiza conflitos primeiro; aplica a pontuação de preferências apenas entre combinações com o mesmo número de conflitos.
- Cada escolha explica a ordem da opção e as penalizações ou encaixes horários. `config.example.json` mostra `preferenciasHorario`; o otimizador não altera `config.json`.
- Testes cobrem escolha por janela e prioridade absoluta de conflitos; os tipos e os testes relevantes passaram. Não acessei o site nem submeti formulários.

## Round 23 — C2.5: JSDoc e verificação inicial de tipos (v2.0.23)

- Adicionados TypeScript e `@types/node` como dependências de desenvolvimento, com autorização explícita do dono; o projeto continua em JavaScript e usa JSDoc.
- `npm run typecheck` verifica o parser de horários, otimizador e máquina de estados; `npm run check` passa a incluir esta etapa.
- A verificação do restante de `src/` encontrou erros de tipagem em vários módulos e fica pendente para fatias seguintes. Não os suprimi.
- Suite completa: 153 testes passaram com Chromium local. O check de tipos selecionado passou; não acessei o site real nem submeti formulários.

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-1-12.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now.

## Round 22 — C2.4: fuzz determinístico dos parsers (v2.0.22)

- Novo `test/propriedades-parsers.test.js`: 500 casos para tokens/escapes, 300 eventos JSON malformados e 40 consultas de turma em DOM aninhado, com seed fixa e reprodutível.
- O fuzz revelou dois casos: `interpretarEvento` lançava com campos que não eram texto; `turmasNaLista` usava uma regex de lookbehind dentro de `locator({hasText})`, que não encontrava linhas no Playwright. Ambos os parsers agora normalizam entradas e aplicam a regex no texto lido.
- Os 3 testes de fuzz e contratos de fixtures passaram; a mutação temporária da regex fez o teste falhar. Não acessei o site nem submeti formulários.
- Correção de empacotamento: Chicla exclui agora toda a pasta `outputs/` das entregas, e o Git ignora essa pasta para não voltar a incluir ZIPs locais.

## Round 21 — C2.3: comparação estrutural com fixtures (v2.0.21)

- `npm run deriva` compara o estado e a estrutura das tabelas de turmas com a fixture anonimizada correspondente: cabeçalhos, linhas, células, controlos de inscrição e avisos de vaga.
- A análise da fixture é local e bloqueia pedidos externos; a página atual só é consultada em leitura, sem submeter formulários nem guardar HTML. Divergências são resumidas sem imprimir a página.
- Testes locais em Chromium confirmam tolerância a espaçamento e deteção de coluna acrescentada. Não executei `npm run deriva` contra a conta real.

## Round 20 — C2.2: verificação completa num comando (v2.0.20)

- `npm run check` executa a suite completa (145 testes), os testes end-to-end do mock (33), a consistência da ronda e o manifesto Chicla; depois verifica a sintaxe de todos os ficheiros `.js` e `.mjs` do projeto.
- O runner interrompe na primeira etapa que falhar e indica qual foi. Os testes do próprio runner confirmam a ordem, a interrupção e a exclusão de artefactos da verificação de sintaxe.
- `npm run check` passou; não executei inscrições nem acessei o site real.

## Round 19 — C2.1: replay de fixtures e cenários do mock (v2.0.19)

- Novo `mock/replay.js` serve fixtures HTML/JSON anonimizadas por identificador curto; o modo `MOCK_MODO=replay` só expõe `/replay/<id>` e recusa POSTs, incluindo gravações.
- O mock gerado ganhou cenários para resposta ambígua, atraso de gravação, HTML com espaços, coluna extra, feed vazio, `className` alternativo, pedido duplicado e salto de relógio. `sessao-ao-gravar` já cobria a expiração durante a gravação.
- Novo `test/mock-replay.test.js`: resolução restrita, igualdade com fixtures e integração local que confirma isolamento e bloqueio de gravações. 3 testes passam; não acessei o site real nem executei o bot contra uma conta.

## Round 18 — C1.8: medir latência e limitar o ritmo de pedidos (v2.0.18)

- Novo `src/latencia.js`: regista uma métrica por UC entre a deteção de inscrições abertas e o primeiro POST para `inscrever.do`/`gravar.do`; grava JSON em `debug/latencias/` (fora de entregas).
- Novo `src/limitePedidos.js`: limita todos os pedidos do browser a 2/s por omissão, com valor máximo configurável de 10/s em `INFORESTUDANTE_MAX_PEDIDOS_POR_SEGUNDO`; a rota é instalada antes da primeira navegação.
- `src/inscrever.js`: associa a UC ativa ao pedido, marca a abertura classificada e guarda as métricas no fim. Teste de contrato usa o formulário da fixture real 04.
- `test/latencia.test.js` e `test/sequencial.test.js`: 6 testes novos. A mutação que removeu o intervalo fez o teste de ritmo falhar. `npm test`: 140 testes passam em Node 26 (macOS). Não executei inscrições nem acessei o site real.

## Round 17 — C1.7: heartbeat e alarme de silêncio (v2.0.17)

- Novo `src/heartbeat.js`: envia ping inicial em T-60 e heartbeat a cada 60 segundos para Healthchecks.io; no fim sinaliza sucesso e pausa o check, ou sinaliza falha se a execução terminar sem sucesso. URLs, API key e endpoint nunca são escritos no log.
- `src/agendar.js` e `src/pontosControlo.js`: heartbeat ativo durante verificações e inscrição; os subprocessos de preflight/verificar/deriva passam a assíncronos para manter o timer a correr.
- `.env.example`, `docs/HEARTBEAT.md` e README: campos do `.env` e configuração externa com ntfy. O serviço alerta se o heartbeat deixa de chegar; o setup da conta/canal fica para o dono (G-6).
- `test/heartbeat.test.js` e `test/checkpoints.test.js`: 7 testes novos sobre arranque, periodicidade, falha, pausa e bloqueio. Não enviei pings reais nem configurei conta Healthchecks; não executei `agendar` nem acessei o site.

## Round 16 — C1.6: proteger o host macOS durante a execução (v2.0.16)

- Novo `src/hostGuard.js`: valida macOS, corrente, servidor acessível, pelo menos 250 MB livres e `caffeinate` em qualquer ponto da cadeia de processos; falha fechado se não conseguir medir.
- `src/agendar.js`: confirma o host na inicialização e nos três pontos de controlo; falha fechado se não sincronizar com o relógio HTTP. Enquanto espera, compara relógio de parede com relógio monotónico e interrompe se divergir mais de 5 segundos.
- Novo `docs/pt.inforestudante.bot.agendar.plist`: LaunchAgent com `caffeinate`, `KeepAlive` apenas para saídas com erro e espera de 10 segundos. A documentação explica as verificações e a instalação; não instalei o serviço.
- `test/host.test.js` e `test/agendar.test.js`: 7 testes novos. A mutação que ignorava a condição `caffeinate` fez o teste correspondente falhar. `npm test`: 127 testes passam em Node 26 (macOS); `plutil -lint` passou. Não executei `agendar` nem acessei o site real.

## Round 15 — C1.5: go/no-go automático antes da inscrição (v2.0.15)

- Novo `src/pontosControlo.js`: coordena verificações em série a T-60, T-10 e T-2; corre `preflight --login`, `verificar` e `deriva`, envia push verde/vermelho por ponto e falha fechado se uma verificação ou notificação falhar.
- Novo `src/deriva.js` e `npm run deriva`: compara a classificação visível da UC com a fixture real anonimizada correspondente. A comparação é limitada à classificação de estado e não inspeciona todo o HTML.
- `src/agendar.js`: só inicia `inscrever.js` depois dos três pontos verdes; se T-2 falhar ou acabar depois da hora-alvo, não inicia a inscrição.
- `test/checkpoints.test.js` e `test/deriva.test.js`: 5 testes novos. A mutação que ignorava falhas fez 2 testes falhar. `npm test`: 120 testes passam em Node 26 (macOS). Não corri verificações contra o site real nem gravei.

## Round 14 — C1.4: classificação e resposta a recusas do servidor (v2.0.14)

- `src/inscrever.js`: uma recusa explícita por falta de vaga volta a UC para `pendente` e tenta a próxima opção na mesma ronda. Um redirecionamento para login é classificado como sessão expirada; conflito explícito interrompe a UC. Respostas ambíguas ou 5xx continuam `incerta` e seguem a reconciliação da C1.1.
- `src/maquinaEstados.js`: permite `gravada → pendente` só com sinal explícito de recusa do servidor ou quando a gravação foi parcial; o sinal de autorização não fica guardado.
- `mock/servidor.js`: cenário `sessao-ao-gravar`. `test/perfis.test.js` cobre falta de vaga, sessão expirada e a recusa segura de tentar combinações às cegas em formulários com vários perfis; `test/estados.test.js` cobre a nova transição.
- Os testes novos falharam antes do código; uma mutação que removeu o tratamento de vaga esgotada fez o teste de fallback falhar. `npm test`: 115 testes passam em Node 26 (macOS). Só mock e páginas falsas; não acessei o site real nem gravei. Gate G-4 continua aberto.

## Round 13 — C1.3: evidência antes e depois de cada gravação (v2.0.13)

- Novo `src/evidencia.js`: guarda HTML e screenshot antes/depois de cada envio real de «Gravar», além de um JSON com a fase HTTP, caminho da resposta POST, URL final sem query string e mensagens visíveis. Os ficheiros ficam em `debug/evidencias-gravacao/`, já excluído das entregas.
- `src/inscrever.js`: as rotas de `opcoes` e `perfis` capturam a evidência, com o registo «gravada» persistido antes do primeiro screenshot. A captura só corre fora de DRY_RUN; se a captura anterior falhar, não envia o formulário.
- `test/evidencia.test.js` testa os ficheiros e a ordem antes/clique/depois com página falsa; `test/perfis.test.js` protege as duas integrações. Os testes de evidência falharam antes do código e a remoção temporária da captura posterior fez o teste ficar vermelho.
- `npm test`: 111 testes passam em Node 26 (macOS). Usei somente páginas falsas e o mock; não acessei o site real e nada foi gravado. Gate G-4 continua aberto.

