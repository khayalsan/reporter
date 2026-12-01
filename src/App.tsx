import { invoke, isTauri } from '@tauri-apps/api/core';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { demoEndpoints, longDemoEndpoints } from './demo';
import { addressScope, countEndpoints, endpointAddress, endpointKey, filterEndpoints, sortEndpoints, type Endpoint, type Filter, type Sort, type SortColumn } from './ports';
import reporterMark from './reporter.svg';
import './App.css';

const native = isTauri();
const demo = !native && new URLSearchParams(location.search).get('demo') === '1';
const longDemo = demo && new URLSearchParams(location.search).get('fixture') === 'long';
const available = native || demo;
const iconPaths = {
  search: <><circle cx="10.7" cy="10.7" r="5.7" /><path d="m15 15 4.2 4.2" /></>,
  refresh: <><path d="M19 8a7 7 0 0 0-12.3-2L4 9m0-5v5h5M5 16a7 7 0 0 0 12.3 2L20 15m0 5v-5h-5" /></>,
  copy: <><rect x="8" y="8" width="11" height="11" rx="1.7" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  sort: <path d="m8 9 4-4 4 4M12 5v14m-4-4 4 4 4-4" />,
  chevron: <path d="m9 6 6 6-6 6" />,
};
function Icon({ name, size = 16 }: { name: keyof typeof iconPaths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg>;
}
const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All endpoints' }, { value: 'TCP', label: 'TCP listeners' }, { value: 'UDP', label: 'UDP bound' },
];
const columns: { key: SortColumn; label: string }[] = [
  { key: 'port', label: 'Port' }, { key: 'protocol', label: 'Protocol' }, { key: 'address', label: 'Local address' }, { key: 'process', label: 'Process' },
];
export default function App() {
  const [rows, setRows] = useState<Endpoint[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>({ column: 'port', direction: 'ascending' });
  const [selectedKey, setSelectedKey] = useState<string>();
  const [updated, setUpdated] = useState<Date>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(native);
  const [live, setLive] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  const [windowActive, setWindowActive] = useState(document.hasFocus());
  const inFlight = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const addressInput = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLTableRowElement>(null);
  const inspectorTitle = useRef<HTMLHeadingElement>(null);
  const selectedKeyRef = useRef(selectedKey);
  const restoreFocusAfterRefresh = useRef(false);
  selectedKeyRef.current = selectedKey;
  const refresh = useCallback(async () => {
    if (!available || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const snapshot = native ? await invoke<Endpoint[]>('list_endpoints') : longDemo ? longDemoEndpoints : demoEndpoints;
      if (selectedKeyRef.current && !snapshot.some(row => endpointKey(row) === selectedKeyRef.current)
        && document.activeElement instanceof HTMLElement && document.activeElement.closest('.inspector')) {
        restoreFocusAfterRefresh.current = true;
      }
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
  useLayoutEffect(() => {
    if (!restoreFocusAfterRefresh.current) return;
    restoreFocusAfterRefresh.current = false;
    if (document.activeElement === document.body) search.current?.focus();
  }, [rows, selectedKey]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 3000);
    return () => window.clearInterval(timer);
  }, [live, refresh]);
  function dismissDetails() {
    setSelectedKey(undefined);
    requestAnimationFrame(() => (opener.current?.isConnected ? opener.current : search.current)?.focus());
  }
  useEffect(() => {
    function focusSearch(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape' && selectedKey) {
        event.preventDefault();
        dismissDetails();
        return;
      }
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable]')) return;
      event.preventDefault();
      search.current?.focus();
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, [selectedKey]);
  useEffect(() => {
    const activate = () => setWindowActive(true);
    const deactivate = () => setWindowActive(false);
    window.addEventListener('focus', activate);
    window.addEventListener('blur', deactivate);
    return () => { window.removeEventListener('focus', activate); window.removeEventListener('blur', deactivate); };
  }, []);
  useEffect(() => { setCopyMessage(''); }, [filter, query, selectedKey]);
  const visible = sortEndpoints(filterEndpoints(rows, filter, query), sort);
  const counts = countEndpoints(rows);
  const selected = visible.find((row) => endpointKey(row) === selectedKey);
  const timestamp = updated?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  function changeSort(next: SortColumn) {
    setSort(current => ({ column: next, direction: current.column === next && current.direction === 'ascending' ? 'descending' : 'ascending' }));
    scrollArea.current?.scrollTo({ top: 0 });
  }
  function selectByKeyboard(event: KeyboardEvent<HTMLTableRowElement>, row: Endpoint, index: number) {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); opener.current = event.currentTarget; setSelectedKey(endpointKey(row)); setCopyMessage(''); requestAnimationFrame(() => inspectorTitle.current?.focus()); }
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const target = event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1
        : Math.max(0, Math.min(visible.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
      setSelectedKey(endpointKey(visible[target]));
      opener.current = table.current?.querySelectorAll<HTMLTableRowElement>('tbody tr[data-endpoint]')[target] ?? null;
      setCopyMessage('');
      table.current?.querySelectorAll<HTMLTableRowElement>('tbody tr[data-endpoint]')[target]?.focus();
    }
  }
  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      setCopyMessage('Copied to clipboard');
    } catch {
      addressInput.current?.focus();
      addressInput.current?.select();
      setCopyMessage('Clipboard unavailable. Copy the selected address.');
    }
  }
  return <div className="app-shell" data-window-active={windowActive}>
    <header className="app-toolbar">
      <div className="app-title"><img src={reporterMark} alt="" width="20" height="20" /><strong>Reporter</strong><span className="title-divider" /><span className="toolbar-context">Local endpoints</span></div>
      <div className="toolbar-actions">
        <div className="search-field"><Icon name="search" /><input ref={search} type="search" aria-keyshortcuts="/" aria-label="Search ports, addresses, processes, or PIDs" placeholder="Search endpoints" value={query} onChange={(event) => { setQuery(event.currentTarget.value); setSelectedKey(undefined); scrollArea.current?.scrollTo({ top: 0 }); }} onKeyDown={(event) => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery(''); setSelectedKey(undefined); scrollArea.current?.scrollTo({ top: 0 }); } }} />{query ? <button className="icon-button clear-search" type="button" aria-label="Clear search" onClick={() => { setQuery(''); setSelectedKey(undefined); scrollArea.current?.scrollTo({ top: 0 }); search.current?.focus(); }}><Icon name="close" size={14} /></button> : <kbd aria-hidden="true">/</kbd>}</div>
        <label className="auto-refresh"><input type="checkbox" checked={live} disabled={!native} onChange={(event) => setLive(event.currentTarget.checked)} /><span className="toggle-track" aria-hidden="true" /><span>Live</span></label>
        <button className="toolbar-button" type="button" onClick={() => void refresh()} disabled={!available || busy} aria-label={busy ? 'Refreshing endpoints' : 'Refresh endpoints'}><Icon name="refresh" /><span>{busy ? 'Scanning' : 'Refresh'}</span></button>
      </div>
    </header>
    <nav className="protocol-nav" aria-label="Protocol filters">
      <div className="nav-heading">Protocols</div>
      <div className="protocol-options">{filters.map(({ value, label }) => <button key={value} type="button" className="protocol-option" aria-pressed={filter === value} onClick={() => { setFilter(value); setSelectedKey(undefined); scrollArea.current?.scrollTo({ top: 0 }); }}><span className={`protocol-glyph ${value}`} aria-hidden="true" /><span className="protocol-label">{label}</span><span className="protocol-count">{updated ? counts[value] : '—'}</span></button>)}</div>
      <div className="nav-bottom"><span className={`source-dot ${native ? 'is-native' : ''}`} />{demo ? 'Sample data' : native ? 'This device' : 'Browser preview'}</div>
    </nav>
    <main className="data-pane">
      <div className="pane-heading"><div className="pane-title"><h1>{filter === 'all' ? 'Endpoints' : filter === 'TCP' ? 'TCP listeners' : 'UDP endpoints'}</h1><span className="pane-count">{updated ? visible.length : '—'}</span></div>{!selected && <span className="pane-hint">Select a row to inspect</span>}</div>
      {error && <div className="error-strip" role="alert"><strong>Scan failed</strong><span>{error}</span>{updated && <span>Showing the last successful scan.</span>}</div>}
      <div className="table-scroll" ref={scrollArea} tabIndex={0} role="region" aria-label="Local endpoints table" aria-busy={busy && !updated}>
        <table ref={table}><caption className="visually-hidden">Local TCP and UDP endpoints and owning processes</caption>
          <thead><tr>{columns.map(({ key, label }) => <th key={key} scope="col" aria-sort={sort.column === key ? sort.direction : 'none'}><button className="sort-button" type="button" onClick={() => changeSort(key)}>{label}<span className={sort.column === key ? 'sort-icon active' : 'sort-icon'}><Icon name="sort" size={13} /></span></button></th>)}</tr></thead>
          <tbody>{visible.map((row, index) => {
            const key = endpointKey(row);
            const isSelected = selected ? endpointKey(selected) === key : false;
            return <tr key={key} data-endpoint="" className={isSelected ? 'selected-row' : ''} aria-selected={isSelected} tabIndex={isSelected || (!selected && index === 0) ? 0 : -1} onClick={(event) => { if (window.getSelection()?.toString()) return; opener.current = event.currentTarget; setSelectedKey(key); setCopyMessage(''); requestAnimationFrame(() => inspectorTitle.current?.focus()); }} onKeyDown={(event) => selectByKeyboard(event, row, index)}>
              <th scope="row" className="port-value">{row.port}</th><td><span className={`protocol-text ${row.protocol.toLowerCase()}`}>{row.protocol}</span></td><td className="address-value" title={row.address}>{row.address}</td>
              <td className="process-value">{row.owners.length ? <><span className="process-name" title={row.owners.map(({ name }) => name ?? 'Unknown process').join(', ')}>{row.owners[0].name ?? 'Unknown process'}</span>{row.owners.length > 1 && <span className="owner-extra">+{row.owners.length - 1}</span>}</> : <span className="unavailable">Owner unavailable</span>}</td>
            </tr>;
          })}{!visible.length && <tr className="empty-row"><td colSpan={4}><div className="empty-content"><span className="empty-symbol" aria-hidden="true">∅</span>{!available ? <><strong>Open Reporter on your desktop</strong><span>A browser cannot inspect local sockets. <a href="?demo=1">View labeled sample data</a>.</span></> : busy && !updated ? <><strong>Reading local endpoints</strong><span>Checking TCP listeners and bound UDP ports.</span></> : error && !updated ? <><strong>No scan available</strong><span>Refresh to try again.</span></> : query.trim() ? <><strong>No matching endpoints</strong><span>Try another search or protocol.</span></> : <><strong>No {filter === 'all' ? 'local endpoints' : filter === 'TCP' ? 'TCP listeners' : 'UDP endpoints'} found</strong><span>Refresh to check again.</span></>}</div></td></tr>}</tbody>
        </table>
      </div>
    </main>
    <aside className="inspector" aria-label="Endpoint inspector">
      <div className="inspector-heading"><span>Inspector</span><div className="inspector-heading-actions"><span className="inspector-kind">{selected ? selected.protocol : 'No selection'}</span>{selected && <button type="button" className="icon-button" aria-label="Close details" onClick={dismissDetails}><Icon name="close" size={13} /></button>}</div></div>
      {selected ? <div className="inspector-body" key={endpointKey(selected)}>
        <div className="inspector-hero"><span className={`hero-protocol ${selected.protocol.toLowerCase()}`}>{selected.protocol}</span><h2 ref={inspectorTitle} tabIndex={-1}>:{selected.port}</h2><span>Local endpoint</span></div>
        <section className="detail-section"><h2>Connection</h2><div className="detail-row"><span>Protocol</span><strong>{selected.protocol}</strong></div><div className="detail-row address-detail"><label htmlFor="endpoint-address">Socket address</label><div className="copy-line"><input id="endpoint-address" ref={addressInput} readOnly value={endpointAddress(selected)} title={endpointAddress(selected)} spellCheck={false} /><button className="icon-button copy-button" type="button" aria-label="Copy socket address" title="Copy socket address" onClick={() => void copyAddress(endpointAddress(selected))}><Icon name="copy" size={15} /></button></div></div><p className="copy-status" role="status">{copyMessage}</p><div className="detail-row"><span>Binding</span><strong>{addressScope(selected.address)}</strong></div></section>
        <section className="detail-section"><h2>{selected.owners.length === 1 ? 'Process' : 'Processes'}</h2>{selected.owners.length ? <ul className="owner-details">{selected.owners.map(({ name, pid }) => <li key={pid}><span className="owner-indicator" aria-hidden="true" /><div><strong>{name ?? 'Unknown process'}</strong><span>PID {pid}</span></div></li>)}</ul> : <p className="owner-fallback">Owner unavailable. The endpoint is still shown because the system did not report a process.</p>}</section>
      </div> : <div className="inspector-empty"><Icon name="chevron" size={20} /><strong>Nothing selected</strong><span>{visible.length ? 'Choose an endpoint from the list.' : 'Endpoint details will appear here.'}</span></div>}
    </aside>
    <footer className="status-bar"><span>{updated ? `${visible.length} of ${counts[filter]} endpoints` : 'No scan yet'}</span><span className="status-center">{demo ? 'Sample data only' : native ? 'Read-only · Local device' : 'Browser preview'}</span><span aria-live={live ? 'off' : 'polite'}>{demo ? 'Preview' : timestamp ? `${error ? 'Last successful scan' : 'Scanned'} ${timestamp}` : 'Waiting for scan'}</span></footer>
  </div>;
}
