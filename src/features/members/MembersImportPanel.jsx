import { useState } from 'react';
import { PAGE_SIZE } from '../../shared/constants.js';
import { Pagination } from '../../shared/Pagination.jsx';
import { downloadCsvFile, makeNormalizeKey, readCsvFile } from '../../shared/csv.js';

const normalizeKey = makeNormalizeKey({ ismilkman: 'isMilkman', loginname: 'loginName', displayname: 'displayName' }, { stripSpaces: false });

import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';
import { loginNameError, nameError } from '../../shared/validation.js';
import { Link } from 'react-router-dom';

import { Button, Card } from '../../shared/ui.jsx';

const SAMPLES = {
  producers: 'name,phone,isMilkman,loginName,displayName\nSharma Diary,9876543210,false,\nAmul Farm,,true,amul',
  consumers: 'name,phone,isMilkman,loginName,displayName\nNeha Ramesh,9876543210,false,neha,Neha Ramesh\nSunita Patel,,false,sunita,Sunita Patel',
};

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
  const [previewPage, setPreviewPage] = useState(0);

  function readFile(input) {
    setFileName(input?.name ?? null);
    setPreviewPage(0);
    if (!input) return;
    readCsvFile(input, setRows, normalizeKey);
  }

  async function startImport() {
    if (!rows?.length) { toast('Choose a CSV file first.', 'error'); return; }
    setBusy(true);
    const created = [];
    const failed = [];
    for (const row of rows) {
      const name = (row.name || '').trim();
      const nameProblem = nameError(name);
      if (nameProblem) { failed.push({ name: name || '(no name)', error: nameProblem }); continue; }
      const payload = { name, phone: row.phone || null, isMilkman: isTruthy(row.isMilkman) };
      if (row.loginName) {
        const login = row.loginName.trim();
        const displayName = (row.displayName || name).trim();
        const accountProblem = loginNameError(login) || nameError(displayName, 'Display name');
        if (accountProblem) { failed.push({ name, error: accountProblem }); continue; }
        payload.loginName = login;
        payload.displayName = displayName;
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
    setPreviewPage(0);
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
              downloadCsvFile(`sample-imported-${type}.csv`, SAMPLES[type]);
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
                {rows.slice(previewPage * PAGE_SIZE, (previewPage + 1) * PAGE_SIZE).map((row, index) => (
                  <tr key={index}>
                    <td>{!row.name ? <span className="warn">Name required</span>
                      : nameError(row.name.trim()) ? <span className="warn">Invalid name</span> : row.name}</td>
                    <td>{row.phone || '—'}</td>
                    <td>{isTruthy(row.isMilkman) ? 'Yes' : '—'}</td>
                    <td>{!row.loginName ? '—'
                      : loginNameError(row.loginName.trim()) ? <span className="warn">Invalid login name</span> : row.loginName}</td>
                    <td title="Shown when loginName is present — falls back to the name if not provided">{row.loginName ? (row.displayName || row.name) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={previewPage} totalPages={Math.ceil(rows.length / PAGE_SIZE)}
              totalElements={rows.length} size={PAGE_SIZE} label="rows" onChange={setPreviewPage} />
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
                  onClick={() => downloadCsvFile(`imported-setup-codes-${type}.csv`,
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
