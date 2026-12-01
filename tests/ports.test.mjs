import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countEndpoints, endpointKey, filterEndpoints } from '../src/ports.ts';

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
