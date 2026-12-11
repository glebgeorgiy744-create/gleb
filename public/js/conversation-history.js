import { mergeConfirmedMessages } from './messages.js';

function addRange(ranges, start, end) {
  const intervals = [...ranges, [start, end]].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of intervals) {
    const last = merged.at(-1);
    if (last && last[1] + 1 >= range[0]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  return merged;
}

export function createConversationHistory() {
  let messages = [];
  let coverage = [];
  let highest = 0;
  let preview;
  let initialized = false;
  let olderCursor;
  let oldestPage = Infinity;
  let exhausted = false;
  let observedEmpty = false;
  const fetches = new Map();
  function observe(message) {
    if (!message) return;
    // Validate summaries and receipts that overlap the verified rows as well
    // as observations that share the same sequence.
    mergeConfirmedMessages(messages, [message]);
    if (preview) mergeConfirmedMessages([preview], [message]);
    highest = Math.max(highest, message.sequence);
    if (!preview || message.sequence > preview.sequence) preview = message;
  }
  function page(result, before = null) {
    const incoming = result.messages;
    const first = incoming[0]?.sequence;
    if ((result.before === null ? first !== undefined && first !== 1
      : incoming.length !== 50 || result.before !== first || first <= 1) ||
      (before !== null && incoming.at(-1)?.sequence !== before - 1)) {
      throw Error('Inconsistent conversation cursor');
    }
    const merged = mergeConfirmedMessages(messages, incoming);
    if (preview) mergeConfirmedMessages(merged, [preview]);
    for (let i = 1; i < incoming.length; i++) {
      if (incoming[i].sequence !== incoming[i - 1].sequence + 1) throw Error('Noncontiguous conversation page');
    }
    // An empty page is known empty through zero unless a newer observation
    // already proved there is additional history.
    initialized = true;
    messages = merged;
    if (!incoming.length) {
      if (oldestPage === Infinity && result.before === null) { exhausted = true; observedEmpty = true; }
      return;
    }
    const last = incoming.at(-1).sequence;
    coverage = addRange(coverage, first, last);
    if (first < oldestPage) {
      oldestPage = first;
      olderCursor = result.before;
      exhausted = result.before === null;
    }
    observe(incoming.at(-1));
  }
  function acknowledge(message) {
    observe(message);
    messages = mergeConfirmedMessages(messages, [message]);
    // A validated receipt establishes this sequence only.
    coverage = addRange(coverage, message.sequence, message.sequence);
  }
  function gap() {
    if (!initialized || !highest) return false;
    if (!coverage.length) return true;
    const floor = !observedEmpty && Number.isFinite(oldestPage) ? Math.min(oldestPage, coverage[0][0]) : 1;
    return !coverage.some(([start, end]) => start <= floor && end >= highest);
  }
  return { page, observe, acknowledge, fetches, gap,
    validate: message => { mergeConfirmedMessages(messages, [message]); if (preview) mergeConfirmedMessages([preview], [message]); },
    get messages() { return messages; },
    get preview() { return preview; },
    get cursor() { return olderCursor; },
    get exhausted() { return exhausted; },
    get initialized() { return initialized; },
    get highest() { return highest; },
    get coverage() { return coverage.map(range => [...range]); },
  };
}
