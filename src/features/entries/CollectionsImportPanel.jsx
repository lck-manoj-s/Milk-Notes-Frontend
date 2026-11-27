import { useState } from 'react';

import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';

import { Button, Card } from '../../shared/ui.jsx';

const SAMPLE = 'producerName,quantity,date,time,milkType\nSharma Dairy,5,20.11.2026,06:00 AM,COW\nAmul Farm,4.5,21.11.2026,05:30 PM,BUFFALO';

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
  const lowered = key.trim().toLowerCase().replace(/[ _-]+/g, '');
  const aliases = {
    producername: 'producerName', name: 'producerName',
    quantity: 'quantity', date: 'date', time: 'time', milktype: 'milkType',
  };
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

function downloadFile(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CollectionsImportPanel({ onClose }) {
  const { session } = useAuth();
  const toast = useToast();
  const [fileName, setFileName] = useState(null);
  const [rows, setRows] = useState(null);
  const [result, setResult] = useState(null);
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
    try {
      const payload = rows.map((row) => ({
        producerName: row.producerName || null,
        quantity: row.quantity ? String(Math.round(Number(row.quantity) * 1000)) : null,
        date: row.date || null,
        time: row.time || null,
        milkType: row.milkType || null,
      }));
      const response = await api.importCollections(payload, session.token);
      setResult(response);
      setRows(null);
      setFileName(null);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function cancelPreview() {
    setRows(null);
    setFileName(null);
    setResult(null);
  }

  const skipped = result ? result.results.filter((row) => row.error) : [];

  return (
    <Card title={rows?.length ? `Preview of your collection records` : 'Import collections'}
      description={rows?.length ? undefined : (
        <span>
          Upload a CSV file to record collections from producers.
          {' '}
          <a className="link-button" href="#"
            onClick={(event) => {
              event.preventDefault();
              downloadFile('sample-collections.csv', SAMPLE);
            }}>
            Download the sample file
          </a>
          {' to start with.'}
        </span>
      )}>
      {!rows?.length && (
        <div className="list-toolbar-import">
          <div style={{ display: 'flex', justifyContent: 'center' }}>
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
        <div className="table-wrap" style={{ marginTop: 20 }}>
          <table className="data-table">
            <thead><tr><th>Producer</th><th>Quantity (L)</th><th>Date</th><th>Time</th><th>Milk type</th></tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  <td>{row.producerName || <span className="warn">Required</span>}</td>
                  <td>{row.quantity || '—'}</td>
                  <td className="muted">{row.date || '—'}</td>
                  <td className="muted">{row.time || '—'}</td>
                  <td>{row.milkType || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="form-actions">
        <Button type="button" loading={busy} onClick={startImport} disabled={!rows?.length}>
          Start import ({rows?.length ?? 0} rows)
        </Button>
        <Button variant="secondary" onClick={cancelPreview} disabled={!rows?.length}>Cancel</Button>
      </div>
      {result && (
        <>
          <div className="kpi-group" style={{ marginTop: 16 }}>
            <div className="kpi-grid">
              <div className="kpi kpi--success"><span>Imported</span><strong>{result.imported}</strong></div>
              <div className={`kpi ${skipped.length > 0 ? 'kpi--warn' : ''}`}>
                <span>Skipped</span>
                <strong>{skipped.length}</strong>
                {skipped.length > 0 && (
                  <small className="warn">
                    {skipped.map((row) => `Row ${row.rowIndex + 1}: ${row.error}`).join('; ')}
                  </small>
                )}
              </div>
            </div>
          </div>
          <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <Button variant="secondary" onClick={onClose}>Back to collections</Button>
          </div>
        </>
      )}
    </Card>
  );
}
