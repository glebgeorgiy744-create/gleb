# Gleb — agent instructions

## Scope and sources
- Read this file and the relevant documents under `docs/`. Use `TASK.md` for current authorization and acceptance criteria, and `STATUS.md` for observed results and blockers. Report missing documents or conflicts with an explicit newer decision before proceeding. Historical decisions are not active requirements.
- Work only on the explicitly authorized task. This file grants no authority to implement, install, start services, change configuration or commit. Check `TASK.md` before advancing a stage and obtain separate approval when required.
- Product owner is not a programmer. Keep user-facing Russian summaries brief: result, user impact, risks, decision needed. Technical handoffs in compact English: task ID, changed files, actual checks and exit codes, blockers, next action. Link to evidence rather than restating the full project. Never claim tests, edits, installation or deployment without evidence.

## Engineering
- Prefer simple, modular, secure design: SOLID, KISS, DRY, YAGNI, separation of concerns and defense in depth as practical guides, not formal quotas. Preserve current UI and behavior unless the task explicitly changes them. Do not implement future features early.
- Target stack: existing native JS frontend, Node.js 26 LTS, TypeScript strict, node:http, PostgreSQL 18/pg, Docker Compose; Flyway conditional on compatibility and free-edition checks. No SQLite production support, ORM, Redis, microservices, authentication, remote deployment, PWA or AI in v0.4. See ARCHITECTURE for constraints and conditional choices.
- Preserve account ownership, database constraints, trusted server context, RLS and least privilege; verify pool context isolation. Keep storage representation inside the storage layer; exact user strings and reversible legacy import. Preserve transactional, revision, deadline and idempotency guarantees. Detailed requirements: ARCHITECTURE §1.5–1.6 and TESTING §6.

## Security and change control
- Test with synthetic data, isolated browser profiles and disposable databases only. Never read or copy real conversations, photos, credentials or backups for tests/review. Never put secrets, user data or local artifacts in Git, logs, images or external transfers. No external repository upload or cloud tasks without explicit permission.
- Keep the app published only on host loopback; no published database port, privileged containers or Docker socket. Separate admin/migration/app roles. Do not remove persistent volumes or overwrite original data. Preserve original v0.3 HTML, main and existing release tags. Do not rewrite Git history.
- Require explicit approval for destructive actions, substantial architecture changes, commits, releases, deployments and external data transfers. Follow current task limits for installation/configuration. Do not run overlapping edits by multiple agents; separate review from implementation. Use native delegation or dedicated review only if installed capability and permission are verified.

## Verification and handoff
- Preserve regression assertions and historical known failures; do not hide failures, loosen tolerances or skip checks to get green results. Use the actual current implementation in release tests. Preserve R-001–008, SREV-001–007 and DEF-001–005; all nine P2 and five DEF must be fixed and verified on current app before v0.4. SQLite-specific historical tests do not establish PostgreSQL reliability.
- Proportionate verification for routine changes; deep independent review for storage, architecture and security. For 005, review actual SQL schema, ER diagram, ownership, constraints, indices, normalization, migration and failure tests, infrastructure and security before acceptance. Follow TESTING §6.7 and ROADMAP gates.
- Report observed results separately from inference, limitations and recommendations. Stop on blockers and ask for approval before scope expansion. Do not create large repetitive reports or decorative diagrams; retain required technical artifacts (e.g. actual ER diagram). Do not declare a stage accepted, committed or released without the applicable gate and evidence.
