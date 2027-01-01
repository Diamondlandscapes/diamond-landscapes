// node scripts/call-callback.test.mjs
// Callback numbers are read from the call summary / message / reason text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'scripts', 'requests-ui.js'), 'utf8');

function extract(name) {
  const start = source.indexOf('function ' + name);
  assert.notEqual(start, -1, name + ' is defined');
  let i = source.indexOf('{', start);
  let depth = 0;
  for (; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error('unclosed ' + name);
}

const context = { String, Array };
vm.createContext(context);
vm.runInContext(
  [
    extract('_callDigits10'),
    extract('_callFindPhones'),
    extract('_callCallbackDigits'),
    extract('_callPhoneDisplay'),
    extract('_callTelHref')
  ].join('\n'),
  context
);

test('reads a callback number that differs from caller ID', () => {
  const digits = context._callCallbackDigits({
    from: '+15555550188',
    summary: 'Kim Example called about a vendor account. Best callback number is 555-010-8899.',
    message: 'Call back at 555-010-8899.',
    reason: null
  });
  assert.equal(digits, '5550108899');
  assert.equal(context._callPhoneDisplay(digits), '(555) 010-8899');
  assert.equal(context._callTelHref(digits), '+15550108899');
});

test('ignores the caller ID when it is the only number in the notes', () => {
  const digits = context._callCallbackDigits({
    from: '+15555550103',
    summary: 'Caller left a gate-code message. No callback was requested.',
    message: 'Gate code is 0000 at 200 Example Blvd.',
    reason: null
  });
  assert.equal(digits, '');
});

test('picks an alternate callback written in the reason', () => {
  const digits = context._callCallbackDigits({
    from: '+15555550101',
    summary: null,
    message: null,
    reason: 'URGENT — hedge blocking the driveway. Alternate callback (555) 555-0199.'
  });
  assert.equal(digits, '5555550199');
});
