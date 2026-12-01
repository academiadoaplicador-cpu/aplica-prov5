import { CountryDial, COUNTRY_PHONE_LIST, findCountryByDial } from '../constants/countries';

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** Aplica máscara (# = dígito). */
export function applyPhoneMask(digits: string, mask: string): string {
  let result = '';
  let di = 0;
  for (const ch of mask) {
    if (di >= digits.length) break;
    if (ch === '#') {
      result += digits[di++];
    } else {
      result += ch;
    }
  }
  if (di < digits.length) result += digits.slice(di);
  return result;
}

export function formatBrazilPhone(digits: string): string {
  const d = digits.slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function formatNationalPhone(digits: string, country: CountryDial): string {
  const d = digits.replace(/\D/g, '');
  if (country.iso2 === 'BR') return formatBrazilPhone(d);
  if (country.mask) return applyPhoneMask(d, country.mask);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
  if (d.length <= 10) return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 10)} ${d.slice(10)}`.trim();
}

export function maxNationalDigits(country: CountryDial): number {
  if (country.iso2 === 'BR') return 11;
  if (country.mask) return (country.mask.match(/#/g) || []).length;
  return 15;
}

export function formatStoredPhone(countryCode: string, nationalDigits: string): string {
  const code = countryCode.startsWith('+') ? countryCode : `+${countryCode}`;
  const national = digitsOnly(nationalDigits);
  if (!national) return '';
  return `${code}${national}`;
}

/**
 * Link do WhatsApp para um telefone salvo com DDI (ex.: +5541999999999).
 * Número sem DDI (10–11 dígitos) é tratado como brasileiro.
 */
export function buildWhatsAppUrl(phone: string, message?: string): string | null {
  const digits = digitsOnly(phone);
  // Com "+" o número já traz o DDI (ex.: +41791234567): usa como está.
  if (phone.trim().startsWith('+')) {
    if (digits.length < 7) return null;
    const text = message ? `?text=${encodeURIComponent(message)}` : '';
    return `https://wa.me/${digits}${text}`;
  }
  if (digits.length < 10) return null;
  const withCountry = digits.length <= 11 ? `55${digits}` : digits;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${withCountry}${text}`;
}

export function parseStoredPhone(
  stored: string,
  defaultCountry = '+55',
): { countryCode: string; national: string; formatted: string } {
  const trimmed = stored.trim();
  if (!trimmed) {
    return { countryCode: defaultCountry, national: '', formatted: '' };
  }

  // Sem "+" e com 10–11 dígitos: número brasileiro antigo, salvo sem DDI (DDD + número).
  // Sem isso, "41999998888" (Curitiba) seria lido como Suíça (+41) e "11…" como EUA (+1).
  const legacyDigits = digitsOnly(trimmed);
  if (
    defaultCountry === '+55' &&
    !trimmed.startsWith('+') &&
    legacyDigits.length >= 10 &&
    legacyDigits.length <= 11
  ) {
    const brazil = findCountryByDial('+55') || COUNTRY_PHONE_LIST[0];
    return {
      countryCode: brazil.dial,
      national: legacyDigits,
      formatted: formatNationalPhone(legacyDigits, brazil),
    };
  }

  const sorted = [...COUNTRY_PHONE_LIST].sort((a, b) => b.dial.length - a.dial.length);
  for (const c of sorted) {
    const dialDigits = c.dial.replace(/\D/g, '');
    const allDigits = digitsOnly(trimmed);
    if (allDigits.startsWith(dialDigits)) {
      const national = allDigits.slice(dialDigits.length);
      return {
        countryCode: c.dial,
        national,
        formatted: formatNationalPhone(national, c),
      };
    }
  }

  const country = findCountryByDial(defaultCountry) || COUNTRY_PHONE_LIST[0];
  const national = digitsOnly(trimmed);
  return {
    countryCode: country.dial,
    national,
    formatted: formatNationalPhone(national, country),
  };
}

/**
 * WhatsApp com DDI. Brasil: DDD + 8 ou 9 dígitos. Outros países: 6 a 14 dígitos
 * nacionais, sem passar de 15 dígitos contando o DDI (E.164).
 */
export function isValidWhatsAppPhone(countryDial: string, nationalDigits: string): boolean {
  const d = digitsOnly(nationalDigits);
  const dial = digitsOnly(countryDial);
  if (!dial) return false;
  if (dial === '55') return d.length >= 10 && d.length <= 11;
  return d.length >= 6 && d.length <= 14 && dial.length + d.length <= 15;
}

export function isValidNationalPhone(country: CountryDial, nationalDigits: string): boolean {
  const d = digitsOnly(nationalDigits);
  if (country.iso2 === 'BR') return d.length >= 10 && d.length <= 11;
  const min = country.mask ? Math.min(6, (country.mask.match(/#/g) || []).length) : 6;
  return d.length >= min && d.length <= maxNationalDigits(country);
}
