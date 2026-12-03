# CLAUDE.md — rules for the coding agent in this project
status-prefix: SNIPER

Written by `chicla init`. Edit it to fit the project. These rules are short on purpose: read all of them at the start of every session.

The `package.json` only marks the project root (`chicla init` writes it; `make-delivery` and `chicla recovery` look for it); the app version is `APP_VERSION` in `version.mjs`, which is the one you edit.

## 0. Emergency: `/dump`

If the owner writes `/dump` (or «dump»), stop what you are doing, run `chicla dump`, and hand over the zip it makes. No questions, no checks, no cleaning up first. To restore a dump in a new session: `chicla recovery <dump.zip>`. It reads the zip, compares it with the last delivery and writes `RECOVERY_DIFF.md`; it refuses a toolchain whose digest does not match the pin in this file.

## 1. Start of every session

1. Read `SNIPER_PROJECT_STATUS-N.md` (N is the round): the state, the open decisions, the gates, the next task. If it does not exist, say so to the owner before doing anything else.
2. Run `chicla bump-round --verify` and `chicla check-manifest`. If either fails, stop and report; do not work on top of a project whose files do not agree with each other.
3. List the open decisions IN YOUR REPLY, numbered, each with your suggestion and a one-line reason, and wait for the owner to answer them before you start. «It is in the status file» does not count as a list. Do the same in the reply that ends a round, if new decisions came up.

## 1b. How the owner answers

The owner answers the numbered decisions in one line:
- `ok` (or `confirmo tudo`, `avança`): accept every suggestion; record them, then do the task.
- `ok, 2 não`: accept all but 2, which stays open.
- `ok, 2: <text>`: accept all, but 2 is as the owner wrote it.
- With no decision open, `ok` means the task under «Next up».

This never covers what only the owner can do: a gate, publishing a release, deleting anything the project lists, changing a rule. Those are asked apart and answered apart.

## 2. How to work

- **One task per round**, small enough to verify: about three source files and 200 changed lines at most. Report what you notice outside the task; do not fix it silently.
- **Tests first, and watch them fail.** A test that passes before the code is written protects nothing.
- Break the guarantee you just built on purpose and see its test go red. Dangerous behaviour (writing, deleting, extracting) is checked by something other than the code that produced it.
- **Say what you did not run.** A check that was not run is reported as not run, never as passed. A gate (a review, a release, a run on another machine) belongs to the owner: you never mark one done.
- Ask before you add a dependency, delete anything the project lists, or change a rule.

## 3. What never leaves the machine

Secrets and junk are never put in a delivery zip or read into a conversation: `.env` and `.env.*`, private keys and credential files, `node_modules/`, caches and operating-system files. `chicla.policy.json` in the project root adds the project's own rules. If you find a secret in the tree, say so and stop; do not copy it anywhere.

## 4. Delivery and closing a round

1. Run the tests; report the numbers and what you did not run.
2. Update the status file, edit `APP_VERSION` in `version.mjs`, then close the round: `chicla bump-round` (N becomes N+1, the fingerprint and `FILES.manifest` are rewritten and verified).
3. Build the zip with `chicla make-delivery <out.zip> --against <previous.zip>`: it checks the whole tree, the manifest and what the previous zip held, and deletes a zip it rejects. Check it again from outside with `chicla verify-delivery <out.zip> --against <previous.zip>`.
4. Tell the owner which old files to remove from the repository, if the delivery lists any.
5. When you give commands to run, the code box holds commands only, never a comment (not on its own line, not at the end of one). The explanation goes in a separate reply outside the box.

## 5. Rules of this project (Sniper)

The bot acts on the owner's real university account (InforEstudante, Universidade de Coimbra). These rules come on top of the ones above.

1. **Never save for real (this agent).** This rule is about the coding agent's own sessions, not about what the product may do (the iA may arm the real mode, `ROADMAP.md`, D209). Never run `inscrever` or `agendar` with `DRY_RUN=false`, and never click «Gravar» on the real site, unless the owner asks for it in that very message. Tests and rehearsals use the mock only.
2. **Never read, print or copy** `.env`, `auth.json`, `estado.json`, `config.json`, logs, `screenshots/`, `debug/` or `capturas/`: they hold credentials, session cookies, the private ntfy topic and personal data. `chicla.policy.json` keeps them out of every delivery.
3. **Real data enters the repo only anonymised.** Fixtures captured from the real site lose names, student number, photo URLs and ids first. A selector or a parser changes only with a test against a real fixture, not only against the hand-written mock.
4. **Uncertain is not failed.** When a save cannot be confirmed, the state is «uncertain»: reconcile with the list before saving again. Never loop on «Gravar».
5. **One tab, one session per account.** The site does not allow two sessions on the same account, nor several tabs (the owner's rule; see `docs/NOTAS-DE-DESENVOLVIMENTO.md`). The bot is for the owner to enrol himself: one account only, never several, and never to enrol other people (the owner's rule, round 195). There is no request-rate limit: speed is a goal of the product. (Rewritten in round 194 at the owner's request, and again in round 195: several accounts are not allowed and the request limit is gone.)
6. **Language.** The content of this project (code comments, logs, README, ROADMAP, status entries) is in Portuguese, like the rest of the project. The instruction files of the kit stay in English.
