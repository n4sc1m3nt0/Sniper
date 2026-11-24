# Plano de Implementação — Melhorias no `inforestudante-bot`

> Atualizado em 23/11/2026. Todos os pontos de implementação estão concluídos e validados. A checklist operacional continua a aplicar-se antes de cada período de inscrições.

Executa este plano de forma incremental, fase a fase, validando cada etapa antes de avançar para a seguinte.

## Fase 1: Testes Automatizados e Expansão do Mock (Provar antes de corrigir)
- [x] **Expandir `mock/servidor.js` com cenários de falha:**
  - Sessão expirada a meio da inscrição.
  - Respostas HTTP `503` / página de manutenção.
  - Aviso de múltiplos separadores abertos.
  - Vaga que esgota entre o ato de marcar a turma e clicar em "Gravar".
  - Mensagem de erro do servidor após submeter "Gravar".
  - UC que já se encontra previamente inscrita.
  - Conflito de horário entre turmas selecionadas.
  - Crash/reinício a meio do processo.
- [x] **Criar suite de testes com `node --test`:**
  - Escrever testes automatizados para reproduzir os bugs atuais (re-login falhado, falsos positivos na confirmação, falta de persistência, conflitos em opções de reserva, erros mal classificados).

## Fase 2: Blindagem do Núcleo (`src/inscrever.js`, `src/nucleo.js`, `src/horarios.js`)
- [x] **Criar classificador de estado da página:** Distinguir claramente entre página de inscrições aberta, inscrições ainda fechadas, sessão expirada, erro `503`/manutenção e aviso de múltiplos separadores (substituindo a assunção genérica de "ainda não abriu").
- [x] **Corrigir ordem do re-login (`src/inscrever.js`):** Verificar se a sessão caiu *antes* de chamar `garantirNaListaDeInscricoes` para evitar falhas em cascata por timeout.
- [x] **Reforçar validação de inscrição e leitura de erros:**
  - Confirmar a inscrição exclusivamente através do feed de horários (`classeHorario2`), eliminando a confirmação fraca por texto solto na página.
  - Capturar e registar mensagens de erro explícitas devolvidas pelo servidor após clicar em "Gravar".
- [x] **Implementar persistência e idempotência (`estado.json`):** Guardar o progresso por UC em disco para que, em caso de reinício, o bot saiba o que já foi gravado e não tente reinscrever ou alterar turmas concluídas.
- [x] **Adicionar guarda de conflitos de horário em tempo real:** Validar a compatibilidade horária das 2.ªs e 3.ªs opções de reserva contra as UCs já gravadas no momento da execução, com comportamento configurável no `config.json` (`ignorar`, `avisar` ou `saltar`).
- [x] **Melhorar resiliência de rede e timeouts:**
  - Definir timeouts individuais por UC e implementar backoff com jitter nas tentativas.
  - Adicionar timeout ao `fetch` do `ntfy` e enviar notificações push individuais por cada UC concluída (sem bloquear o fecho do browser).
- [x] **Implementar validação de configuração e shutdown limpo:**
  - Validar o `config.json` no arranque (detetando campos por preencher como `"PREENCHER"`).
  - Adicionar tratamento de sinais (`SIGINT` / `SIGTERM` / Ctrl+C) para encerrar o browser e guardar o estado de forma segura.

## Fase 3: Otimização do Agendador (`src/agendar.js`)
- [x] **Validar datas e config no arranque:** Corrigir a ordem da validação de data para evitar `RangeError` no `toISOString()` e validar o `config.json` assim que o agendador inicia (e não apenas à hora marcada).
- [x] **Prevenir execuções duplicadas:** Implementar um `lockfile` para impedir que duas instâncias do bot corram em simultâneo.
- [x] **Substituir `execFile` por `spawn`:** Garantir streaming de logs em tempo real para o terminal e para o `agendador.log`.
- [x] **Implementar pré-aquecimento (warm-up):** Arrancar o browser, efetuar login e navegar até à lista de inscrições alguns minutos antes da hora oficial, mantendo a sessão ativa com keep-alive.
- [x] **Sincronizar disparo com o servidor:** Ajustar o relógio de disparo usando o header HTTP `Date` das respostas do servidor do Inforestudante.

## Fase 4: Novas Ferramentas CLI (`package.json` / `src/`)
- [x] **Criar comando `preflight`:** Verifica configuração, credenciais, relógio do servidor e espaço em disco. `--login` valida login, UCs e turmas; `--ntfy` envia uma notificação de teste.
- [x] **Criar comando `otimizar`:** Analisa horários reais e sugere combinações sem sobreposições, sem alterar a configuração automaticamente.
- [x] **Criar comando `estado`:** Mostra o progresso registado em `estado.json`.
- [x] **Criar comando `relatorio`:** Resume cronologia, latências por pedido e motivos de sucesso/falha.
- [x] **Criar comando `diagnostico`:** Empacota HTML, JSON, screenshots opcionais e logs; mascara texto. PNG é omitido por omissão porque dados dentro da imagem não podem ser anonimizados automaticamente com segurança; a inclusão requer `--incluir-screenshots` e revisão manual.
- [x] **Criar comando `limpar`:** Lista ficheiros antigos em modo pré-visualização e só os remove com `--confirmar`.
- [x] **Documentar automação no macOS:** Instruções para `pmset` e `launchd` em `docs/AUTOMACAO-MACOS.md`.
- [x] *(Opcional)* **Criar modo vigia pós-abertura:** Monitorização sem submeter inscrições, com intervalo mínimo de 30 segundos.

## Fase 5: Ensaio Geral e Documentação
- [x] **Executar simulação em modo caos:** `npm run ensaio-caos` executa o fluxo do browser contra o mock local, injeta 503 com seed fixa e verifica recuperação das quatro UCs em `DRY_RUN`.
- [x] **Atualizar documentação:** `README.md` e `docs/NOTAS-DE-DESENVOLVIMENTO.md` (ronda 7) incluem comandos, arquitetura, limitações e checklist da véspera.
