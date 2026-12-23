import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isThisMachine, localHostAddress } from '../server/network.js';

const ipv4 = (address) => [{ family: 'IPv4', internal: false, address }];

test('prefers the Wi-Fi address over virtual adapters', () => {
  const interfaces = {
    'vEthernet (WSL)': ipv4('172.20.0.1'),
    'VirtualBox Host-Only': ipv4('192.168.56.1'),
    'Wi-Fi': ipv4('192.168.1.20'),
  };
  assert.equal(localHostAddress(interfaces), '192.168.1.20');
});

test('recognises requests from this computer', () => {
  const interfaces = { 'Wi-Fi': ipv4('192.168.1.20') };
  assert.ok(isThisMachine('::ffff:127.0.0.1', interfaces));
  assert.ok(isThisMachine('192.168.1.20', interfaces));
  assert.ok(!isThisMachine('192.168.1.55', interfaces));
});
