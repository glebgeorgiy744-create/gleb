# GLEB-04-006 owner acceptance corrections

Product acceptance remains pending. The original owner acceptance instance was inspected before it was stopped. Its synthetic database contained two contacts and no current server drafts. The owner database and acceptance browser profile were retained. The reproductions used a separate Chromium profile and PostgreSQL volume.

| Finding | Evidence and correction |
|---|---|
| UI-001 | In the normal persistent chat and editor the journal reread was always visible. It now appears there only when a read has failed. Existing pending-operation and draft actions remain contextual. Settings can independently reread and show a count of pending changes even when the cached journal appears current. |
| UI-002 | At 320 px on the predecessor, the notification label extended 40 px into the control column. Narrow rows now put the switches on their own row. The Chromium regression checks their geometry at 320 and 390 px for all five supported scales. |
| UI-003 | Settings use plain save and recovery wording and retain the warning that photos are available only in the current browser. R-004 remains mandatory before real-data migration. |
| UI-004 | A deterministic test paused a new local edit after it captured its base and let the previous same-owner draft PATCH acknowledge before the edit's durable write. The new record had retained the earlier base and conflicted. The transaction now inherits the durable base only from the exact unconsumed predecessor. Actual cross-tab conflict handling is retained. The live diagnostic also covers editing during a draft PATCH and typing more input before a send response. |
| UI-005 | A real Chromium/PostgreSQL test saved a partial string, entered the full message and sent immediately. The partial text returned after navigation, reload and opening a second tab. The server currently preserves its draft on send, and the browser receives no proof that a different stored string is an older draft from that send. Partial restoration remains open pending approval of the contract below. |
| UI-006 | In two real browser tabs the first stale save reported a conflict, then silently updated the editor's retry revision. A second Save overwrote the winner's source field. The editor now retains the original revision until the user expressly confirms replacement. Cancel leaves the persisted contact and form intact. An intervening further revision still conflicts. Recovery uses the confirmed receipt revision rather than a newer display projection. |

## Proposed UI-005 server contract

Give each server draft write an opaque version token. Return it with the draft and its PATCH acknowledgment. The client includes an optional token on a send only when it has a confirmed acknowledgment for a draft it wrote in the same editing session. A token merely observed from another editor does not qualify.

Under the existing contact lock, atomically insert the message and consume the stored draft only if its token matches the supplied token. The operation ledger records the immutable send request and its original result, so retries repeat the receipt and do not clear a subsequently saved draft. Use a new versioned migration and preserve existing migrations. Verify partial drafts, newer cross-tab drafts, repeated identical text with distinct tokens, response loss and replay. This proposal awaits owner approval. The current correction changes neither the server contract nor draft cleanup.
