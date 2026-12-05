// Field format rules shared by admin, member, auth and import forms.
// These mirror the backend annotations in shared/validation/FieldFormats.java.

const MILKMAN_CODE = /^[A-Z][A-Z0-9 _-]{0,14}$/;
const LOGIN_NAME = /^[a-z][a-z0-9]{0,14}$/;
const NAME = /^[A-Za-z][A-Za-z0-9 ]*$/;
const CODE_INPUT = /^[A-Za-z][A-Za-z0-9 _-]{0,14}$/;

const CODE_FORMAT =
  'must start with an uppercase letter and contain only uppercase letters, digits, spaces, underscores or hyphens';
const LOGIN_FORMAT =
  'must start with a lowercase letter and contain only lowercase letters and digits';
const NAME_FORMAT = 'must start with a letter and contain only letters, digits and spaces';
const TOKEN_FORMAT = 'must start with a letter and contain only letters, digits, spaces, underscores or hyphens';

export function milkmanCodeError(value, required = true) {
  const text = (value ?? '').trim();
  if (!text) return required ? 'Milkman code is required.' : null;
  if (text.length > 15) return 'Milkman code can have at most 15 characters.';
  if (!MILKMAN_CODE.test(text)) return `Milkman code ${CODE_FORMAT}.`;
  return null;
}

export function loginNameError(value, required = true) {
  const text = (value ?? '').trim();
  if (!text) return required ? 'Login name is required.' : null;
  if (text.length > 15) return 'Login name can have at most 15 characters.';
  if (!LOGIN_NAME.test(text)) return `Login name ${LOGIN_FORMAT}.`;
  return null;
}

export function nameError(value, label = 'Name', required = true) {
  const text = (value ?? '').trim();
  if (!text) return required ? `${label} is required.` : null;
  if (!NAME.test(text)) return `${label} ${NAME_FORMAT}.`;
  return null;
}

export function tokenError(value, label = 'Code') {
  const text = (value ?? '').trim();
  if (!text) return `${label} is required.`;
  if (text.length > 15) return `${label} can have at most 15 characters.`;
  if (!CODE_INPUT.test(text)) return `${label} ${TOKEN_FORMAT}.`;
  return null;
}

export const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,72}$/;
const PASSWORD_MESSAGE =
  'Use at least 8 characters with an uppercase letter, a lowercase letter, a number and a special character.';

export const PASSWORD_RULES = [
  { id: 'length', label: '8+ characters', test: (value) => value.length >= 8 },
  { id: 'upper', label: 'Uppercase letter', test: (value) => /[A-Z]/.test(value) },
  { id: 'lower', label: 'Lowercase letter', test: (value) => /[a-z]/.test(value) },
  { id: 'digit', label: 'Number', test: (value) => /\d/.test(value) },
  { id: 'special', label: 'Special character', test: (value) => /[^A-Za-z0-9\s]/.test(value) },
];

export function passwordError(newPassword, confirmPassword) {
  if (!PASSWORD_PATTERN.test(newPassword ?? '')) return PASSWORD_MESSAGE;
  if (newPassword !== confirmPassword) return 'The two passwords do not match.';
  return null;
}

export function serverFieldErrors(error) {
  return Object.fromEntries((error?.data?.errors ?? []).map((item) => [item.field, item.message]));
}
