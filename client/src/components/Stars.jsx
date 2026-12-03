// Star rating display and input.
const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';

export function Stars({ value = 0, size = 'h-4 w-4', className = '' }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className={`relative inline-block ${size}`}>
            <svg viewBox="0 0 24 24" className={`absolute inset-0 ${size} text-ink-200`} fill="currentColor" aria-hidden="true"><path d={STAR} /></svg>
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <svg viewBox="0 0 24 24" className={`${size} text-amber-400`} fill="currentColor" aria-hidden="true"><path d={STAR} /></svg>
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export function StarInput({ value, onChange }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} star${i > 1 ? 's' : ''}`}
            onClick={() => onChange(i)}
            className="transition hover:scale-110"
          >
            <svg viewBox="0 0 24 24" className={`h-8 w-8 ${i <= value ? 'text-amber-400' : 'text-ink-200'}`} fill="currentColor" aria-hidden="true"><path d={STAR} /></svg>
          </button>
        ))}
      </div>
      <span className="text-sm font-semibold text-ink-600">{LABELS[value] || 'Tap to rate'}</span>
    </div>
  );
}
