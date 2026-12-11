# Issue #1 — independent review and next research

The independent reviewer inspected the repository at `df036dcf64f7e7373155bf703fc84bbc277ebf7a` using GitHub, including actual browser, server, SQL and test source. The review was static. It did not repeat the runtime suite. Management checked the cited mechanisms and recorded triage. The issue remains open. Accepted 005 and the prior technical 006 disposition stand. Product acceptance remains pending.

- [Independent report with pinned source and test links](https://github.com/glebgeorgiy744-create/gleb/issues/1#issuecomment-7623152302)
- [Management triage](https://github.com/glebgeorgiy744-create/gleb/issues/1#issuecomment-7623199619)

| Finding | Disposition and gate |
|---|---|
| REV-01, P2 | UI-005 has an owner reproduction and a confirmed static mechanism. A saved prefix can return after send. Text equality can suppress a distinct later draft. A delayed or lost PATCH acknowledgment can leave an older write unresolved across send. The acknowledged token proposed in D-050 needs causal ordering as well as exact identity. Revise the proposal before owner approval and 006 retest. |
| REV-02, P2 | Static finding. A superseded, potentially dispatched draft PATCH can be discarded when its local stamp changes, losing the operation identity needed to recover an unknown outcome. Reproduce the commit-with-lost-response schedule and distinguish never-dispatched work from work needing ledger resolution. Verify replay, restart and independent newer input before 006 product acceptance. |
| REV-03, P2 | Static finding. Editing an enabled contact form during a delayed successful save can leave newer input outside the submitted request when the editor closes. Reproduce with delayed create and update. Evaluate freezing fields during save or retaining edits by generation. Preserve stale-save confirmation and verify failure, retry and navigation in 006 retest. |
| REV-04, P2 | Existing R-004/F-10 photo limits and safe decode remain mandatory before 007 migration. Preserve ownership, old references on failure and exact source reconciliation. |
| REV-05, P3 | Journal and retained history growth is a risk, with no measured failure established by the review. Measure under GREV-006 and 009 before selecting performance or retention changes. |
| REV-06, P3 | Recovery and deployment identity are operational boundaries. Verify compatible browser journal and server snapshot in 008. A new database starts with a new browser profile. Remote or multi-user access still needs separate authorization and security review. |
| REV-07, P3 | HEAD and transcript hash alone do not identify copied or locally modified test inputs. Record source/config hashes, permitted differences, runtime versions and results for exact-source 006 and 009 verification. Reconcile stale instructions against active records. |

## Next task after environment recovery

Evaluate reusable solutions for asynchronous coordination against the current native browser and PostgreSQL design, focusing on REV-01–03 and UI-005. Include the current design as the comparison baseline. Compare focused primitives or maintained libraries for per-resource ordering, durable intent and receipt handling, conditional updates and form state. Check license, maintenance, integration cost, browser support, failure modes and how much Gleb-specific protocol remains.

Use the failure matrix in the independent report as the evaluation contract. Cover same-text distinct versions, an obsolete delayed PATCH, lost acknowledgment before or after commit, restart and immutable replay, cross-tab ownership, pending send and edits made after form submission. Preserve PostgreSQL authority, transactional account isolation, exact data and ordinary IndexedDB restart recovery. Make the availability trade-off explicit when a predecessor outcome remains unknown.

Deliver a recommendation and small reproducible test plan before requesting any UI-005 contract or dependency approval. This is a research task. The [current owner proposal](006-OWNER-ACCEPTANCE.md#proposed-ui-005-server-contract) remains pending and the existing contract applies meanwhile.
