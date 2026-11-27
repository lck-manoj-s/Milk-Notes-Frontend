import { useState } from 'react';

import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { Link } from 'react-router-dom';

import { Button, Card } from '../../shared/ui.jsx';

const SAMPLES = {
  producers: 'name,phone,isMilkman,loginName,displayName\nSharma Diary,9876543210,false,\nAmul Farm,,true,amul',
  consumers: 'name,phone,isMilkman,loginName,displayName\nNeha Ramesh,9876543210,false,neha,Neha Ramesh\nSunita Patel,,false,sunita,Sunita Patel',
};

function parseCsvLine(line) {
  const values = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { field += '"'; i += 1; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { values.push(field); field = ''; }
    else field += ch;
  }
  values.push(field);
  return values;
}

function normalizeKey(key) {
  const lowered = key.trim().toLowerCase().replace(/[_-]+/g, '');
  const aliases = { ismilkman: 'isMilkman', loginname: 'loginName', displayname: 'displayName' };
  return aliases[lowered] ?? lowered;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/);
  if (!lines.length) return [];
  const header = parseCsvLine(lines[0]).map((value) => value.trim());
  return lines.slice(1)
    .map((line) => {
      const values = parseCsvLine(line);
      const row = {};
      header.forEach((key, index) => { row[normalizeKey(key)] = (values[index] ?? '').trim(); });
      return row;
    })
    .filter((row) => Object.values(row).some((value) => value !== ''));
}

function isTruthy(value) {
  return ['true', '1', 'yes', 'y', 't'].includes(String(value ?? '').trim().toLowerCase());
}

function toCsv(rows, columns) {
  const header = columns.join(',');
  const body = rows.map((row) => columns.map((column) => {
    const value = String(row[column] ?? '');
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }).join(','));
  return `${header}\n${body.join('\n')}`;
}

function downloadFile(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function MembersImportPanel({ type, onClose }) {
  const { session } = useAuth();
  const toast = useToast();
  const typeLabel = type === 'producers' ? 'producer' : 'consumer';
  const [fileName, setFileName] = useState(null);
  const [rows, setRows] = useState(null);
  const [imported, setImported] = useState(null);
  const [setupRows, setSetupRows] = useState([]);
  const [noAccountRows, setNoAccountRows] = useState([]);
  const [busy, setBusy] = useState(false);

  function readFile(input) {
    setFileName(input?.name ?? null);
    if (!input) return;
    const reader = new FileReader();
    reader.onload = () => setRows(parseCsv(String(reader.result ?? '')));
    reader.readAsText(input);
  }

  async function startImport() {
    if (!rows?.length) { toast('Choose a CSV file first.', 'error'); return; }
    setBusy(true);
    const created = [];
    const failed = [];
    for (const row of rows) {
      const name = (row.name || '').trim();
      if (!name) { failed.push({ name: '(no name)', error: 'Name is required' }); continue; }
      const payload = { name, phone: row.phone || null, isMilkman: isTruthy(row.isMilkman) };
      if (row.loginName) {
        payload.loginName = row.loginName.trim();
        payload.displayName = (row.displayName || name);
      }
      try {
        created.push(await api.createMember(type, payload, session.token));
      } catch (err) {
        failed.push({ name, error: err.message });
      }
    }
    setImported({ created, failed });
    setSetupRows(created.filter((member) => member.setupCode));
    setNoAccountRows(created.filter((member) => !member.setupCode));
    setRows(null);
    setFileName(null);
    setBusy(false);
  }

  const total = imported ? imported.created.length + imported.failed.length : 0;

  function cancelPreview() {
    setRows(null);
    setFileName(null);
    setImported(null);
    setSetupRows([]);
    setNoAccountRows([]);
  }

  return (
    <Card title={rows?.length ? `Preview of your ${type} records` : `Import ${typeLabel}`}
      description={rows?.length ? undefined : (
        <span>
          Upload a CSV file to create {typeLabel}s.
          {' '}
          <a className="link-button" href="#"
            onClick={(event) => {
              event.preventDefault();
              downloadFile(`sample-imported-${type}.csv`, SAMPLES[type]);
            }}>
            Download the sample file
          </a>
          {' to start with.'}
        </span>
      )}>
      {!rows?.length && (
        <div className="list-toolbar-import">
          <div>
            <label className="btn btn--secondary btn--md" style={{ display: 'inline-flex' }}>
              Choose CSV file
              <input type="file" accept=".csv, .txt" style={{ display: 'none' }}
                onChange={(event) => readFile(event.target.files?.[0])} />
            </label>
          </div>
          <span className="muted">{fileName ? `File: ${fileName}` : 'No file selected'}</span>
        </div>
      )}
      {rows && rows.length > 0 && (
        <>
          <div className="table-wrap" style={{ marginTop: 20 }}>
            <table className="data-table">
              <thead><tr>
                <th>Name</th><th>Phone</th><th>Milkman</th><th>Login name</th><th>Display name</th>
              </tr></thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    <td>{row.name || <span className="warn">Name required</span>}</td>
                    <td>{row.phone || '—'}</td>
                    <td>{isTruthy(row.isMilkman) ? 'Yes' : '—'}</td>
                    <td>{row.loginName || '—'}</td>
                    <td title="Shown when loginName is present — falls back to the name if not provided">{row.loginName ? (row.displayName || row.name) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="form-actions">
        <Button type="button" loading={busy} onClick={startImport} disabled={!rows?.length}>
          Start import ({rows?.length ?? 0} rows)
        </Button>
        <Button variant="secondary" onClick={cancelPreview} disabled={!rows?.length}>
          Cancel
        </Button>
      </div>

      {imported && (
        <>
          <div className="kpi-group" style={{ marginTop: 16 }}>
            <div className="kpi-grid">
              <div className="kpi kpi--success"><span>Imported</span><strong>{imported.created.length}</strong></div>
              <div className={`kpi ${imported.failed.length > 0 ? 'kpi--warn' : ''}`}>
                <span>Failed</span>
                <strong>{imported.failed.length}</strong>
                {imported.failed.length > 0 && (
                  <small className="warn">{imported.failed.map((f) => `${f.name}: ${f.error}`).join('; ')}</small>
                )}
              </div>
            </div>
          </div>

          {setupRows.length > 0 && (
            <Card title="Setup codes (save these securely)">
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Name</th><th>Login name</th><th>Setup code</th><th /></tr></thead>
                  <tbody>
                    {setupRows.map((member) => (
                      <tr key={member.id}>
                        <td>{member.name}</td>
                        <td className="muted">{member.loginName}</td>
                        <td><code>{member.setupCode}</code></td>
                        <td>
                          <Button size="sm" variant="secondary"
                            onClick={async () => {
                              try { await navigator.clipboard.writeText(member.setupCode); toast('Setup code copied', 'success'); }
                              catch { toast('Could not copy to clipboard', 'error'); }
                            }}>Copy</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="form-actions">
                <Button variant="secondary"
                  onClick={() => downloadFile(`imported-setup-codes-${type}.csv`,
                    toCsv(setupRows, ['name', 'loginName', 'setupCode']))}>Download all (CSV)</Button>
              </div>
            </Card>
          )}

          {noAccountRows.length > 0 && (
            <Card title="Members without accounts">
              <p className="muted" style={{ marginTop: 0 }}>
                These members were imported without a login account. On the{' '}
                <Link to="/app/members">Members page</Link>{' '}
                they show as &ldquo;Not linked&rdquo;; edit their details to add an account for them - when you are ready.
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Name</th><th>Phone</th></tr></thead>
                  <tbody>
                    {noAccountRows.map((member) => (
                      <tr key={member.id}>
                        <td>{member.name}</td>
                        <td className="muted">{member.phone ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {total > 0 && (
                <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
                  {imported.created.length} imported, {imported.failed.length} failed.
                </p>
              )}
            </Card>
          )}

          <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <Button variant="secondary" onClick={onClose}>
              Back to {type === 'producers' ? 'producers' : 'consumers'}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
