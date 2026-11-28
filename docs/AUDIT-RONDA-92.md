# Audit D57, ronda 92 (só leitura, sem código): antes de abrir o repositório ao público

Data: 2026-11-28. Âmbito: a árvore do zip da ronda 91 (213 ficheiros, sem `.git`) à procura de segredos, dados pessoais e do que falta para abrir. Nenhum ficheiro de código foi alterado; só este relatório, o ROADMAP, o estado e o CHANGELOG.

## Como foi feito, e o que não foi

- **Feito, por padrões (`grep`) sobre a árvore, sem `node_modules/`:** chaves conhecidas (Resend `re_`, `sk-`, `ghp_`, AWS, chaves privadas, `xox`, URLs `hc-ping.com/<uuid>`); todos os emails; o nome do dono e do computador; caminhos de utilizador; URLs de ntfy e de heartbeat; sinais de dados pessoais nas 21 fixtures reais (tokens, `value` longos, fotos, ids de sessão, números de aluno, emails da universidade, cookies); os campos pessoais dos 1152 eventos dos 10 feeds; `.gitignore`; `npm audit`.
- **Não feito:** não li os 59 ficheiros de `docs/` nem os 85 de `test/` linha a linha (só os procurei por padrões); o **histórico do git** (o zip não traz `.git`; está nos comandos abaixo, para o dono); o site real; o macOS. Não li `.env`, `auth.json`, `estado.json`, `config.json`, logs nem capturas: não existem na árvore.

## O que está bem

- **Segredos na árvore:** nenhum. Os únicos valores parecidos são falsos de testes (`hc-ping.com/abc`, `/segredo`, `ntfy.sh/topico`). `config.example.json` só tem placeholders.
- **Emails:** todos fictícios (`exemplo.pt`, `a@b.pt`, `ana.silva@uc.pt` num teste do mascarador de emails). Nenhum email real.
- **Nome do dono e do computador, caminhos `/Users/...`:** 0 ocorrências.
- **Fixtures reais (10 feeds e 11 páginas HTML):** `numAluno`, `matrId` e `reservaId` a 0 nos 1152 eventos; `listaPessoas`, `listaDocentesAula`, `siglasDocentes` vazios; docentes como «Docente N»; nenhum token, cookie, foto, `value` longo nem email da universidade nos HTML. Os links são do menu do site. O que fica é dado público do curso (UCs, turmas, horários, salas e os ids numéricos, D12).
- **`npm audit`:** 0 vulnerabilidades.
- **`.gitignore`:** cobre `.env*`, `auth.json`, `config.json`, `configs/`, `estado.json`, `*.log`, `capturas/`, `screenshots/`, `debug/`, `outputs/`, `resultado-*`, `pedidos-*`, `*.zip`, `*.ics`.

## Achados

Gravidade: **alta** impede abrir; **média** deve estar resolvido antes de abrir; **baixa** é arrumação.

### C1, média (do dono): não há licença

- **Evidência:** não existe `LICENSE*`; `package.json` tem `"private": true` e nenhum campo `license`.
- **Efeito:** sem licença, um repositório público fica com todos os direitos reservados: ninguém o pode legalmente copiar nem correr noutro lado, o que contradiz o objetivo da D57.
- **Sugestão:** o dono escolhe (MIT era a sugestão). Eu só acrescento o ficheiro e o campo depois da escolha. Não sou advogado.

### C2, média (do dono): faltam os avisos de responsabilidade

- **Evidência:** o README e o `docs/OUTRO-ALUNO.md` não dizem que o projeto não tem ligação à universidade, que o uso é por conta e risco de cada um, nem que cada um deve respeitar os termos do serviço. Procurei «termos» e «licen» no README e no documento do outro aluno: nada.
- **Efeito:** quem o correr com a sua conta fica sem aviso de que está a automatizar uma conta real, e o dono sem nada escrito a dizer que o aviso foi dado.
- **Sugestão:** um parágrafo no topo do README e uma linha em `docs/OUTRO-ALUNO.md`, depois de o dono decidir o texto.

### C3, média (do dono): falta a segunda metade do histórico do git

- **Evidência:** a varredura da ronda 91 cobriu só os valores reais do dono e os nomes dos ficheiros secretos. Não cobriu dados pessoais (nome, número de aluno) nem padrões genéricos, nem as fixtures antigas de 2026-11-24 (o README das fixtures diz que as de 26-11 as substituíram: se as antigas foram versionadas antes de anonimizadas, ainda estão no histórico).
- **Sugestão:** os comandos abaixo; só imprimem contagens ou nomes de ficheiros.

### C4, baixa: `package.json` com a versão `2.0.0`

- A versão real é a de `version.mjs` (2.0.91). O `package.json` é `private` e o número não é usado por nada; só engana quem o abrir. **Sugestão:** deixar como está, ou alinhar quando se decidir a licença (mexe no mesmo ficheiro).

### C5, baixa: o `docs/OUTRO-ALUNO.md` não foi ensaiado

- A D54 está suspensa pelo dono. Antes de abrir convém um ensaio com alguém que não conheça o projeto; não o fiz nem o dou por feito.

## Comandos para o dono (histórico do git; imprimem só contagens ou nomes de ficheiros)

1. Ficheiros que alguma vez estiveram no histórico e não deviam (nomes, não conteúdo):

```
git log --all --name-only --pretty=format: | sort -u | grep -E '(^|/)(\.env|auth\.json|estado\.json|config\.json|capturas/|screenshots/|debug/|outputs/)|\.(log|zip|ics|png|jpg|jpeg|pdf)$'
```

   Se imprimir algo, diz-me só os nomes.

2. Padrões genéricos de segredos no histórico (só contagens):

```
git log --all -p | grep -cE 're_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY|hc-ping\.com/[0-9a-f]{8}-'
```

   Tem de dar `0`.

3. O teu número de aluno e o teu nome no histórico (os valores ficam só no teu terminal; só contagens saem):

```
read -rs n; git log --all -p -S"$n" --oneline | grep -cF "$n"; unset n
read -r nome; git log --all -p -S"$nome" --oneline | grep -ciF "$nome"; unset nome
```

   O primeiro é o número de aluno (não aparece no ecrã ao escrever); o segundo é o teu nome próprio e apelido. Têm de dar `0`. Se algum der mais, diz-me só qual foi.

4. As fixtures antigas: se alguma vez foram versionadas sem anonimizar, o número de aluno do ponto 3 apanha-as. Para ver só se existiram, sem conteúdo:

```
git log --all --oneline -- test/fixtures | wc -l
```

## Por fechar (do dono, nada marcado feito aqui)

- Os comandos acima e o que derem.
- Escolher a licença e o texto dos avisos (C1 e C2).
- O ensaio do `docs/OUTRO-ALUNO.md` (C5, D54).
- G-4 e G-5.
