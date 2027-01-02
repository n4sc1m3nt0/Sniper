# CLAUDE.md — regras do agente neste projeto

O Sniper inscreve o dono nas turmas do InforEstudante (Universidade de Coimbra). É Node 22 ou superior com Playwright: a CLI (`cli/`, Ink/React, ESM) é a porta de entrada e o núcleo (`src/`) é CommonJS. A prioridade é a **performance**: raw HTTP na v2, Rust na v3 (D546, D547).

## 0. Onde se trabalha

- **Na cópia do dono, no Mac:** `/Users/rodrigonascimento/Documents/Sniper`, diretamente no ramo `main`. Sem PRs nem ramos de sessão.
- **Entregar** é commit e `git push origin main`, em commits pequenos, com uma mensagem que diz o que mudou. Não há rondas (D550).
- **O agendador corre desta pasta.** Antes de mudar o núcleo, vê se está a correr (`pgrep -fl agendar`). Perto da hora H não se mexe na pasta. Se mudaste o núcleo com ele ligado, diz ao dono para o voltar a arrancar.
- **Os hooks** em `.claude/settings.json` não se desligam nem se contornam. A guarda (`scripts/claude-guarda.js`) trava o modo real e as credenciais (§5, regras 1 e 2), mesmo num comando que só menciona essas palavras: escreve esse texto com as ferramentas de edição.

## 1. Início de cada sessão

O hook mostra o `git status` e o `ESTADO.md`. Alterações por gravar que não são tuas são do dono: não as mexas nem as juntes a um commit. Sem decisões em aberto, começa logo.

## 2. Decisões

Pergunta só o que é mesmo do dono, numerado e com a tua sugestão. `ok` aceita tudo; `ok, 2 não` ou `ok, 2: <texto>` muda só essa. Uma decisão que dure regista-se no `ROADMAP.md` (Dnnn). Publicar uma release, juntar uma dependência, apagar o que o projeto lista ou mudar uma regra pergunta-se sempre.

## 3. Como trabalhar

- **Testes:** escreve o teste da garantia que interessa e corre **só os ficheiros de teste do que mudaste**. A suite completa, a cobertura, a suite da `cli/` e o CI são para as releases. Não acompanhes o CI.
- **Poupa contexto:** lê só o que precisas, com saídas curtas.
- **O que é perigoso** (gravar, apagar, segredos) merece um teste que se vê falhar quando a garantia se parte.
- **Diz o que não correste.** O que notares fora da tarefa, diz; não o corrijas em silêncio.
- **`ESTADO.md`** é uma página curta: o que está em curso, o que vem a seguir e o que está em aberto. Atualiza-a quando isso mudar, não em cada commit.
- **`CHANGELOG.md`:** uma linha em «Por publicar» só para o que muda o sniper para quem o usa.
- Comandos para o dono: a caixa de código só tem comandos, sem comentários.

## 4. Releases

Só quando o dono pede. Sobe a `APP_VERSION` em `version.mjs` (`2.1.0-beta.N`, N mais um), troca «Por publicar» no `CHANGELOG.md` por `## <título> (v2.1.0-beta.N)`, atualiza a versão no `ESTADO.md`, escreve as notas em `docs/notas/`, faz commit e push e corre `npm run lancar -- --canal beta` (ou `stable`). É aí que correm todas as suites, numa cópia limpa; se parar, nada fica a meio no R2. Se o `wrangler` não tiver sessão, corre-se `npx wrangler login` e o dono aprova. Os pormenores estão em `docs/DISTRIBUICAO-R2.md`. Uma mudança só no site não muda a versão.

## 5. Regras do Sniper

O bot age na conta real do dono na universidade. Estas regras estão acima de tudo o resto.

1. **Nunca gravar a sério (este agente).** A regra é sobre as sessões do agente, não sobre o que o produto pode fazer (o iA pode armar o modo real, `ROADMAP.md`, D209). Nunca corras `inscrever` nem `agendar` com `DRY_RUN=false`, e nunca carregues em «Gravar» no site real, a não ser que o dono o peça nessa mesma mensagem. Os testes e os ensaios usam só o mock. A guarda trava qualquer comando de shell que escreva `DRY_RUN=false` e qualquer corrida do bot com o `.env` ou o ambiente a armar o modo real, a não ser que o comando comece por `DRY_RUN=true`. Quando o dono pede uma gravação real, é ele que corre o comando.
2. **As credenciais nunca entram na conversa.** Nunca leias, mostres nem copies o `.env` (nem os `.env.*`, exceto o `.env.example`) nem o `auth.json`: têm a palavra-passe da universidade e os cookies da sessão. A guarda e a lista `deny` de `.claude/settings.json` impedem as ferramentas de os abrir. Os ficheiros de diagnóstico (`estado.json`, `agendador.estado.json`, `config.json`, `config.proposto.json`, os registos, `screenshots/`, `debug/`, `capturas/`, `retratos/`, `calendarios/`, `configs/`, `outputs/`) podem ler-se para diagnosticar um problema. Têm dados pessoais, e o `config.json` e os `configs/` têm o tópico privado do ntfy: cita deles só o que o diagnóstico precisa. Nenhum vai para o git nem para uma release (o `.gitignore` cobre-os; `test/r481-copia-limpa.test.js`). O produto tem a sua própria regra de privacidade, que os comentários do código citam como «regra 2»: a CLI nunca mostra um segredo e lê do `config.json` só o que uma decisão permite (D173).
3. **Dados reais entram no repositório só anonimizados.** As fixtures capturadas do site real perdem primeiro os nomes, o número de estudante, os URLs das fotografias e os ids. Um seletor ou um parser só mudam com um teste contra uma fixture real, não só contra o mock escrito à mão.
4. **Incerto não é falhado.** Quando uma gravação não se pode confirmar, o estado é «incerto»: reconcilia-se com a lista antes de gravar outra vez. Nunca em ciclo no «Gravar».
5. **Uma aba, uma sessão por conta.** O site não permite duas sessões na mesma conta, nem várias abas (regra do dono; ver `docs/NOTAS-DE-DESENVOLVIMENTO.md`). O bot é para o dono se inscrever a si próprio: uma conta só, nunca várias, e nunca para inscrever outras pessoas (regra do dono, ronda 195). Não há um limite fixo de pedidos por segundo: a velocidade é um objetivo do produto, e o ritmo adapta-se ao que o servidor aguenta e respeita a pausa que ele pedir (regra do dono, ronda 551; D479).
6. **Língua.** O conteúdo do projeto (código, comentários, registos, README, ROADMAP, ESTADO, CHANGELOG, este ficheiro) é em português.

**O que nunca sai da máquina:** segredos e lixo nunca vão para o git nem para um zip. Os segredos do projeto (chaves de API, tokens) podem passar pela conversa quando a tarefa precisa (regra do dono, ronda 534); o `.env` e o `auth.json` continuam com a regra 2. Isso inclui o `.env` e os `.env.*` (exceto o `.env.example`), as chaves privadas e os ficheiros de credenciais, o `node_modules/`, as caches e os ficheiros do sistema operativo. O `.gitignore` tem a lista. Se encontrares um segredo na árvore, diz e pára: não o copies para lado nenhum.
