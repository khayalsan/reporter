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
