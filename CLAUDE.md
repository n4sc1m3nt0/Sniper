# CLAUDE.md — regras do agente neste projeto

O Sniper inscreve o dono nas turmas do InforEstudante (Universidade de Coimbra). É Node 22 ou superior com Playwright: a CLI (`cli/`, Ink/React, ESM) é a porta de entrada e o núcleo (`src/`) é CommonJS. Lê estas regras no início de cada sessão. Reescritas na ronda 483, a pedido do dono, quando o chicla saiu do projeto (D404).

## 0. Onde se trabalha

- **Na cópia do dono, no Mac:** `/Users/rodrigonascimento/Documents/Sniper`, diretamente no ramo `main`. Numa sessão na nuvem, os comandos e os ficheiros vão para essa máquina; a cópia da nuvem não se usa para trabalhar.
- **Entregar é fazer push:** no fim de cada ronda, commit no `main` e `git push origin main`. Sem PRs, sem ramos de sessão, sem zips de entrega. O último commit no `main` é o ponto de restauro.
- **O agendador corre desta pasta.** Antes de mudar código, vê se está a correr (`pgrep -fl agendar` e o fim do `agendador.log`). Perto da hora H não se mexe na pasta. Depois de uma ronda que mude o núcleo com o agendador ligado, diz ao dono para o voltar a arrancar. Uma CLI aberta pelo dono não se fecha.
- **A versão** é `APP_VERSION` em `version.mjs`: `2.1.0-beta.N`, com N a ronda (D400). O `package.json` fica em `2.0.0`. Uma ronda que só mexe no site ou na documentação não muda a versão nem se publica como release (regra do dono, ronda 530): a secção dela no CHANGELOG acaba em `(só o site)`.
- **Os hooks** em `.claude/settings.json` não se desligam nem se contornam. O SessionStart (`scripts/claude-inicio.js`) instala as dependências se faltarem e mostra o ramo, o `git status` e o essencial do `ESTADO.md`. O PreToolUse (`scripts/claude-guarda.js`) trava o modo real e as credenciais (§5, regras 1 e 2) e diz porquê. Quando te travar, muda o que estavas a fazer, nunca a guarda. Um comando de shell que só menciona essas palavras (um teste, uma mensagem de commit) também é travado: escreve esse texto com as ferramentas de edição de ficheiros.

## 1. Início de cada sessão

1. Lê o que o hook SessionStart escreveu. Se não correu, lê tu a linha «Current version», a entrada «Last updated» mais recente e o parágrafo «Open decisions» do `ESTADO.md`, e corre `git status`.
2. Alterações no `git status` que não são tuas são do dono: não as mexes nem as juntas a um commit; pergunta.
3. Lista na resposta as decisões em aberto, numeradas, cada uma com a tua sugestão e uma linha de razão, e espera pela resposta. «Está no ESTADO.md» não conta. Uma tarefa sem decisões em aberto começa logo. Faz o mesmo na resposta que fecha uma ronda, se surgirem decisões novas.

## 2. Como o dono responde

O dono responde às decisões numeradas numa linha:
- `ok` (ou `confirmo tudo`, `avança`): aceita todas as sugestões; regista-as e faz a tarefa.
- `ok, 2 não`: aceita todas menos a 2, que fica em aberto.
- `ok, 2: <texto>`: aceita todas, mas a 2 fica como o dono escreveu.
- Sem decisões em aberto, `ok` é a «Próxima tarefa» do `ESTADO.md`.

Isto nunca cobre o que só o dono pode fazer: um gate, publicar uma release, apagar o que o projeto lista, mudar uma regra. Isso pergunta-se à parte e responde-se à parte.

## 3. Como trabalhar

- **Uma ronda é uma tarefa do dono**, de qualquer tamanho. Uma tarefa grande parte-se em commits que deixam os testes verdes; a entrada do `ESTADO.md` diz o que está feito e o que falta. O que notares fora da tarefa, diz; não o corrijas em silêncio.
- **Testes primeiro, e vê-los falhar.** Um teste que passa antes do código não protege nada.
- **Parte de propósito a garantia que acabaste de construir** (mutantes) e vê o teste ficar vermelho. O que é perigoso (escrever, apagar, extrair) verifica-se com algo que não é o código que o fez.
- **Diz o que não correste.** Uma verificação que não correu diz-se «não corrida», nunca «passou». Um gate (uma revisão, uma release, uma corrida noutra máquina) é do dono: nunca o dás por feito.
- **Pergunta antes** de juntar uma dependência, apagar o que o projeto lista ou mudar uma regra.
- Os testes correm na pasta de trabalho do dono, que tem os ficheiros dele fora do git. Um teste sobre o que vai para o repositório ou para a release olha para o que o git segue (`test/ajudas/git.js`), não para o disco.

## 4. Fechar uma ronda

1. Corre `DRY_RUN=true npm run check` e `DRY_RUN=true npm --prefix cli test`, sempre, porque a suite da `cli/` também lê a raiz (o `package.json`, por exemplo; R485). Se `cli/` mudou, também `node scripts/cobertura.js --cli`. Diz os números e o que não correu.
2. `CHANGELOG.md`: uma secção nova no topo, `## Round N — <tarefa> (v2.1.0-beta.N)`, ou `## Round N — <tarefa> (só o site)` numa ronda que só mexe no site ou na documentação.
3. `ESTADO.md`: a linha `**Current version:** v2.1.0-beta.N (round N)` (numa ronda só do site fica a da última versão), uma entrada `**Last updated (round N):**` (um só parágrafo) acima das outras, e o parágrafo «Open decisions» com a próxima tarefa. Com mais de 30 entradas, corre `node scripts/arquivar-estado.js`. As decisões novas (Dnnn) vão para o `ROADMAP.md`.
4. `version.mjs`: `APP_VERSION = "2.1.0-beta.N"` (numa ronda só do site não muda). O `test/r479-versao-beta.test.js` confere que a versão, o CHANGELOG e o ESTADO.md dizem a mesma ronda.
5. Vê o `git status`: um ficheiro que não reconheces não entra. Um ficheiro que sai do projeto sai com `git rm` no mesmo commit. Commit com a mensagem `round N: <tarefa> (v2.1.0-beta.N)` e `git push origin main`.
6. Comandos para o dono: a caixa de código só tem comandos, nunca um comentário (nem numa linha própria, nem no fim de uma). A explicação vai fora da caixa.

**Releases** (publicar é do dono: só quando ele pede). Depois do commit e do push da ronda, `npm run lancar -- --canal stable` (ou `beta`; `scripts/lancar-r2.js`, D410, D419) faz tudo: cria a tag `v2.1.0-beta.N`, clona-a para uma pasta temporária e corre lá `npm ci`, `DRY_RUN=true npm run check` e `npm --prefix cli test`, constrói e assina o zip (`git archive`, só o que o git segue), envia-o para o bucket R2 com o `latest.json` por último e confere tudo pelo URL público (`https://rodrigonascimento.dev`). Se parar, nada fica a meio no R2. Se o `wrangler` não tiver sessão, corre-se `npx wrangler login` e o dono aprova no browser. O `instalar.sh` instala sempre a release do `latest.json`. Os pormenores estão em `docs/DISTRIBUICAO-R2.md`.

## 5. Regras do Sniper

O bot age na conta real do dono na universidade. Estas regras estão acima de tudo o resto.

1. **Nunca gravar a sério (este agente).** A regra é sobre as sessões do agente, não sobre o que o produto pode fazer (o iA pode armar o modo real, `ROADMAP.md`, D209). Nunca corras `inscrever` nem `agendar` com `DRY_RUN=false`, e nunca carregues em «Gravar» no site real, a não ser que o dono o peça nessa mesma mensagem. Os testes e os ensaios usam só o mock. A guarda trava qualquer comando de shell que escreva `DRY_RUN=false` e qualquer corrida do bot com o `.env` ou o ambiente a armar o modo real, a não ser que o comando comece por `DRY_RUN=true`. Quando o dono pede uma gravação real, é ele que corre o comando.
2. **As credenciais nunca entram na conversa.** Nunca leias, mostres nem copies o `.env` (nem os `.env.*`, exceto o `.env.example`) nem o `auth.json`: têm a palavra-passe da universidade e os cookies da sessão. A guarda e a lista `deny` de `.claude/settings.json` impedem as ferramentas de os abrir. Os ficheiros de diagnóstico (`estado.json`, `agendador.estado.json`, `config.json`, `config.proposto.json`, os registos, `screenshots/`, `debug/`, `capturas/`, `retratos/`, `calendarios/`, `configs/`, `outputs/`) podem ler-se para diagnosticar um problema. Têm dados pessoais, e o `config.json` e os `configs/` têm o tópico privado do ntfy: cita deles só o que o diagnóstico precisa. Nenhum vai para o git nem para uma release (o `.gitignore` cobre-os; `test/r481-copia-limpa.test.js`). O produto tem a sua própria regra de privacidade, que os comentários do código citam como «regra 2»: a CLI nunca mostra um segredo e lê do `config.json` só o que uma decisão permite (D173).
3. **Dados reais entram no repositório só anonimizados.** As fixtures capturadas do site real perdem primeiro os nomes, o número de estudante, os URLs das fotografias e os ids. Um seletor ou um parser só mudam com um teste contra uma fixture real, não só contra o mock escrito à mão.
4. **Incerto não é falhado.** Quando uma gravação não se pode confirmar, o estado é «incerto»: reconcilia-se com a lista antes de gravar outra vez. Nunca em ciclo no «Gravar».
5. **Uma aba, uma sessão por conta.** O site não permite duas sessões na mesma conta, nem várias abas (regra do dono; ver `docs/NOTAS-DE-DESENVOLVIMENTO.md`). O bot é para o dono se inscrever a si próprio: uma conta só, nunca várias, e nunca para inscrever outras pessoas (regra do dono, ronda 195). Não há um limite fixo de pedidos por segundo: a velocidade é um objetivo do produto, e o ritmo adapta-se ao que o servidor aguenta e respeita a pausa que ele pedir (regra do dono, ronda 551; D479).
6. **Língua.** O conteúdo do projeto (código, comentários, registos, README, ROADMAP, ESTADO, CHANGELOG, este ficheiro) é em português.

**O que nunca sai da máquina:** segredos e lixo nunca vão para o git nem para um zip. Os segredos do projeto (chaves de API, tokens) podem passar pela conversa quando a tarefa precisa (regra do dono, ronda 534); o `.env` e o `auth.json` continuam com a regra 2. Isso inclui o `.env` e os `.env.*` (exceto o `.env.example`), as chaves privadas e os ficheiros de credenciais, o `node_modules/`, as caches e os ficheiros do sistema operativo. O `.gitignore` tem a lista. Se encontrares um segredo na árvore, diz e pára: não o copies para lado nenhum.
