# Changelog archive — rounds 150-151

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 151 — o núcleo escreve o ficheiro de estado do agendador (v2.0.151)

- **Pedido do dono:** `ok` à proposta da R151, com três decisões aceites: **(1)** dividir a ligação em duas rondas (esta é a do núcleo, a R152 é o ecrã a ler); **(2)** mexer já no `agendar.js`, só com escrita de segurança (nunca lança, o fluxo, os tempos e o `DRY_RUN` não mudam); **(3)** ficheiro `agendador.estado.json`, 0600, no `.gitignore` e no `chicla.policy.json`.
- **Feito (D134):** `src/estadoAgendador.js` (`criarEstadoAgendador`, `caminhoEstadoAgendador`): lista branca de campos (`fase`, `modo`, `horaH`, `pontoAtual`, `pontos`, `prontidao`, `desvioRelogioMs`, `proximaRondaEm`, `motivo`), valores validados e cortados a 200 caracteres, escrita atómica (temporário + rename, 0600), devolve `false` em vez de lançar. `src/agendar.js` chama-o em oito pontos: arranque (modo e hora H), relógio alinhado (desvio e «Rede e relógio»), host («Computador»), cada ponto de controlo (T-60, T-10, T-2, «Monitor e avisos»), início do `inscrever.js` e o fim no `finally` (`terminado` ou `parado`). Com perfil é `configs/<perfil>.agendador.estado.json`; `AGENDADOR_ESTADO_PATH` manda.
- **Não feito:** a CLI ainda não o lê (R152); `Sessão`, `Horários` e `Página` (D135) ainda não são escritas, porque o núcleo só sabe o resultado conjunto das três verificações de `executarVerificacoes`; `proximaRondaEm` e `motivo` existem no módulo mas o `agendar.js` ainda não os preenche; **não corri o `agendar.js` de ponta a ponta** (espera até T-60), só os testes ao nível do código-fonte e do módulo; o `limpar` não conhece o ficheiro novo.
- **Testes:** núcleo 507, CLI 408 (inalterada), `typecheck` limpo. `test/estado-agendador.test.js` (9) escritos antes e vistos falhar (módulo em falta). Cinco garantias estragadas de propósito (sem lista branca, permissões 0644, sem tratamento de erro, sem o estado final no `finally`, itens com campos a mais), cada uma pôs o seu teste vermelho. O próprio teste apanhou uma primeira versão minha com `process.env` dentro da chamada de atualização.

## Round 150 — os seis estados em falta do ecrã tático (v2.0.150)

- **Pedido do dono:** `instala npm chicla e avança`. Sem decisões abertas, `avança` foi a tarefa da R150 (D161).
- **Feito (D161):** `cli/src/dados-tatico.js` ganha os seis estados (`espera-real`, `terminou-real`, `verificacao`, `sessao`, `parado`, `sem-dados`), por esta ordem a seguir aos quatro do modelo; o `--tatico` percorre-os com ← →, desenhados pelo Ink, no ecrã completo e no compacto. `cli/src/ecra-tatico.js`: sem alvos a secção diz «sem alvos» e sem verificações a prontidão diz «sem dados» (nunca «✓ 0/0»). Uma verificação a falhar nunca tem selo verde (testado).
- **Não feito:** a ligação ao núcleo (os dados continuam fixos e as frases são de exemplo); **nada visto num Terminal.app real: o dono tem de ver os dez estados com ← →, a 100×30 e a 80×24**; as frases dos estados novos (por exemplo «o relógio difere do servidor em 3.2 s») são de exemplo, as reais vêm do núcleo (D136).
- **Testes:** 10 testes novos em `cli/test/ecra-tatico.test.js` escritos antes e vistos falhar (8 vermelhos); os testes genéricos passaram a aceitar zero alvos e um contador `T-` em qualquer estado fora da janela. Quatro garantias estragadas de propósito (prontidão vazia a dar «✓ 0/0», «sem alvos» vazio, sessão expirada com tudo certo, alvo simulado em gravação real), cada uma pôs o seu teste vermelho. Núcleo 498, CLI 408; `typecheck` limpo.
- **Notado fora da tarefa:** o `cli/` tem o seu próprio `package.json`: depois de `npm install` na raiz é preciso outro em `cli/` (sem ele 32 ficheiros de teste da CLI falham com «Cannot find package 'react'»); o `npm test` da raiz demora cerca de 100 s.

