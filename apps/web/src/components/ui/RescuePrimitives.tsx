import React from 'react';
import { Check, CheckCircle2, Minus, Plus } from 'lucide-react';

/**
 * Shared UI Rescue v2 Primitives:
 * - One card level (16px padding/radius, border OR soft shadow, never nested filled cards)
 * - 16px full-width mobile padding, strict 4/8/12/16/24/32/48 spacing scale
 * - Typography: Title 24-28px, Section 17-18px, Body 15-16px, Helper 13px muted
 * - Controls: 52px primary buttons & inputs (16px font), 44px+ secondary targets
 */

export const RescuePage: React.FC<{
  children: React.ReactNode;
  hasStickyBar?: boolean;
  className?: string;
}> = ({ children, hasStickyBar = false, className = '' }) => (
  <div
    className={`min-h-screen w-full overflow-x-hidden px-4 sm:px-6 py-6 ${
      hasStickyBar ? 'pb-28 sm:pb-16' : 'pb-16'
    } ${className}`}
    style={{ background: 'var(--bg)', color: 'var(--ink)' }}
  >
    <div className="max-w-5xl mx-auto w-full min-w-0 space-y-6 sm:space-y-8">{children}</div>
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  helper?: string;
  action?: React.ReactNode;
}> = ({ title, helper, action }) => (
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h2 className="sg-title-section">{title}</h2>
      {helper && <p className="sg-helper mt-1">{helper}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const RescueSection: React.FC<{
  title: string;
  helper?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, helper, action, children, className = '' }) => (
  <section className={`space-y-4 ${className}`}>
    <SectionHeader title={title} helper={helper} action={action} />
    {children}
  </section>
);

export const RescueCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  live?: boolean;
  onClick?: () => void;
}> = ({ children, className = '', live = false, onClick }) => {
  const cls = `sg-card w-full text-left ${live ? 'sg-card-live' : ''} ${
    onClick ? 'cursor-pointer transition-opacity active:opacity-90' : ''
  } ${className}`;
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {children}
      </button>
    );
  }
  return <div className={cls}>{children}</div>;
};

export const PrimaryActionButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { fullWidthOnMobile?: boolean }
> = ({ fullWidthOnMobile = true, className = '', children, ...props }) => (
  <button
    type="button"
    {...props}
    className={`${
      fullWidthOnMobile ? 'w-full sm:w-auto' : ''
    } min-h-[52px] px-5 rounded-xl bg-[#047857] hover:bg-[#064E3B] disabled:opacity-50 text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors ${className}`}
  >
    {children}
  </button>
);

export const QuietActionButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement>
> = ({ className = '', children, ...props }) => (
  <button
    type="button"
    {...props}
    className={`min-h-[44px] px-3.5 rounded-xl bg-transparent hover:bg-slate-500/10 disabled:opacity-50 text-[14px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${className}`}
    style={{ color: 'var(--ink)' }}
  >
    {children}
  </button>
);

export const FormField: React.FC<{
  label: string;
  htmlFor?: string;
  helper?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}> = ({ label, htmlFor, helper, error, required = false, children }) => (
  <div className="space-y-1.5 w-full min-w-0">
    <label
      htmlFor={htmlFor}
      className="block text-[14px] font-bold text-left"
      style={{ color: 'var(--ink)' }}
    >
      {label}
      {required && <span className="text-[#ef4444] ml-0.5">*</span>}
    </label>
    {children}
    {error ? (
      <p role="alert" className="text-[13px] font-semibold text-[#ef4444]">
        {error}
      </p>
    ) : helper ? (
      <p className="sg-helper">{helper}</p>
    ) : null}
  </div>
);

export const TextField: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...props
}) => <input {...props} className={`sg-input ${className}`} />;

export const SelectField: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <select {...props} className={`sg-input ${className}`}>
    {children}
  </select>
);

export const OptionCard: React.FC<{
  selected: boolean;
  onSelect: () => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  accentHex?: string;
  layout?: 'row' | 'tile';
  className?: string;
}> = ({
  selected,
  onSelect,
  title,
  description,
  icon,
  accentHex = '#047857',
  layout = 'row',
  className = '',
}) => {
  const indicator = (
    <span
      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
        selected ? 'text-white border-transparent' : 'border-slate-500/40'
      }`}
      style={selected ? { background: accentHex } : undefined}
      aria-hidden="true"
    >
      {selected && <Check className="w-3.5 h-3.5" />}
    </span>
  );

  if (layout === 'tile') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className={`w-full min-h-[52px] p-3 sm:p-4 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-all ${className}`}
        style={{
          background: selected ? `${accentHex}16` : 'var(--surface)',
          borderColor: selected ? accentHex : 'var(--border)',
          color: 'var(--ink)',
        }}
      >
        {icon ? (
          <>
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                {icon}
              </span>
              {indicator}
            </div>
            <div className="min-w-0 w-full">
              <div className="text-[14px] sm:text-[15px] font-extrabold leading-tight break-words">
                {title}
              </div>
              {description && (
                <div className="sg-helper mt-1 text-[12px] leading-snug line-clamp-2">
                  {description}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2 w-full">
              <div className="text-[14px] sm:text-[15px] font-extrabold leading-tight break-words min-w-0 flex-1">
                {title}
              </div>
              {indicator}
            </div>
            {description && (
              <div className="sg-helper text-[12px] leading-snug line-clamp-2 w-full">
                {description}
              </div>
            )}
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full min-h-[52px] p-3.5 sm:p-4 rounded-2xl border text-left flex items-start justify-between gap-3 transition-all ${className}`}
      style={{
        background: selected ? `${accentHex}16` : 'var(--surface)',
        borderColor: selected ? accentHex : 'var(--border)',
        color: 'var(--ink)',
      }}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        {icon && (
          <span className="text-xl leading-none shrink-0 mt-0.5" aria-hidden="true">
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-extrabold leading-snug break-words">{title}</div>
          {description && (
            <div className="sg-helper mt-0.5 line-clamp-2">{description}</div>
          )}
        </div>
      </div>
      <div className="mt-0.5 shrink-0">{indicator}</div>
    </button>
  );
};

export const NumberStepper: React.FC<{
  label: string;
  helper?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (next: number) => void;
}> = ({ label, helper, value, min = 0, max = 999, step = 1, unit, onChange }) => {
  const decrement = () => onChange(Math.max(min, value - step));
  const increment = () => onChange(Math.min(max, value + step));

  return (
    <div className="flex items-center justify-between gap-3 py-2 min-h-[52px]">
      <div className="min-w-0">
        <div className="text-[15px] font-bold" style={{ color: 'var(--ink)' }}>
          {label}
        </div>
        {helper && <div className="sg-helper">{helper}</div>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={decrement}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="w-11 h-11 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors"
          style={{ borderColor: 'var(--sg-border-strong)', color: 'var(--ink)', background: 'var(--surface)' }}
        >
          <Minus className="w-4 h-4" />
        </button>
        <div className="min-w-[56px] text-center">
          <span className="text-[20px] font-black tabular-nums" style={{ color: 'var(--ink)' }}>
            {value}
          </span>
          {unit && <span className="block text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>{unit}</span>}
        </div>
        <button
          type="button"
          onClick={increment}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="w-11 h-11 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors"
          style={{ borderColor: 'var(--sg-border-strong)', color: 'var(--ink)', background: 'var(--surface)' }}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const SwitchToggle: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full min-h-[52px] py-2 flex items-center justify-between gap-4 text-left"
  >
    <div className="min-w-0">
      <div className="text-[15px] font-bold" style={{ color: 'var(--ink)' }}>
        {label}
      </div>
      {description && <div className="sg-helper mt-0.5">{description}</div>}
    </div>
    <span
      className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
        checked ? 'bg-[#047857] justify-end' : 'bg-slate-500/35 justify-start'
      }`}
    >
      <span className="w-6 h-6 rounded-full bg-white shadow-sm block" />
    </span>
  </button>
);

export const VerifiedTick: React.FC<{ label?: string }> = ({ label = 'Verified' }) => (
  <span title={label} className="inline-flex items-center shrink-0">
    <CheckCircle2 className="w-4 h-4 text-[#10b981]" aria-label={label} />
  </span>
);
