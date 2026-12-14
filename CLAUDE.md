# CLAUDE.md — rules for the coding agent in this project
status-prefix: SNIPER

Written by `chicla init` and adapted to Claude Code in round 429 at the owner's request: the work is delivered through git, not zips, and a task has no size limit. Read all of these rules at the start of every session.

The app version is `APP_VERSION` in `version.mjs`, which is the one you edit; `package.json` keeps `2.0.0` and marks the project root for `chicla`.

## 0. Claude Code in this project

`.claude/settings.json` (in git) sets up two hooks; do not turn them off or work around them:

- **SessionStart** (`scripts/claude-inicio.js`): installs the dependencies with `npm ci` when `node_modules/chicla` is missing, runs `chicla bump-round --verify` and `chicla check-manifest`, and prints the start of the status file (Instructions, Fingerprint, newest «Last updated»). Its output is already in your context: read it instead of running the same commands again.
- **PreToolUse** (`scripts/claude-guarda.js`): stops the real mode and the credential files of §5 (rules 1 and 2) before a tool runs. When it stops you, it says why in Portuguese: change what you were doing, never the guard. A shell command that only mentions those words (a test, a commit message) is stopped too; write that text with the Edit or Write tool, which the guard judges by the file path.

`chicla` is a dev dependency: run it as `npx chicla <command>`.

**Emergency `/dump`.** If the owner writes `/dump` (or «dump»), stop what you are doing, run `npx chicla dump --outdir <a folder outside the repo>`, and hand over the zip (`*.zip` is in `.gitignore`; never commit it). No questions, no checks, no cleaning up first. To restore a dump in a new session: `npx chicla recovery <dump.zip>`. The last commit pushed to the session branch is also a restore point.

## 1. Start of every session

1. Read the SessionStart output: the checks and the start of `SNIPER_PROJECT_STATUS-N.md` (N is the round). If the hook did not run, do the same by hand (the status file's Instructions, item 1, then the two checks). If there is no status file, say so to the owner before doing anything else.
2. If `bump-round --verify` or `check-manifest` failed, stop and report; do not work on top of a project whose files do not agree with each other.
3. List the open decisions IN YOUR REPLY, numbered, each with your suggestion and a one-line reason, and wait for the owner to answer them before you start; a task with no open decision starts at once. «It is in the status file» does not count as a list. Do the same in the reply that ends a round, if new decisions came up.

## 1b. How the owner answers

The owner answers the numbered decisions in one line:
- `ok` (or `confirmo tudo`, `avança`): accept every suggestion; record them, then do the task.
- `ok, 2 não`: accept all but 2, which stays open.
- `ok, 2: <text>`: accept all, but 2 is as the owner wrote it.
- With no decision open, `ok` means the task under «Next up».

This never covers what only the owner can do: a gate, publishing a release, deleting anything the project lists, changing a rule. Those are asked apart and answered apart.

## 2. How to work

- **A round is one task the owner gave**, of any size. Split a large one into commits that each leave the tests green, and say in the status entry what is done and what is left. Report what you notice outside the task; do not fix it silently.
- **Tests first, and watch them fail.** A test that passes before the code is written protects nothing.
- Break the guarantee you just built on purpose and see its test go red. Dangerous behaviour (writing, deleting, extracting) is checked by something other than the code that produced it.
- **Say what you did not run.** A check that was not run is reported as not run, never as passed. A gate (a review, a release, a run on another machine) belongs to the owner: you never mark one done.
- Ask before you add a dependency, delete anything the project lists, or change a rule.

## 3. What never leaves the machine

Secrets and junk never go into git, a zip or a conversation: `.env` and `.env.*` (except `.env.example`), private keys and credential files, `node_modules/`, caches and operating-system files. `.gitignore` and `chicla.policy.json` list the project's own. Before a commit, look at `git status`: a file you do not recognise is not added. If you find a secret in the tree, say so and stop; do not copy it anywhere.

## 4. Closing a round

1. Run the tests (`npm run check`, and `npm --prefix cli test` when `cli/` changed); report the numbers and what you did not run.
2. Update the status file and `CHANGELOG.md`, edit `APP_VERSION` in `version.mjs`, then close the round: `npx chicla bump-round` (N becomes N+1, the fingerprint and `FILES.manifest` are rewritten and verified). Never bump over a LOST file in `check-manifest`: the bump rewrites the manifest and the loss would vanish from it.
3. Commit everything with the message `round N: <task> (vX.Y.Z)`, as the history does, and push to the session branch. A file that leaves the project goes out with `git rm` in the same commit. No delivery zip, no `make-delivery`, no `git-plan`: git is the delivery.
4. Never push to `main` and never open a pull request unless the owner asks for it.
5. When you give commands to run, the code box holds commands only, never a comment (not on its own line, not at the end of one). The explanation goes in a separate reply outside the box.

## 5. Rules of this project (Sniper)

The bot acts on the owner's real university account (InforEstudante, Universidade de Coimbra). These rules come on top of the ones above.

1. **Never save for real (this agent).** This rule is about the coding agent's own sessions, not about what the product may do (the iA may arm the real mode, `ROADMAP.md`, D209). Never run `inscrever` or `agendar` with `DRY_RUN=false`, and never click «Gravar» on the real site, unless the owner asks for it in that very message. Tests and rehearsals use the mock only. In Claude Code the guard stops any shell command that writes `DRY_RUN=false`, and any run of the bot while `.env` or the environment arms the real mode, unless the command starts with `DRY_RUN=true`; when the owner asks for a real save, he runs the command himself.
2. **Credentials never enter the conversation.** Never read, print or copy `.env` (nor `.env.*`, except `.env.example`) or `auth.json`: they hold the university password and the session cookies. In Claude Code the guard and the `deny` list in `.claude/settings.json` stop the tools from opening them. The diagnostic files (`estado.json`, `agendador.estado.json`, `config.json`, `config.proposto.json`, the logs, `screenshots/`, `debug/`, `capturas/`, `retratos/`, `calendarios/`, `configs/`, `outputs/`) may be read to diagnose a problem: they hold personal data and `config.json` holds the private ntfy topic, so quote from them only what the diagnosis needs. None of them ever goes into git or a zip (§3 and rule 3; `.gitignore` and `chicla.policy.json`). The product keeps its own privacy rule, which code comments cite as «regra 2»: the CLI never shows a secret and reads from `config.json` only what a decision allows (D173). (Changed in round 474 at the owner's request: before, the diagnostic files were closed to the agent too.)
3. **Real data enters the repo only anonymised.** Fixtures captured from the real site lose names, student number, photo URLs and ids first. A selector or a parser changes only with a test against a real fixture, not only against the hand-written mock.
4. **Uncertain is not failed.** When a save cannot be confirmed, the state is «uncertain»: reconcile with the list before saving again. Never loop on «Gravar».
5. **One tab, one session per account.** The site does not allow two sessions on the same account, nor several tabs (the owner's rule; see `docs/NOTAS-DE-DESENVOLVIMENTO.md`). The bot is for the owner to enrol himself: one account only, never several, and never to enrol other people (the owner's rule, round 195). There is no request-rate limit: speed is a goal of the product.
6. **Language.** The content of this project (code comments, logs, README, ROADMAP, status entries) is in Portuguese, like the rest of the project. The instruction files of the kit stay in English.
