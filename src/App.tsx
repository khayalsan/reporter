import { invoke, isTauri } from '@tauri-apps/api/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { demoEndpoints } from './demo';
import { countEndpoints, endpointKey, filterEndpoints, type Endpoint, type Filter } from './ports';
import './App.css';

const native = isTauri();
const demo = !native && new URLSearchParams(location.search).get('demo') === '1';
const available = native || demo;

const paths = {
  logo: <><rect x="4" y="4" width="16" height="12" rx="3" /><path d="M8 20h8M12 16v4M8 9h1m3 0h1m3 0h.01" /></>,
  all: <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M4 10h16M9 10v9" /></>,
  TCP: <><path d="M4 12h16m-5-5 5 5-5 5M9 7l-5 5 5 5" /></>,
  UDP: <><path d="M4 12h16m-5-5 5 5-5 5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" /></>,
  refresh: <><path d="M19 9a7 7 0 0 0-12-3L4 9m0-5v5h5m-4 6a7 7 0 0 0 12 3l3-3m0 5v-5h-5" /></>,
  clear: <path d="m7 7 10 10M17 7 7 17" />,
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const filters: { value: Filter; label: string; icon: keyof typeof paths }[] = [
  { value: 'all', label: 'All ports', icon: 'all' },
  { value: 'TCP', label: 'TCP', icon: 'TCP' },
  { value: 'UDP', label: 'UDP', icon: 'UDP' },
];

export default function App() {
  const [rows, setRows] = useState<Endpoint[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [updated, setUpdated] = useState<Date>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(native);
  const [live, setLive] = useState(false);
  const inFlight = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const tableFrame = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!available || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const snapshot = native ? await invoke<Endpoint[]>('list_endpoints') : demoEndpoints;
      setRows(snapshot);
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
  }, [filter, query]);
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [live, refresh]);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable]')) return;
      event.preventDefault();
      search.current?.focus();
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const visible = filterEndpoints(rows, filter, query);
  const counts = countEndpoints(rows);
  const timestamp = updated?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const subtitle = filter === 'TCP' ? 'TCP listeners on this machine.'
    : filter === 'UDP' ? 'Bound UDP endpoints on this machine.'
    : 'TCP listeners and bound UDP endpoints on this machine.';

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Port filters">
        <div className="identity">
          <span className="mark"><Icon name="logo" /></span>
          <div><strong>Port Manager</strong><small>Local inspector</small></div>
        </div>
        <p className="sidebar-label">Protocols</p>
        <div className="filters">
          {filters.map(({ value, label, icon }) => (
            <button key={value} type="button" className="filter" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              <Icon name={icon} /><span>{label}</span><span className="count">{updated ? counts[value] : '–'}</span>
            </button>
          ))}
        </div>
        <div className="source"><i className={native ? 'native' : ''} />{demo ? 'Sample data' : native ? 'This device' : 'Browser preview'}</div>
      </aside>
      <main className="workspace">
        <header className="heading">
          <h1>{filter === 'all' ? 'Local ports' : `${filter} ports`}</h1>
          <p>{subtitle}</p>
        </header>
        <div className="toolbar" role="group" aria-label="Port list controls">
          <div className="search">
            <Icon name="search" />
            <input ref={search} type="search" aria-keyshortcuts="/" aria-label="Search ports, addresses, processes, or PIDs"
              placeholder="Search ports, processes, PIDs…" value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => { if (event.key === 'Escape') setQuery(''); }} />
            {query ? <button className="clear" type="button" aria-label="Clear search" onClick={() => { setQuery(''); search.current?.focus(); }}><Icon name="clear" /></button> : <kbd aria-hidden="true">/</kbd>}
          </div>
          <div className="scan-controls">
            <label className="live">
              <input type="checkbox" role="switch" checked={live} disabled={!native} onChange={(event) => setLive(event.currentTarget.checked)} />
              <span>Auto-refresh</span>
            </label>
            <button type="button" className="refresh" onClick={() => void refresh()} disabled={!available || busy}>
              <Icon name="refresh" /><span>{busy ? 'Refreshing…' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {error && <div className="error" role="alert"><strong>Couldn’t refresh ports</strong><span>{error}</span>{updated && <span>Showing the last successful scan.</span>}</div>}

        <div ref={tableFrame} className="table-frame" tabIndex={0} role="region" aria-label="Local ports table" aria-busy={busy && !updated}>
          <table>
            <caption className="visually-hidden">Local ports and owning processes</caption>
            <thead><tr><th scope="col">Port</th><th scope="col">Protocol</th><th scope="col">Local address</th><th scope="col">Process</th></tr></thead>
            <tbody>
              {visible.map((row) => (
                <tr key={endpointKey(row)}>
                  <th scope="row" className="port">{row.port}</th>
                  <td><span className={`protocol ${row.protocol.toLowerCase()}`}>{row.protocol}</span></td>
                  <td className="address">{row.address}</td>
                  <td>{row.owners.length ? <ul className="owners">{row.owners.map(({ name, pid }) => (
                    <li key={pid}><span>{name ?? 'Unknown process'}</span><span className="pid" aria-label={`PID ${pid}`}>{pid}</span></li>
                  ))}</ul> : <span className="muted">Owner unavailable</span>}</td>
                </tr>
              ))}
              {!visible.length && <tr><td className="empty" colSpan={4}>
                {!available ? <><strong>Open the desktop app</strong><span>A browser can’t read local ports. <a href="?demo=1">View sample data</a>.</span></>
                  : busy && !updated ? <><strong>Reading local ports…</strong><span>Checking TCP and UDP endpoints.</span></>
                  : error && !updated ? <><strong>No scan available</strong><span>Try refreshing.</span></>
                  : query.trim() ? <><strong>No matching ports</strong><span>Try a different search or protocol.</span></>
                  : <><strong>No {filter === 'all' ? 'local' : filter} ports found</strong><span>Refresh to check again.</span></>}
              </td></tr>}
            </tbody>
          </table>
        </div>

        <footer className="status">
          <span aria-live={live ? 'off' : 'polite'}>{updated ? `${visible.length} of ${counts[filter]} endpoints` : 'No scan yet'}</span>
          <span>{demo ? 'Sample data only' : timestamp ? `${error ? 'Last successful scan' : 'Last scanned'} at ${timestamp}` : 'Read-only'}</span>
        </footer>
      </main>
    </div>
  );
}
