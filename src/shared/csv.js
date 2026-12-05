// Shared CSV helpers used by every import panel.

/** Quote-aware splitter for a single CSV line. */
export function parseCsvLine(line) {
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

/** Builds a header-key normalizer with per-import aliases. */
export function makeNormalizeKey(aliases, { stripSpaces = false } = {}) {
  const pattern = stripSpaces ? /[ _-]+/g : /[_-]+/g;
  return (key) => {
    const lowered = key.trim().toLowerCase().replace(pattern, '');
    return aliases[lowered] ?? lowered;
  };
}

/** Parses CSV text into rows keyed by the normalized header. */
export function parseCsv(text, normalizeKey = (key) => key) {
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

/** Downloads text as a CSV file. */
export function downloadCsvFile(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** Reads a File and hands parsed rows to onRows. */
export function readCsvFile(input, onRows, normalizeKey) {
  if (!input) return;
  const reader = new FileReader();
  reader.onload = () => onRows(parseCsv(String(reader.result ?? ''), normalizeKey));
  reader.readAsText(input);
}
