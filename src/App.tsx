import { invoke, isTauri } from '@tauri-apps/api/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { demoEndpoints } from './demo';
import {
  addressScope, countEndpoints, endpointAddress, endpointKey, filterEndpoints, sortEndpoints,
  type Endpoint, type Filter, type Sort, type SortColumn,
} from './ports';
import reporterMark from './reporter.svg';
import './App.css';

const native = isTauri();
const demo = !native && new URLSearchParams(location.search).get('demo') === '1';
const available = native || demo;

const paths = {
  all: <><rect x="3.5" y="4" width="17" height="16" rx="2" /><path d="M3.5 9.5h17M3.5 14.5h17M8 7h.01M8 12h.01M8 17h.01" /></>,
  TCP: <path d="M4 8h15m-3-3 3 3-3 3m4 5H5m3-3-3 3 3 3" />,
  UDP: <path d="M4 12h15m-4-4 4 4-4 4" />,
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" /></>,
  refresh: <path d="M19 9a7 7 0 0 0-12-3L4 9m0-5v5h5m-4 6a7 7 0 0 0 12 3l3-3m0 5v-5h-5" />,
  close: <path d="m7 7 10 10M17 7 7 17" />,
  chevron: <path d="m10 6 6 6-6 6" />,
  sort: <path d="M12 19V5m-5 5 5-5 5 5" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  detail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M14 5v14M7 10h3m-3 4h3m7-4h1m-1 4h1" /></>,
  warning: <><circle cx="12" cy="12" r="8" /><path d="M12 8v5m0 3h.01" /></>,
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const filters = [
  { value: 'all', label: 'All ports' },
  { value: 'TCP', label: 'TCP listeners' },
  { value: 'UDP', label: 'UDP endpoints' },
] satisfies { value: Filter; label: string }[];

const columns = [
  { key: 'port', label: 'Port' },
  { key: 'protocol', label: 'Protocol' },
  { key: 'address', label: 'Local address' },
  { key: 'process', label: 'Process' },
] satisfies { key: SortColumn; label: string }[];

function Inspector({ endpoint, heading, onDismiss }: {
  endpoint: Endpoint | undefined; heading: React.RefObject<HTMLHeadingElement | null>; onDismiss: () => void;
}) {
  const [copy, setCopy] = useState<'idle' | 'done' | 'manual'>('idle');
  const value = useRef<HTMLInputElement>(null);
  if (!endpoint) return <aside className="inspector idle" aria-label="Endpoint details">
    <div className="inspector-top"><Icon name="detail" /> Endpoint details</div>
    <div className="inspector-empty">
      <span className="empty-symbol"><Icon name="detail" /></span>
      <h2>Select a port</h2>
      <p>See its full address and the processes using it.</p>
    </div>
  </aside>;

  const socket = endpointAddress(endpoint);
  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(socket);
      setCopy('done');
    } catch {
      value.current?.focus();
      value.current?.select();
      setCopy('manual');
    }
  }

  return <aside className="inspector" id="endpoint-details" aria-labelledby="inspector-heading">
    <div className="inspector-top">
      <span><Icon name="detail" /> Endpoint details</span>
      <button type="button" className="icon-button" aria-label="Close details" onClick={onDismiss}><Icon name="close" /></button>
    </div>
    <div className="inspector-content">
      <div className="endpoint-title">
        <h2 id="inspector-heading" ref={heading} tabIndex={-1}>{endpoint.port}</h2>
        <span className={`protocol ${endpoint.protocol.toLowerCase()}`}>{endpoint.protocol}</span>
      </div>
      <p className="endpoint-kind">{endpoint.protocol === 'TCP' ? 'Listening socket' : 'Bound socket'}</p>
      <dl className="metadata">
        <div>
          <dt><label htmlFor="endpoint-address">Socket address</label></dt>
          <dd className="address-control">
            <input id="endpoint-address" ref={value} readOnly value={socket} spellCheck={false} />
            <button type="button" className="icon-button" onClick={() => void copyAddress()} aria-label="Copy socket address" title="Copy socket address"><Icon name="copy" /></button>
          </dd>
          <dd className="copy-feedback" aria-live="polite">{copy === 'done' ? 'Copied to clipboard' : copy === 'manual' ? 'Clipboard unavailable. Copy the selected address.' : ''}</dd>
        </div>
        <div>
          <dt>Binding</dt>
          <dd>{addressScope(endpoint.address)}</dd>
        </div>
      </dl>
      <section className="owner-section" aria-labelledby="owners-heading">
        <h3 id="owners-heading">{endpoint.owners.length === 1 ? 'Owning process' : 'Owning processes'}</h3>
        {endpoint.owners.length > 0 ? <ul>
          {endpoint.owners.map(({ name, pid }) => <li key={pid}><strong>{name ?? 'Unknown process'}</strong><span className="mono">PID {pid}</span></li>)}
        </ul> : <p>No owner was reported by the operating system.</p>}
      </section>
    </div>
  </aside>;
}

export default function App() {
  const [rows, setRows] = useState<Endpoint[]>(demo ? demoEndpoints : []);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>({ column: 'port', direction: 'ascending' });
  const [selectedKey, setSelectedKey] = useState<string>();
  const [updated, setUpdated] = useState<Date>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(native);
  const [live, setLive] = useState(false);
  const inFlight = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const tableFrame = useRef<HTMLDivElement>(null);
  const inspectorHeading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  const refresh = useCallback(async () => {
    if (!available || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const snapshot = native ? await invoke<Endpoint[]>('list_endpoints') : demoEndpoints;
      setRows(snapshot);
      setSelectedKey(previous => previous && snapshot.some(row => endpointKey(row) === previous) ? previous : undefined);
      setUpdated(new Date());
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    tableFrame.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [filter, query, sort]);
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [live, refresh]);

  function dismissDetails() {
    setSelectedKey(undefined);
    requestAnimationFrame(() => (opener.current?.isConnected ? opener.current : search.current)?.focus());
  }

  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && selectedKey) {
        event.preventDefault();
        dismissDetails();
        return;
      }
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable]')) return;
      event.preventDefault();
      search.current?.focus();
    }
    window.addEventListener('keydown', shortcuts);
    return () => window.removeEventListener('keydown', shortcuts);
  }, [selectedKey]);

  const visible = useMemo(() => sortEndpoints(filterEndpoints(rows, filter, query), sort), [rows, filter, query, sort]);
  const counts = useMemo(() => countEndpoints(rows), [rows]);
  const selected = visible.find(row => endpointKey(row) === selectedKey);
  const timestamp = updated?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });

  return (
    <div className="app">
      <header className="app-bar">
        <div className="brand"><img src={reporterMark} alt="" width="28" height="28" /><strong>Reporter</strong></div>
        <div className="source"><i className={native ? 'native' : ''} />{demo ? 'Sample data' : native ? 'On this device' : 'Browser preview'}</div>
      </header>
      <main className="workspace">
        <header className="heading">
          <h1>Local ports</h1>
          <p>Find listening TCP ports, bound UDP sockets, and the processes behind them.</p>
        </header>
        <div className="filters" role="group" aria-label="Protocol filter">
          {filters.map(({ value, label }) => (
            <button key={value} type="button" className="filter" aria-pressed={filter === value}
              onClick={() => { if (value !== filter) { setFilter(value); setSelectedKey(undefined); } }}>
              <Icon name={value} /><span>{label}</span><span className="count">{updated || demo ? counts[value] : '–'}</span>
            </button>
          ))}
        </div>

        <section className="workbench" aria-label="Port inspector" data-selected={!!selected}>
          <div className="list-pane">
            <div className="toolbar" role="group" aria-label="Port list controls">
              <div className="search">
                <Icon name="search" />
                <input ref={search} type="search" aria-keyshortcuts="/" aria-label="Search ports, addresses, processes, or PIDs"
                  placeholder="Search ports or processes" value={query}
                  onChange={(event) => { setQuery(event.currentTarget.value); setSelectedKey(undefined); }}
                  onKeyDown={(event) => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery(''); } }} />
                {query ? <button className="icon-button clear" type="button" aria-label="Clear search" onClick={() => { setQuery(''); search.current?.focus(); }}><Icon name="close" /></button> : <kbd aria-hidden="true">/</kbd>}
              </div>
              <label className="live">
                <input type="checkbox" role="switch" checked={live} disabled={!native} onChange={(event) => setLive(event.currentTarget.checked)} />
                <span>Auto-refresh</span>
              </label>
              <button type="button" className="refresh" onClick={() => void refresh()} disabled={!available || busy} aria-label={busy ? 'Refreshing' : 'Refresh'} title={busy ? 'Refreshing' : 'Refresh'}>
                <Icon name="refresh" /><span>{busy ? 'Scanning…' : 'Refresh'}</span>
              </button>
            </div>
            {error && <div className="error" role="alert"><Icon name="warning" /><div><strong>Couldn’t refresh ports</strong><p>{error}</p>{updated && <p>Showing the last successful scan.</p>}</div></div>}
            <div ref={tableFrame} className="table-frame" tabIndex={0} role="region" aria-label="Local ports table" aria-busy={busy && !updated}>
              <table>
                <caption className="visually-hidden">Local ports and owning processes</caption>
                <thead><tr>{columns.map(({ key, label }) => <th key={key} scope="col" aria-sort={sort.column === key ? sort.direction : undefined}>
                  <button className="sort-button" type="button" onClick={() => setSort(current => ({
                    column: key, direction: current.column === key && current.direction === 'ascending' ? 'descending' : 'ascending',
                  }))}>{label}{sort.column === key && <span className={sort.direction}><Icon name="sort" /></span>}</button>
                </th>)}</tr></thead>
                <tbody>
                  {visible.map((row) => {
                    const key = endpointKey(row);
                    const owner = row.owners[0];
                    function inspect(button: HTMLButtonElement) {
                      opener.current = button;
                      setSelectedKey(key);
                      requestAnimationFrame(() => inspectorHeading.current?.focus());
                    }
                    return <tr key={key} data-selected={key === selectedKey} onClick={event => {
                      if ((event.target as Element).closest('button') || window.getSelection()?.toString()) return;
                      const button = event.currentTarget.querySelector('button');
                      if (button) inspect(button);
                    }}>
                      <th scope="row"><button type="button" className="inspect-port mono"
                        aria-label={`Inspect ${row.protocol} port ${row.port} at ${row.address}`}
                        aria-pressed={key === selectedKey}
                        onClick={event => inspect(event.currentTarget)}>{row.port}<Icon name="chevron" /></button></th>
                      <td><span className={`protocol ${row.protocol.toLowerCase()}`}>{row.protocol}</span></td>
                      <td className="local-address mono">{row.address}</td>
                      <td>{owner ? <div className="row-owner"><span>{owner.name ?? 'Unknown process'}</span><small className="mono" aria-label={`PID ${owner.pid}`}>{owner.pid}</small>{row.owners.length > 1 && <small title="Additional owners">+{row.owners.length - 1}</small>}</div> : <span className="muted">Owner unavailable</span>}</td>
                    </tr>;
                  })}
                  {!visible.length && <tr><td className="empty" colSpan={4}>
                    <span className="empty-symbol"><Icon name={query.trim() ? 'search' : 'all'} /></span>
                    {!available ? <><strong>Open Reporter on your desktop</strong><p>A browser can’t read local ports. <a href="?demo=1">View sample data</a>.</p></>
                      : busy && !updated ? <><strong>Reading local ports…</strong><p>Checking TCP and UDP endpoints.</p></>
                      : error && !updated ? <><strong>No scan available</strong><p>Try refreshing.</p></>
                      : query.trim() ? <><strong>No matching ports</strong><p>Try a different port, address, process or PID.</p></>
                      : <><strong>No {filter === 'all' ? 'local' : filter} ports found</strong><p>Refresh to check again.</p></>}
                  </td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <Inspector key={selected ? endpointKey(selected) : 'empty'} endpoint={selected} heading={inspectorHeading} onDismiss={dismissDetails} />
        </section>

        <footer className="status">
          <span aria-live={live ? 'off' : 'polite'}>{updated ? `${visible.length} of ${counts[filter]} endpoints` : 'No scan yet'}</span>
          <span>{demo ? 'Sample data only' : timestamp ? `${error ? 'Last successful scan' : 'Last scanned'} at ${timestamp}` : 'Read-only'}</span>
        </footer>
      </main>
    </div>
  );
}
