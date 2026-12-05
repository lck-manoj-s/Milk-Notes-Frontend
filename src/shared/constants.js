// Shared UI constants. Keep labels/wire values in sync with the backend FieldFormats/enums.

export const PAGE_SIZE = 15;

export const MILK_TYPES = [
  { value: 'COW', label: 'Cow' },
  { value: 'BUFFALO', label: 'Buffalo' },
];

export const MEMBER_TYPE_KEYS = ['producers', 'consumers'];
export const MEMBER_LABELS = { producers: 'Producers', consumers: 'Consumers' };

export const ACTIVE_FILTERS = ['ALL', 'ACTIVE', 'INACTIVE', 'MILKMAN', 'LINKED', 'NOT_LINKED'];
export const FILTER_LABELS = {
  ALL: 'All', ACTIVE: 'Active', INACTIVE: 'Inactive',
  MILKMAN: 'Milkman', LINKED: 'Account linked', NOT_LINKED: 'Account not linked',
};
export const CORRECTION_STATUSES = ['ALL', 'AWAITING', 'ACCEPTED', 'REJECTED'];
