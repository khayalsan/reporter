import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressScope, countEndpoints, endpointAddress, endpointKey, filterEndpoints, sortEndpoints } from '../src/ports.ts';

const rows = [
  { port: 8080, protocol: 'TCP', address: '127.0.0.1', owners: [{ pid: 130, name: 'node' }, { pid: 301, name: 'Vite' }] },
  { port: 8080, protocol: 'TCP', address: '::1', owners: [{ pid: 777, name: null }] },
  { port: 8080, protocol: 'UDP', address: '127.0.0.1', owners: [] },
];

test('filters by protocol and any owner, case-insensitively', () => {
  assert.deepEqual(filterEndpoints(rows, 'TCP', '  vItE  301  '), [rows[0]]);
  assert.deepEqual(filterEndpoints(rows, 'UDP', 'vite'), []);
});

test('finds IPv6 and matches PIDs even if the name is unknown', () => {
  assert.deepEqual(filterEndpoints(rows, 'all', '::1 777'), [rows[1]]);
});

test('keeps ownerless endpoints visible', () => {
  assert.deepEqual(filterEndpoints(rows, 'UDP', '8080'), [rows[2]]);
  assert.deepEqual(filterEndpoints(rows, 'all', ' '), rows);
});

test('counts and keys distinguish protocols and addresses', () => {
  assert.deepEqual(countEndpoints(rows), { all: 3, TCP: 2, UDP: 1 });
  assert.equal(new Set(rows.map(endpointKey)).size, 3);
});

test('sorts numerically by port without mutating the input', () => {
  const input = [{ ...rows[0], port: 8080 }, { ...rows[1], port: 80 }, { ...rows[2], port: 443 }];
  assert.deepEqual(sortEndpoints(input, { column: 'port', direction: 'ascending' }).map(row => row.port), [80, 443, 8080]);
  assert.deepEqual(sortEndpoints(input, { column: 'port', direction: 'descending' }).map(row => row.port), [8080, 443, 80]);
  assert.deepEqual(input.map(row => row.port), [8080, 80, 443]);
});

test('sorts known process names ahead of unknown and ownerless endpoints', () => {
  for (const direction of ['ascending', 'descending']) {
    const sorted = sortEndpoints([rows[2], rows[1], rows[0]], { column: 'process', direction });
    assert.equal(sorted[0], rows[0]);
    assert.equal(sorted.length, 3);
  }
});

test('formats complete socket addresses and identifies bind scope', () => {
  assert.equal(endpointAddress(rows[0]), '127.0.0.1:8080');
  assert.equal(endpointAddress(rows[1]), '[::1]:8080');
  assert.equal(addressScope('::'), 'All interfaces');
  assert.equal(addressScope('0.0.0.0'), 'All interfaces');
  assert.equal(addressScope('::1'), 'Loopback');
  assert.equal(addressScope('127.0.0.2'), 'Loopback');
  assert.equal(addressScope('192.0.2.4'), 'Specific interface');
});
