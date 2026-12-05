import { useState } from 'react';
import { PAGE_SIZE } from '../../shared/constants.js';
import { Pagination } from '../../shared/Pagination.jsx';
import { downloadCsvFile, makeNormalizeKey, readCsvFile } from '../../shared/csv.js';

const normalizeKey = makeNormalizeKey({
    type: 'type', milktype: 'milkType', rateperlitre: 'ratePerLitre',
    effectivefromdate: 'effectiveFromDate', effectivetodate: 'effectiveToDate',
  }, { stripSpaces: false });

import { api } from '../../shared/api.js';
import { useAuth } from '../../shared/auth-context.js';
import { useToast } from '../../shared/toast-context.js';

import { Button, Card } from '../../shared/ui.jsx';

const SAMPLE = 'type,milkType,ratePerLitre,effectiveFromDate,effectiveToDate\nSALE,COW,45.50,01.11.2026,\nPURCHASE,BUFFALO,50.25,02.11.2026,';

export function RatesImportPanel({ onClose }) {
  const { session } = useAuth();
  const toast = useToast();
  const [fileName, setFileName] = useState(null);
  const [rows, setRows] = useState(null);
  const [result, setResult] = useState(null);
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
    try {
      const payload = rows.map((row) => ({
        type: row.type || null,
        milkType: row.milkType || null,
        ratePerLitre: row.ratePerLitre ? Number(row.ratePerLitre) : null,
        effectiveFromDate: row.effectiveFromDate || null,
        effectiveToDate: row.effectiveToDate || null,
      }));
      const response = await api.importRates(payload, session.token);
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
    setPreviewPage(0);
    setResult(null);
  }

  const skipped = result ? result.results.filter((row) => row.error) : [];

  return (
    <Card title={rows?.length ? `Preview of your rate records` : 'Import rates'}
      description={rows?.length ? undefined : (
        <span>
          Upload a CSV file to create rates.
          {' '}
          <a className="link-button" href="#"
            onClick={(event) => {
              event.preventDefault();
              downloadCsvFile('sample-rates.csv', SAMPLE);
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
            <thead><tr><th>Type</th><th>Milk type</th><th>Rate</th><th>From date</th><th>To date</th></tr></thead>
            <tbody>
              {rows.slice(previewPage * PAGE_SIZE, (previewPage + 1) * PAGE_SIZE).map((row, index) => (
                <tr key={index}>
                  <td>{row.type || <span className="warn">Required</span>}</td>
                  <td>{row.milkType || '—'}</td>
                  <td>{row.ratePerLitre || '—'}</td>
                  <td className="muted">{row.effectiveFromDate || '—'}</td>
                  <td className="muted">{row.effectiveToDate || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
            <Pagination page={previewPage} totalPages={Math.ceil(rows.length / PAGE_SIZE)}
              totalElements={rows.length} size={PAGE_SIZE} label="rows" onChange={setPreviewPage} />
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
          <Button variant="secondary" onClick={onClose}>Back to rates</Button>
        </div>
        </>
      )}
      
    </Card>
  );
}
