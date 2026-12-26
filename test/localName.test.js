import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerFor, askFor, readPacket } from '../server/localName.js';
import { isSameNetwork } from '../server/network.js';

const NAME = 'qnahut.local';
const AAAA = 28;

test('a question for the name can be read back', () => {
  const { isAnswer, questions } = readPacket(askFor(NAME));
  assert.equal(isAnswer, false);
  assert.deepEqual(questions, [{ name: NAME, type: 1, wantsDirect: false }]);
});

test('the answer says where the quiz is', () => {
  const { isAnswer, questions, addresses } = readPacket(answerFor(NAME, '192.168.1.20'));
  assert.ok(isAnswer);
  assert.deepEqual(questions, []);
  assert.deepEqual(addresses, [{ name: NAME, address: '192.168.1.20', lifetime: 120 }]);
});

test('a plain DNS client gets its number and question back, for a short time', () => {
  const answer = readPacket(answerFor(NAME, '10.0.0.5', { legacy: { id: 77 } }));
  assert.equal(answer.id, 77);
  assert.equal(answer.questions[0].name, NAME);
  assert.equal(answer.addresses[0].lifetime, 10);
});

test('asked for an IPv6 address, it answers without one', () => {
  const { isAnswer, addresses } = readPacket(answerFor(NAME, '10.0.0.5', { type: AAAA }));
  assert.ok(isAnswer);
  assert.deepEqual(addresses, []);
});

test('reads shortened names, and refuses packets that make no sense', () => {
  // The second question points back to the name in the first one.
  const first = askFor('QNAHUT.local');
  const packet = Buffer.concat([first, Buffer.from([0xc0, 12, 0, 1, 0x80, 1])]);
  packet.writeUInt16BE(2, 4);
  const { questions } = readPacket(packet);
  assert.deepEqual(questions[1], { name: NAME, type: 1, wantsDirect: true });

  const endless = Buffer.concat([first.subarray(0, 12), Buffer.from([0xc0, 12, 0, 1, 0, 1])]);
  assert.throws(() => readPacket(endless));
  assert.throws(() => readPacket(first.subarray(0, 15)));
});

test('knows which addresses share a network', () => {
  assert.ok(isSameNetwork('192.168.1.20', '192.168.1.55', '255.255.255.0'));
  assert.ok(!isSameNetwork('192.168.1.20', '192.168.2.55', '255.255.255.0'));
});
