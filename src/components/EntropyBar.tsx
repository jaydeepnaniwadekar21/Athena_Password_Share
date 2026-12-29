import type { EntropyReport } from '../lib/passwordTools';

interface EntropyBarProps {
  report: EntropyReport;
  showSuggestions?: boolean;
}

const LEVEL_STYLES: Record<
  EntropyReport['level'],
  { bar: string; text: string; filled: number }
> = {
  Weak: {
    bar: 'bg-red-600 dark:bg-red-500',
    text: 'text-red-700 dark:text-red-400',
    filled: 1,
  },
  Fair: {
    bar: 'bg-amber-600 dark:bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
    filled: 2,
  },
  Strong: {
    bar: 'bg-[#1E3A5F] dark:bg-sky-500',
    text: 'text-[#1E3A5F] dark:text-sky-400',
    filled: 3,
  },
  'Very Strong': {
    bar: 'bg-emerald-700 dark:bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
    filled: 4,
  },
};

export function EntropyBar({ report, showSuggestions = true }: EntropyBarProps) {
  const isEmpty = report.bits === 0;
  const style = LEVEL_STYLES[report.level];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1 rounded-full transition-colors duration-200 ${
              !isEmpty && segment <= style.filled
                ? style.bar
                : 'bg-slate-200 dark:bg-slate-800'
            }`}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`font-semibold ${
              isEmpty ? 'text-slate-500 dark:text-slate-400' : style.text
            }`}
          >
            {isEmpty ? 'Not rated' : report.level}
          </span>
          {!isEmpty && (
            <>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-600 dark:text-slate-300">{report.label}</span>
            </>
          )}
        </div>
        {!isEmpty && (
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>{report.bits} bits</span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="font-sans">{report.crackTimeLabel}</span>
          </div>
        )}
      </div>

      {showSuggestions && !isEmpty && report.suggestions.length > 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {report.suggestions[0]}
        </p>
      )}
    </div>
  );
}
