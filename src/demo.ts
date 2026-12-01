import type { Endpoint } from './ports.ts';

export const demoEndpoints: Endpoint[] = [
  { port: 3000, protocol: 'TCP', address: '127.0.0.1', owners: [{ name: 'node', pid: 8421 }] },
  { port: 4173, protocol: 'TCP', address: '127.0.0.1', owners: [{ name: 'vite', pid: 8490 }] },
  { port: 5173, protocol: 'TCP', address: '::1', owners: [{ name: 'node', pid: 8772 }] },
  { port: 5353, protocol: 'UDP', address: '0.0.0.0', owners: [{ name: 'mDNSResponder', pid: 311 }] },
  { port: 5432, protocol: 'TCP', address: '127.0.0.1', owners: [{ name: 'postgres', pid: 722 }] },
  { port: 6379, protocol: 'TCP', address: '127.0.0.1', owners: [{ name: 'redis-server', pid: 741 }] },
  { port: 8080, protocol: 'TCP', address: '0.0.0.0', owners: [{ name: 'caddy', pid: 1530 }, { name: 'caddy', pid: 1532 }] },
  { port: 9000, protocol: 'UDP', address: '::', owners: [] },
];

// Explicitly labeled browser-only data for inspecting dense and long-result layouts.
export const longDemoEndpoints: Endpoint[] = [
  ...demoEndpoints,
  { port: 49152, protocol: 'TCP', address: 'fe80::a92f:47ff:fe12:bd08%en0', owners: [{ name: 'a-very-long-background-process-name', pid: 12048 }] },
  { port: 49153, protocol: 'UDP', address: '2001:db8:85a3::8a2e:370:7334', owners: [{ name: null, pid: 12049 }] },
  ...Array.from({ length: 28 }, (_, index): Endpoint => ({
    port: 10000 + index * 37,
    protocol: index % 4 === 0 ? 'UDP' : 'TCP',
    address: index % 3 === 0 ? '::1' : index % 3 === 1 ? '127.0.0.1' : '0.0.0.0',
    owners: index % 7 === 0 ? [] : [{ name: ['node', 'postgres', 'docker-proxy', 'python3'][index % 4], pid: 2000 + index }],
  })),
];
