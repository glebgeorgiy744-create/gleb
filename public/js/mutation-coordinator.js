import { draftKey, draftContextMatches, migrationBlocksMutation, quarantinedDraftKey } from './recovery-store.js';

const pendingStates = new Set(['queued', 'dispatching', 'uncertain']);
const verified = entry => !!entry && !entry.migrationKey && entry.state !== 'quarantined';
const dispatchable = entry => verified(entry) && pendingStates.has(entry.state);
const preferencePending = entry => verified(entry) && (dispatchable(entry) || entry.state === 'conflicted');
const preferenceSettled = entry => ['confirmed', 'converged'].includes(entry.state);
const fieldEntries = (entries, field) => entries.filter(entry => entry.scope === 'preference' && entry.field === field)
  .sort((a, b) => b.order - a.order);
const rejectedCodes = new Set(['invalid_input', 'invalid_json', 'body_too_large', 'not_found', 'operation_conflict']);
const conflictCodes = new Set(['revision_conflict', 'draft_conflict', 'preferences_conflict']);
const paths = id => '/api/v1/contacts/' + encodeURIComponent(id);
const noApproval = () => true;
const sameValue = (preferences, entry) => (preferences[entry.field] ?? '') === entry.value;
const failure = code => Object.assign(Error(code), { code });

export async function createMutationCoordinator(store, transport, {
  lock = (key, action) => navigator.locks.request(key, action),
  notify = typeof BroadcastChannel === 'function' ? new BroadcastChannel('gleb-recovery-changes') : null,
} = {}) {
  let records = new Map();
  let editors = new Map();
  let reads = 0;
  let journalStale = false;
  const observers = new Set();
  const receiptIds = new WeakMap();
  const read = (name, key) => store.transaction([name], 'readonly', tx => tx.get(name, key));
  async function reload() {
    const generation = ++reads;
    try {
      const [entries, metadata] = await store.transaction(['mutations', 'metadata'], 'readonly', tx =>
        Promise.all([tx.all('mutations'), tx.all('metadata')]));
      if (generation === reads) {
        records = new Map(entries.map(entry => [entry.id, entry]));
        editors = new Map(metadata.filter(entry => entry?.kind === 'editor').map(entry => [entry.editor, entry.contact]));
        journalStale = false;
      }
    } catch (error) {
      if (generation === reads) journalStale = true;
      throw error;
    }
  }
  await reload();
  if (notify) notify.onmessage = event => {
    void reload().then(() => Promise.all([...observers].map(observer => observer(event.data)))).catch(() => {});
  };
  function broadcast(notice = 'changed', result) {
    try { notify?.postMessage(typeof notice === 'function' ? notice(result) : notice); }
    catch { /* The durable journal is available on the next read. */ }
  }
  async function write(names, action, notice) {
    const result = await store.transaction(names, 'readwrite', action);
    broadcast(notice, result);
    await reload().catch(() => {});
    return result;
  }
  async function allocate(tx) {
    const order = ((await tx.get('metadata', 'order')) ?? 0) + 1;
    await tx.put('metadata', 'order', order);
    return order;
  }
  function recoverable(scope) {
    return [...records.values()].filter(entry => (scope === undefined || entry.scope === scope) && dispatchable(entry));
  }
  async function execute(id, accept = noApproval) {
    return lock('gleb-intent:' + id, async () => {
      const { current, ineligible, draftBase } = await write(['mutations', 'drafts', 'metadata'], async tx => {
        const current = await tx.get('mutations', id);
        if (!current) throw failure('recovery_missing');
        if (current.state === 'confirmed') return { current };
        if (!verified(current) || await migrationBlocksMutation(tx, current)) throw failure('recovery_terminal');
        const { owner, contact, stamp } = current.context ?? {};
        if (stamp && await tx.get('drafts', quarantinedDraftKey(owner, contact, stamp))) throw failure('recovery_terminal');
        if (!dispatchable(current) || current.scope === 'preference') throw failure('recovery_terminal');
        const writingDraft = current.scope.startsWith('draft:');
        const draft = writingDraft && await eligibleDraft(tx, current);
        if (writingDraft && !draft) {
          await tx.put('mutations', id, { ...current, state: 'discarded' });
          return { current, ineligible: true };
        }
        await tx.put('mutations', id, { ...current, state: 'dispatching' });
        return { current, draftBase: draft?.base };
      });
      if (current.state === 'confirmed') {
        if (!accept(current.receipt)) throw failure('invalid_response');
        receiptIds.set(current.receipt, id);
        return current.receipt;
      }
      if (ineligible) throw failure('draft_ineligible');
      // Transport failures and receipt transaction failures are distinct. A failed
      // receipt commit leaves a dispatching record that can be replayed by ID.
      let result;
      try {
        result = await transport.execute(current);
        if (!accept(result)) throw failure('invalid_response');
      } catch (error) {
        const state = rejectedCodes.has(error.code) ? 'rejected' : conflictCodes.has(error.code) ? 'conflicted' : 'uncertain';
        await write(['mutations'], tx => tx.put('mutations', id, { ...current, state }));
        throw error;
      }
      await write(['mutations', 'drafts', 'metadata'], async tx => {
        const context = current.context;
        const cleanup = current.scope.startsWith('send:') ? 'ownership-unproven' : undefined;
        if (draftContextMatches(current)) {
          const key = draftKey(context.owner, context.contact);
          const draft = await tx.get('drafts', key);
          if (draft && !draft.migrationKey && draftContextMatches(current, draft) && !draft.consumed) {
            if (cleanup) await tx.put('drafts', key, { ...draft, consumed: true, text: '' });
            else await tx.put('drafts', key, { ...draft, synced: true, base: result.text, failed: false, conflict: false });
          } else if (current.state === 'queued' && !draft?.migrationKey && draft?.owner === context.owner && draft?.contact === context.contact &&
            draft.stamp !== context.stamp && !draft.consumed && !cleanup && draftBase !== undefined && draft.base === draftBase) {
            await tx.put('drafts', key, { ...draft, base: result.text });
          }
        }
        if (current.scope === 'create' && context?.editor) {
          await tx.put('metadata', 'editor:' + context.editor,
            { kind: 'editor', editor: context.editor, contact: result.contact });
        }
        await tx.put('mutations', id, { ...current, state: 'confirmed', receipt: result, cleanup, applied: false });
      }, { kind: 'confirmed', scope: current.scope });
      receiptIds.set(result, id);
      return result;
    });
  }
  async function eligibleDraft(tx, entry) {
    if (!draftContextMatches(entry)) return false;
    const { owner, contact } = entry.context;
    const draft = await tx.get('drafts', draftKey(owner, contact));
    return draft && !draft.migrationKey && !draft.consumed && !draft.synced && draftContextMatches(entry, draft) ? draft : undefined;
  }
  async function mutate(scope, method, path, input, context, accept) {
    const id = crypto.randomUUID();
    const entry = { id, operationId: id, scope, method, path, encoded: JSON.stringify(input),
      body: JSON.stringify({ ...input, operationId: id }), context, state: 'queued' };
    await write(['mutations', 'metadata', 'drafts'], async tx => {
      if (scope === 'create' && context?.editor && (await tx.all('mutations')).some(previous =>
        previous.scope === 'create' && previous.context?.editor === context.editor &&
        (pendingStates.has(previous.state) || previous.state === 'confirmed'))) throw failure('creation_recovery_required');
      if (scope.startsWith('send:') && context?.stamp) {
        const draft = await tx.get('drafts', draftKey(context.owner, context.contact));
        if (!draft || draft.migrationKey || !draftContextMatches(entry, draft) || draft.consumed ||
          (await tx.all('mutations')).some(previous => previous.scope.startsWith('send:') && pendingStates.has(previous.state)
            && previous.context?.owner === context.owner && previous.context?.stamp === context.stamp)) {
          throw failure('draft_already_submitted');
        }
      }
      if (scope.startsWith('draft:') && !await eligibleDraft(tx, entry)) throw failure('draft_ineligible');
      await tx.put('mutations', id, { ...entry, order: await allocate(tx) });
    });
    return execute(id, accept);
  }
  async function applied(id, receipt) {
    // New-call callers can match their validated result without embedding client IDs in HTTP responses.
    const recordId = id ?? receiptIds.get(receipt);
    if (!recordId) return;
    await write(['mutations'], async tx => {
      const current = await tx.get('mutations', recordId);
      if (verified(current) && current.state === 'confirmed') await tx.put('mutations', recordId, { ...current, applied: true });
    });
  }
  async function keepServerDraft(id) {
    await write(['mutations'], async tx => {
      const current = await tx.get('mutations', id);
      if (verified(current) && current.cleanup === 'ownership-unproven') {
        await tx.put('mutations', id, { ...current, cleanup: 'preserved' });
      }
    });
  }
  async function bindEditor(editor, contact) {
    if (!editor) return;
    await write(['metadata'],
      tx => tx.put('metadata', 'editor:' + editor, { kind: 'editor', editor, contact }));
  }

  const preferenceEntries = () => [...records.values()].filter(entry => entry.scope === 'preference' &&
    preferencePending(entry)).sort((a, b) => a.order - b.order);
  async function enqueuePreferences(values, baseline, captured = {}) {
    const group = crypto.randomUUID();
    return write(['mutations', 'metadata'], async tx => {
      const result = [];
      const records = await tx.all('mutations');
      for (const [field, value] of Object.entries(values)) {
        const intent = captured[field];
        const ordered = fieldEntries(records, field);
        const settled = ordered.find(preferenceSettled);
        let previous;
        for (const candidate of ordered) {
          if (settled && candidate.order <= settled.order) break;
          if (preferencePending(candidate) && !await migrationBlocksMutation(tx, candidate)) {
            previous = candidate;
            break;
          }
        }
        const entry = { id: intent?.id ?? crypto.randomUUID(), scope: 'preference', field, group, state: 'queued',
          order: await allocate(tx), value, expected: baseline[field] ?? '', dependency: previous?.id };
        await tx.put('mutations', entry.id, entry);
        result.push(entry);
      }
      return result;
    });
  }
  async function finishPreference(entry, state, receipt) {
    return write(['mutations', 'metadata'], async tx => {
      const current = await tx.get('mutations', entry.id);
      if (!preferencePending(current) || await migrationBlocksMutation(tx, current) || current.state !== entry.state) {
        return { state: current?.state ?? 'not_enqueued', field: entry.field };
      }
      await tx.put('mutations', entry.id, { ...entry, state, receipt });
      return { state, field: entry.field, receipt };
    },
      ['confirmed', 'converged'].includes(state) ? { kind: 'confirmed', scope: 'preference' } : 'changed');
  }
  async function processPreference(id, decision, observed) {
    const selected = await read('mutations', id);
    if (!selected || selected.scope !== 'preference') return { state: 'not_enqueued' };
    return lock('gleb-preference:' + selected.field, async () => {
      const { dispatch, outcome } = await write(['mutations', 'metadata'], async tx => {
        const entry = await tx.get('mutations', id);
        if (!preferencePending(entry) || entry.field !== selected.field || await migrationBlocksMutation(tx, entry)) {
          return { outcome: { state: entry?.state ?? 'not_enqueued', field: selected.field } };
        }
        const ordered = fieldEntries(await tx.all('mutations'), entry.field);
        const settled = ordered.find(preferenceSettled);
        async function complete(state, changes = {}) {
          const outcome = { ...entry, ...changes, state };
          await tx.put('mutations', id, outcome);
          return { outcome };
        }
        if (settled && settled.order > entry.order) return complete('superseded');
        if (decision === 'discard') return complete('discarded', { discardedFrom: entry.state });
        for (const other of ordered) {
          if (other.order < entry.order && preferencePending(other) && (!settled || other.order > settled.order) &&
            !await migrationBlocksMutation(tx, other)) return { outcome: entry };
        }
        if (entry.state !== 'queued' && observed && sameValue(observed, entry)) {
          return complete('converged', { receipt: { [entry.field]: entry.value } });
        }
        if (!decision && entry.state !== 'queued') return { outcome: entry };
        // An explicit replacement takes the selected intention's ordering slot.
        // Subsequent intentions still depend on that slot and its outcome.
        if (decision === 'replace') {
          const next = { ...entry, id: crypto.randomUUID(), dependency: undefined,
            expected: observed[entry.field] ?? '', state: 'dispatching' };
          await tx.put('mutations', entry.id, { ...entry, state: 'discarded', replacedBy: next.id });
          await tx.put('mutations', next.id, next);
          return { dispatch: next };
        }
        let expected = entry.expected;
        const visited = new Set([entry.id]);
        for (let id = entry.dependency; id;) {
          if (visited.has(id)) return { outcome: entry };
          visited.add(id);
          const dependency = await tx.get('mutations', id);
          if (!verified(dependency) || dependency.scope !== 'preference' || dependency.field !== entry.field ||
            await migrationBlocksMutation(tx, dependency)) return { outcome: entry };
          if (dependency.replacedBy) { id = dependency.replacedBy; continue; }
          if (['confirmed', 'converged'].includes(dependency.state)) {
            expected = dependency.value;
            break;
          }
          if (!['rejected', 'discarded', 'superseded'].includes(dependency.state)) return { outcome: entry };
          expected = dependency.expected;
          id = dependency.dependency;
        }
        const next = { ...entry, expected, derivedFrom: entry.dependency ?? entry.derivedFrom,
          dependency: undefined, state: 'dispatching' };
        await tx.put('mutations', entry.id, next);
        return { dispatch: next };
      }, result => result.outcome?.state === 'converged' ? { kind: 'confirmed', scope: 'preference' } : 'changed');
      if (!dispatch) return outcome;
      let result;
      try {
        result = await transport.putPreferences({ [dispatch.field]: dispatch.expected }, { [dispatch.field]: dispatch.value });
        if (!sameValue(result.preferences, dispatch)) throw failure('invalid_response');
      } catch (error) {
        if (rejectedCodes.has(error.code)) return finishPreference(dispatch, 'rejected');
        try {
          const observed = (await transport.preferences()).preferences;
          if (sameValue(observed, dispatch)) return finishPreference(dispatch, 'converged', { [dispatch.field]: dispatch.value });
        } catch { /* Keep the uncertain record. */ }
        return finishPreference(dispatch, conflictCodes.has(error.code) ? 'conflicted' : 'uncertain');
      }
      return finishPreference(dispatch, 'confirmed', { [dispatch.field]: dispatch.value });
    });
  }
  return {
    ...transport, reload, recoverable, applied, keepServerDraft, preferenceEntries, enqueuePreferences, processPreference,
    invalidate: broadcast,
    journalIsStale: () => journalStale,
    preferenceOutcome: id => read('mutations', id),
    subscribe(observer) { observers.add(observer); return () => observers.delete(observer); },
    retry: (entry, accept) => execute(entry.id, accept),
    pending: scope => recoverable(scope)[0],
    unapplied: scope => [...records.values()].filter(entry =>
      verified(entry) && entry.scope === scope && entry.state === 'confirmed' && !entry.applied),
    serverDraftsToReview: contact => [...records.values()].filter(entry =>
      verified(entry) && entry.cleanup === 'ownership-unproven' && entry.scope === 'send:' + contact && entry.context?.stamp),
    preservedDraftText: (contact, text) => !!text && [...records.values()].some(entry =>
      verified(entry) && entry.state === 'confirmed' && entry.scope === 'send:' + contact &&
      [entry.context?.draftText, entry.receipt?.message?.text].includes(text)),
    recoveredCreation: editor => editors.get(editor),
    bindEditor,
    creationsToRecover: () => [...records.values()].filter(entry => entry.scope === 'create' &&
      verified(entry) && entry.state === 'confirmed' && !entry.applied),
    send: (id, text, context, accept) => mutate('send:' + id, 'POST', paths(id) + '/messages', { text }, context, accept),
    edit: (id, input) => mutate('edit:' + id, 'PATCH', paths(id), input),
    create: (id, input, editor) => mutate('create', 'POST', paths(id), input, { editor }),
    draft: (id, input, owner, stamp) => mutate('draft:' + id + ':' + owner, 'PATCH', paths(id) + '/draft',
      input, { owner, stamp, contact: id }),
  };
}
