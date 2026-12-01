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
