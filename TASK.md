# Gleb current task

## GLEB-04-006

Feature development is paused. Technical acceptance is complete and its review HOLD was lifted. Product acceptance and an accepted-branch commit remain pending. The accepted 005 anchor is `94cc52592656c1c5ca076bfadd39450254e73f22` on `develop/v0.4`. The 006 implementation and owner corrections are preserved on `work/006` under D-051. Keep the recovery package, consolidation stash and three local-only historical SQLite diagnostics.

**Next owner decision.** Approve or revise the [UI-005 draft-version contract](docs/acceptance/006-OWNER-ACCEPTANCE.md#proposed-ui-005-server-contract). The proposal clears only the exact acknowledged draft version written by the sending editor, atomically with send. Preserve the current server draft behavior until approval.

**After approval.** Verify the agreed resolution with isolated synthetic cross-tab and replay checks, run the applicable pinned suite and repeat owner product testing. Refresh the reviewed path list before a separately authorized accepted-branch commit. Exclude unrelated SQLite diagnostics.

## Gates and maintenance

- Keep 007 gated on 006 acceptance, R-004/F-10, synthetic source reconciliation and verified recoverability before any approved real-data migration. Preserve original Legacy data and prior copies. Follow the [008 restore, 009 verification and 010 release gates](docs/ROADMAP.md#active-roadmap).
- Keep both owner acceptance environments intact. Use dedicated synthetic browser profiles and preserve the original Legacy origin and profile. Follow [Compose operations](docs/operations/COMPOSE.md) and [Windows recovery](docs/operations/WINDOWS-RECOVERY.md). Verify the portable backup sets and resolve or back up retained volumes whose exact state is needed before reinstalling.
- D-052 covers scoped synthetic diagnostic retention. The approved historical Docker cleanup is complete. Keep Playwright artifact handling, review archive organization, bounded agent access, clean-environment recovery testing and deferred product or workflow work on the [roadmap](docs/ROADMAP.md).

The [historical task record](docs/history/TASK-HISTORY.md) preserves previous scope, decisions and handoffs. [STATUS](STATUS.md) records current evidence.
