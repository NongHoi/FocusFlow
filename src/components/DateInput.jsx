import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';

/**
 * Formats an ISO date key (YYYY-MM-DD) or Date-compatible input as strict dd/mm/yyyy.
 */
export function formatDateDDMMYYYY(dateKey) {
  const raw = String(dateKey || '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const dt = raw ? new Date(raw) : new Date();
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Native date picker wrapper that always renders the selected date in dd/mm/yyyy
 * regardless of browser or OS locale settings, while retaining YYYY-MM-DD values.
 */
export default function DateInput({
  value,
  onChange,
  className = '',
  align = 'left',
  showIcon = true,
  ...rest
}) {
  const inputRef = useRef(null);
  const displayText = formatDateDDMMYYYY(value) || 'dd/mm/yyyy';

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') {
        el.showPicker();
      }
    } catch {
      // Fallback to browser default click/focus behavior when showPicker is unsupported
    }
  };

  return (
    <div
      className={`relative flex items-center ${
        align === 'center' ? 'justify-center gap-1.5' : 'justify-between gap-2'
      } ${className}`}
    >
      <span className="truncate select-none pointer-events-none tabular-nums">
        {displayText}
      </span>
      {showIcon && (
        <Calendar className="w-3.5 h-3.5 opacity-60 shrink-0 pointer-events-none" />
      )}
      <input
        ref={inputRef}
        type="date"
        lang="vi"
        value={value || ''}
        onChange={onChange}
        onClick={openPicker}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        {...rest}
      />
    </div>
  );
}

