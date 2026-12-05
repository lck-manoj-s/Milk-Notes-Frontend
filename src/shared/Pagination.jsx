import { Button } from './ui.jsx';

export function Pagination({ page, totalPages, totalElements, size, onChange, label = 'entries' }) {
  const total = Number(totalElements ?? 0);
  const perPage = Number(size ?? 0);
  const pageCount = total > 0 && perPage > 0
    ? Math.max(0, Math.min(perPage, total - page * perPage))
    : 0;

  const message = total === 0
    ? `No ${label}`
    : totalPages > 1
      ? `${pageCount} ${label} on this page`
      : `${pageCount} ${label}`;

  return (
    <div className="pagination">
      <span className="pagination-count">{message}</span>
      {totalPages > 1 && (
        <div className="pagination-controls">
          <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => onChange(page - 1)}>
            Previous
          </Button>
          <span className="pagination-page">Page {page + 1} of {totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= totalPages - 1} onClick={() => onChange(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
