export type Protocol = 'TCP' | 'UDP';
export type Filter = 'all' | Protocol;

export interface Endpoint {
  port: number;
  protocol: Protocol;
  address: string;
  owners: { pid: number; name: string | null }[];
}

export function filterEndpoints(rows: Endpoint[], filter: Filter, search: string) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (filter !== 'all' && filter !== row.protocol) return false;
    const fields = [
      row.port, row.protocol, row.address, ...row.owners.flatMap(({ pid, name }) => [pid, name ?? '']),
    ].join(' ').toLowerCase();
    return terms.every((term) => fields.includes(term));
  });
}

export function endpointKey({ protocol, address, port }: Endpoint) {
  return `${protocol}/${address}/${port}`;
}

export function countEndpoints(rows: Endpoint[]) {
  const tcp = rows.filter(({ protocol }) => protocol === 'TCP').length;
  return { all: rows.length, TCP: tcp, UDP: rows.length - tcp };
}

export type SortColumn = 'port' | 'protocol' | 'address' | 'process';
export type Sort = { column: SortColumn; direction: 'ascending' | 'descending' };

const textOrder = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export function sortEndpoints(rows: Endpoint[], { column, direction }: Sort) {
  function compare(a: Endpoint, b: Endpoint) {
    if (column === 'port') return a.port - b.port;
    if (column === 'process') return textOrder.compare(a.owners[0]?.name ?? '', b.owners[0]?.name ?? '');
    return textOrder.compare(a[column], b[column]);
  }

  return [...rows].sort((a, b) => {
    if (column === 'process') {
      const missing = Number(!a.owners[0]?.name) - Number(!b.owners[0]?.name);
      if (missing) return missing;
    }
    return (direction === 'ascending' ? 1 : -1) * compare(a, b)
      || a.port - b.port
      || textOrder.compare(a.protocol, b.protocol)
      || textOrder.compare(a.address, b.address);
  });
}

export function endpointAddress({ address, port }: Endpoint) {
  return address.includes(':') ? `[${address}]:${port}` : `${address}:${port}`;
}

export function addressScope(address: string) {
  if (address === '0.0.0.0' || address === '::') return 'All interfaces';
  if (address === '::1' || address.startsWith('127.')) return 'Loopback';
  return 'Specific interface';
}
