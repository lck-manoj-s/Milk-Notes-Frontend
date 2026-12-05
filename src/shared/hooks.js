import { useCallback } from 'react';

/** Returns a field updater for controlled form inputs: update('name') -> onChange handler. */
export function useFieldUpdater(setForm) {
  return useCallback((field) => (event) =>
    setForm((previous) => ({ ...previous, [field]: event.target.value })), [setForm]);
}
