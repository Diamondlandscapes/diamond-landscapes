// node scripts/calls-search.test.mjs
// Calls search matches the same helpers the manager Calls screen runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'scripts', 'calls-search.js'), 'utf8');
const context = {
  Object, Date, String, Number, Array, JSON, isFinite, parseInt
};
vm.createContext(context);
vm.runInContext(source, context, { filename: 'scripts/calls-search.js' });

function call(extra) {
  return Object.assign({
    id: 'CA_test',
    callSid: 'CA_test',
    from: '+15555550103',
    callerName: 'Jordan Example',
    startedAt: '2026-11-11T16:59:00.000Z',
    endedAt: '2026-11-11T17:00:00.000Z',
    durationSec: 78,
    kind: 'message',
    reason: null,
    message: 'Gate code is 0000 at 200 Example Blvd. Please use the side path next visit.',
    summary: 'Caller left a gate-code message for the next visit. No callback was requested.',
    transcript: [
      { role: 'ara', text: 'Diamond Landscapes, this is Ara. I can take a message.' },
      { role: 'caller', text: 'Please tell the crew the gate code is 0000 and to use the side path.' }
    ],
    status: 'new',
    source: 'ara',
    note: ''
  }, extra);
}

test('empty query matches every call', function() {
  assert.equal(context._callMatchesSearch(call(), ''), true);
  assert.equal(context._callMatchesSearch(call(), '   '), true);
});

test('matches caller name, formatted phone, and digit-only phone', function() {
  const c = call();
  assert.equal(context._callMatchesSearch(c, 'jordan'), true);
  assert.equal(context._callMatchesSearch(c, '(555) 555-0103'), true);
  assert.equal(context._callMatchesSearch(c, '5550103'), true);
  assert.equal(context._callMatchesSearch(c, '555-0103'), true);
  assert.equal(context._callMatchesSearch(c, 'Riley'), false);
});

test('matches message, summary, transcript, reason, note, and address text', function() {
  const c = call({
    reason: 'Hedge blocking the driveway at 100 Example Lane.',
    note: 'Called back about billing.',
    summary: 'Riley Example asked for a callback about the front walk.'
  });
  assert.equal(context._callMatchesSearch(c, 'gate code'), true);
  assert.equal(context._callMatchesSearch(c, 'side path'), true);
  assert.equal(context._callMatchesSearch(c, 'front walk'), true);
  assert.equal(context._callMatchesSearch(c, '100 Example Lane'), true);
  assert.equal(context._callMatchesSearch(c, 'billing'), true);
  assert.equal(context._callMatchesSearch(c, 'irrigation'), false);
});

test('matches kind, status, outcome, answers, and follow-up', function() {
  const outbound = call({
    callerName: 'Harbor Example HOA',
    from: '+15555550177',
    kind: 'outbound',
    direction: 'outbound',
    outcome: 'voicemail',
    message: null,
    summary: 'Ara called Harbor Example HOA and left a voicemail about the irrigation timer.',
    answers: [
      { question: 'Who is the property manager?', answer: 'No one picked up.' },
      'Gate code was not confirmed.'
    ],
    followUp: 'Try again Tuesday morning.',
    transcript: [],
    status: 'new'
  });
  assert.equal(context._callMatchesSearch(outbound, 'outbound'), true);
  assert.equal(context._callMatchesSearch(outbound, 'voicemail'), true);
  assert.equal(context._callMatchesSearch(outbound, 'irrigation timer'), true);
  assert.equal(context._callMatchesSearch(outbound, 'property manager'), true);
  assert.equal(context._callMatchesSearch(outbound, 'Tuesday'), true);
  assert.equal(context._callMatchesSearch(outbound, 'handled'), false);

  const handled = call({
    callerName: 'Pat Example',
    status: 'handled',
    handledBy: 'manager@example.com',
    handledReason: 'no message',
    note: 'Called back. They only had a billing question.',
    kind: 'callback',
    reason: 'Question about last month\'s invoice for Example Property.'
  });
  assert.equal(context._callMatchesSearch(handled, 'handled'), true);
  assert.equal(context._callMatchesSearch(handled, 'callback'), true);
  assert.equal(context._callMatchesSearch(handled, 'invoice'), true);
  assert.equal(context._callMatchesSearch(handled, 'no message'), true);
});

test('all tokens must match, including mixed name and address words', function() {
  const c = call({
    callerName: 'Riley Example',
    reason: 'Wants a return call about the front walk at 200 Example Blvd.'
  });
  assert.equal(context._callMatchesSearch(c, 'riley walk'), true);
  assert.equal(context._callMatchesSearch(c, 'riley irrigation'), false);
});

test('search composes with a New-queue subset', function() {
  const open = call({ id: 'open', callerName: 'Jordan Example', status: 'new' });
  const handled = call({
    id: 'handled',
    callerName: 'Pat Example',
    status: 'handled',
    note: 'Called back. They only had a billing question.'
  });
  const newQueue = [open, handled].filter(function(c) { return c.status !== 'handled'; });
  const hits = newQueue.filter(function(c) { return context._callMatchesSearch(c, 'billing'); });
  assert.equal(hits.length, 0);
  const allHits = [open, handled].filter(function(c) { return context._callMatchesSearch(c, 'billing'); });
  assert.equal(allHits.length, 1);
  assert.equal(allHits[0].id, 'handled');
});

test('match count text reports an active filter', function() {
  assert.equal(context.callsSearchMetaText(2, 4, '', 'new'), '');
  assert.equal(context.callsSearchMetaText(2, 4, 'jordan', 'new'), '2 of 4 new calls match');
  assert.equal(context.callsSearchMetaText(0, 4, 'zzz', 'all'), 'No matches in calls');
  assert.equal(context.callsSearchMetaText(1, 1, 'pat', 'all'), '1 call matches');
});

test('Calls screen wires search after the New / All filter and keeps manager guard', function() {
  const ui = fs.readFileSync(path.join(root, 'scripts', 'requests-ui.js'), 'utf8');
  assert.match(ui, /function renderReceptionistCalls\(\) \{\s*if \(state\.role !== 'manager'\) return;/);
  assert.match(ui, /ensureCallsSearchBar\(\)/);
  assert.match(ui, /var filtered = _callsFilter === 'all' \? all : all\.filter\(function\(c\) \{ return _callIsOpenQueue\(c\); \}\)/);
  assert.match(ui, /_callMatchesSearch\(c, searchQ\)/);
  assert.match(ui, /updateCallsSearchMeta\(searched\.length, filtered\.length, _callsFilter\)/);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const searchAt = html.indexOf('scripts/calls-search.js');
  const uiAt = html.indexOf('scripts/requests-ui.js');
  assert.ok(searchAt !== -1 && uiAt !== -1 && searchAt < uiAt);
});
