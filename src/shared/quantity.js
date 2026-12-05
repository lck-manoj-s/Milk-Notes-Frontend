// Quantity rules mirroring backend shared/validation/QuantityInput.java.
// Litres: at most 3 whole digits and 3 decimals. ml: at most 6 whole digits and 3 decimals.
// Stored as whole millilitres.

const MAX_LITRES_WHOLE_DIGITS = 3;
const MAX_ML_WHOLE_DIGITS = 6;

export function parseQuantity(raw, unit = 'L', allowZero = false) {
  const text = String(raw ?? '').trim();
  if (!text) return { error: 'Quantity is required.' };
  if (!/^\+?\d+(\.\d+)?$/.test(text)) return { error: 'Enter a valid quantity.' };

  const value = Number(text);
  if (!allowZero && value <= 0) return { error: 'Quantity must be greater than zero.' };
  if (allowZero && value < 0) return { error: 'Quantity cannot be negative.' };

  const litres = unit === 'L';
  const maxDigits = litres ? MAX_LITRES_WHOLE_DIGITS : MAX_ML_WHOLE_DIGITS;
  const [whole = '', fraction = ''] = text.split('.');
  const wholeDigits = whole.replace(/^0+/, '') || '0';
  if (wholeDigits.length > maxDigits) {
    return { error: `Quantity can have at most ${maxDigits} digits${litres ? ' in litres' : ' in ml'}.` };
  }
  if (fraction.replace(/0+$/, '').length > 3) return { error: 'Quantity can have at most 3 decimal places.' };

  const ml = Math.round(litres ? value * 1000 : value);
  if (ml > 999999) return { error: 'Quantity is too large.' };
  return { ml };
}
