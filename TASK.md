# Gleb current task

## GLEB-04-006

Feature development is paused. Technical acceptance is complete and its review HOLD was lifted. Product acceptance and an accepted-branch commit remain pending. The accepted 005 anchor is `94cc52592656c1c5ca076bfadd39450254e73f22` on `develop/v0.4`. The 006 implementation and owner corrections are preserved on `work/006` under D-051. Keep the recovery package, consolidation stash and three local-only historical SQLite diagnostics.

**Next development task after environment recovery.** [Evaluate reusable asynchronous coordination solutions for REV-01–03 and UI-005](docs/acceptance/ISSUE-1-REVIEW.md#next-task-after-environment-recovery). Use the result to inform the owner's decision on the [UI-005 draft-version contract](docs/acceptance/006-OWNER-ACCEPTANCE.md#proposed-ui-005-server-contract). Preserve the current server draft behavior until approval.

**After approval.** Verify the agreed resolution with isolated synthetic cross-tab and replay checks, run the applicable pinned suite and repeat owner product testing. Refresh the reviewed path list before a separately authorized accepted-branch commit. Exclude unrelated SQLite diagnostics.

## Gates and maintenance

- The owner has no Gleb or Legacy user data to carry forward. Keep the original artifacts intact. Keep 007 gated on 006 acceptance, R-004/F-10, synthetic migration verification and exact source reconciliation, plus verified recoverability before any future approved real-data migration. Follow the [008 restore, 009 verification and 010 release gates](docs/ROADMAP.md#active-roadmap).
- After reinstall, initialize fresh `gleb-storage` with a dedicated new synthetic browser profile. Keep acceptance and investigation snapshots separate. Never attach a historical browser journal to the fresh database. Verify the [portable copy and clean setup](docs/operations/WINDOWS-RECOVERY.md#clean-development-after-reinstall) before resuming research.
- D-052 covers scoped synthetic diagnostic retention. The approved historical Docker cleanup is complete. Keep Playwright artifact handling, review archive organization, bounded agent access, clean-environment recovery testing and deferred product or workflow work on the [roadmap](docs/ROADMAP.md).

The [historical task record](docs/history/TASK-HISTORY.md) preserves previous scope, decisions and handoffs. [STATUS](STATUS.md) records current evidence.
