import { COUNTRY_PHONE_LIST, CountryDial } from '../constants/countries';
import {
  digitsOnly,
  formatNationalPhone,
  formatStoredPhone,
  isValidNationalPhone,
  maxNationalDigits,
  parseStoredPhone,
} from '../utils/phone';
import { ChevronDown } from 'lucide-react';
import { cn } from '../lib/utils';
import { inputClass } from './ui';

export interface PhoneInputValue {
  countryCode: string;
  national: string;
  formatted: string;
  stored: string;
}

interface PhoneInputProps {
  value: PhoneInputValue;
  onChange: (value: PhoneInputValue) => void;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
}

function toValue(country: CountryDial, nationalDigits: string): PhoneInputValue {
  const national = digitsOnly(nationalDigits).slice(0, maxNationalDigits(country));
  const formatted = formatNationalPhone(national, country);
  const stored = formatStoredPhone(country.dial, national);
  return { countryCode: country.dial, national, formatted, stored };
}

export function phoneValueFromStored(stored: string, countryCode?: string): PhoneInputValue {
  const parsed = parseStoredPhone(stored, countryCode || '+55');
  const country =
    COUNTRY_PHONE_LIST.find((c) => c.dial === parsed.countryCode) || COUNTRY_PHONE_LIST[0];
  return toValue(country, parsed.national);
}

/** Repassa só a altura de `inputClassName` para o seletor de país, para os dois ficarem alinhados. */
function pickHeight(classes: string): string {
  return classes
    .split(/\s+/)
    .filter((c) => /^h-/.test(c))
    .join(' ');
}

export function PhoneInput({
  value,
  onChange,
  className,
  inputClassName,
  disabled,
}: PhoneInputProps) {
  const country =
    COUNTRY_PHONE_LIST.find((c) => c.dial === value.countryCode) || COUNTRY_PHONE_LIST[0];

  const handleCountry = (dial: string) => {
    const next = COUNTRY_PHONE_LIST.find((c) => c.dial === dial) || country;
    onChange(toValue(next, value.national));
  };

  const handleNational = (raw: string) => {
    onChange(toValue(country, raw));
  };

  return (
    <div className={cn('flex gap-2', className)}>
      <div className="relative w-[7.25rem] shrink-0">
        <select
          value={value.countryCode}
          onChange={(e) => handleCountry(e.target.value)}
          disabled={disabled}
          className={cn(inputClass, 'appearance-none pl-2.5 pr-7 cursor-pointer tabular-nums', inputClassName && pickHeight(inputClassName))}
          aria-label="Código do país"
        >
          {COUNTRY_PHONE_LIST.map((c) => (
            <option key={c.iso2} value={c.dial}>
              {c.flag} {c.dial}
            </option>
          ))}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
      </div>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        disabled={disabled}
        value={value.formatted}
        onChange={(e) => handleNational(e.target.value)}
        placeholder={country.iso2 === 'BR' ? '(41) 99999-9999' : 'Número com DDD'}
        className={cn(inputClass, 'flex-1 min-w-0 tabular-nums', inputClassName)}
      />
    </div>
  );
}

export { isValidNationalPhone };
