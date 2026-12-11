// Presentation policy for field intentions owned by the durable coordinator.
export function createPreferenceSync(coordinator, publish) {
  let status = 'idle';
  let observation = 0;
  let projectionUnconfirmed = false;
  const pending = () => coordinator.preferenceEntries();
  const capture = () => pending().map(entry => entry.id);
  async function observe() {
    const request = ++observation;
    try {
      const { preferences } = await coordinator.preferences();
      if (request === observation) {
        projectionUnconfirmed = false;
        publish(preferences, true);
      }
      return preferences;
    } catch (error) {
      if (request === observation) projectionUnconfirmed = true;
      throw error;
    }
  }
  function report(results) {
    if (!results.length) return true;
    const applied = results.filter(result => ['confirmed', 'converged'].includes(result.state));
    const states = results.map(result => result.state);
    if (applied.length && applied.length !== results.length) status = 'partial';
    else status = ['conflicted', 'uncertain', 'dispatching', 'queued', 'rejected', 'not_enqueued', 'superseded', 'discarded', 'converged']
      .find(state => states.includes(state)) ?? 'confirmed';
    return applied.length === results.length;
  }
  async function act(id, decision, observed) {
    const result = await coordinator.processPreference(id, decision, observed);
    if (result.receipt && ['confirmed', 'converged'].includes(result.state)) {
      await observe().catch(() => {});
    }
    return result;
  }
  async function submitResult(values, baseline) {
    let entries;
    try { entries = await coordinator.enqueuePreferences(values, baseline); }
    catch {
      status = 'not_enqueued';
      return { saved: false, status, fields: Object.keys(values).map(field => ({ field, state: status })) };
    }
    const fields = await Promise.all(entries.map(async entry => {
      let result;
      try { result = await act(entry.id); }
      catch {
        // Enqueue committed. Keep that identity when subsequent processing fails.
        try { result = await coordinator.preferenceOutcome(entry.id); } catch { /* Retry from the journal. */ }
        result ??= { state: 'dispatching' };
      }
      return { state: result.state === 'not_enqueued' ? 'dispatching' : result.state, field: entry.field, id: entry.id };
    }));
    const saved = report(fields);
    return { saved, status, fields };
  }
  async function refresh() {
    await coordinator.reload();
    const ids = capture();
    const observed = await observe();
    report(await Promise.all(ids.map(id => act(id, undefined, observed))));
    return { unresolved: pending().length > 0 };
  }
  async function resolve(ids, useSaved) {
    const chosen = [...ids];
    if (!useSaved) {
      report(await Promise.all(chosen.map(id => act(id, 'discard'))));
      await observe().catch(() => {});
      return true;
    }
    const observed = await observe();
    const results = [];
    for (const id of chosen) {
      const result = await act(id, 'replace', observed);
      results.push(result);
      if (result.receipt) Object.assign(observed, result.receipt);
    }
    return report(results);
  }
  return { submit: async (...args) => (await submitResult(...args)).saved,
    submitResult, refresh, resolve, observe, capture, pending, status: () => projectionUnconfirmed ? 'projection_unconfirmed' : status };
}
