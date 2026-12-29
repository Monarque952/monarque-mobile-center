'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { LOGO_CONFIG } from '@/lib/design-tokens';
import type { StatusTone } from '@/lib/labels';
import type { ToastMessage } from '@/lib/state/app-provider';

export function BrandLogo({
  href = '/',
  compact = false,
  className,
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  const assetUrl = compact ? LOGO_CONFIG.compactAssetUrl : LOGO_CONFIG.assetUrl;
  const content = assetUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={assetUrl}
      alt={LOGO_CONFIG.alt}
      className={cn(compact ? 'h-10 w-10' : 'h-[68px] w-auto max-w-[236px]', 'object-contain', className)}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span
      className={cn(
        'font-display font-extrabold tracking-[-0.03em] text-[#25005B] whitespace-nowrap shrink-0 leading-none select-none',
        compact ? 'text-[15px]' : 'text-[15px] sm:text-[16px]',
        className
      )}
    >
      {compact ? LOGO_CONFIG.shortMark : LOGO_CONFIG.textMark}
    </span>
  );

  return (
    <Link
      href={href}
      aria-label="Accueil MonarQue Mobile Center"
      className={cn(
        'mq-focusable inline-flex items-center rounded-lg whitespace-nowrap shrink-0',
        compact ? 'min-h-[44px]' : 'min-h-[56px]'
      )}
    >
      {content}
    </Link>
  );
}

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled,
  iconLeft,
  iconRight,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-brand-gradient text-white shadow-brand-cta hover:brightness-105 active:scale-[0.98] disabled:opacity-60',
    secondary:
      'bg-[#25005B] text-white hover:bg-[#1A0042] active:scale-[0.98] disabled:opacity-60',
    outline:
      'bg-white text-[#25005B] border border-[#D4C2E8] hover:bg-[#F7ECFF] hover:border-[#B99AD9] active:scale-[0.98] disabled:opacity-60',
    ghost:
      'bg-transparent text-[#4B405E] hover:bg-[#F7ECFF] hover:text-[#25005B] disabled:opacity-50',
    danger:
      'bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] hover:bg-[#FFE4E6] disabled:opacity-60',
  };

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-9 px-3.5 text-xs rounded-[10px] gap-1.5',
    md: 'min-h-[44px] px-5 text-sm rounded-xl gap-2',
    lg: 'min-h-[48px] px-6 text-sm rounded-xl gap-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'mq-focusable inline-flex items-center justify-center font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" /> : iconLeft}
      <span>{children}</span>
      {!loading ? iconRight : null}
    </button>
  );
}

export function SurfaceCard({
  className,
  children,
  tinted = false,
}: {
  className?: string;
  children: React.ReactNode;
  tinted?: boolean;
}) {
  return (
    <div
      className={cn(
        'mq-surface-card p-5 sm:p-6 transition-shadow',
        tinted
          ? 'mq-surface-tinted'
          : '',
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatusLabel({
  label,
  tone = 'neutral',
  className,
}: {
  label: string;
  tone?: StatusTone;
  className?: string;
}) {
  const toneConfig: Record<StatusTone, { color: string; background: string; Icon: typeof Info }> = {
    neutral: { color: 'text-[#5C5170]', background: 'bg-[#F7ECFF]', Icon: Clock },
    brand: { color: 'text-[#6D00D9]', background: 'bg-[#F7ECFF]', Icon: Info },
    cyan: { color: 'text-[#007A85]', background: 'bg-[#E6F7F8]', Icon: ShieldCheck },
    success: { color: 'text-[#15803D]', background: 'bg-[#F0FDF4]', Icon: CheckCircle2 },
    warning: { color: 'text-[#B45309]', background: 'bg-[#FFFBEB]', Icon: AlertCircle },
    danger: { color: 'text-[#BE123C]', background: 'bg-[#FFF1F2]', Icon: XCircle },
  };
  const { color, background, Icon } = toneConfig[tone];
  return (
    <span role="status" className={cn('mq-status-pill inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0', color, background, className)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-[#0D0920] mb-1.5">
      {children}
      {required ? <span className="text-[#BE123C] ml-1" aria-hidden="true">*</span> : null}
    </label>
  );
}

export function TextInput({
  className,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  return (
    <input
      className={cn(
        'mq-control w-full border bg-white px-3.5 py-2.5 text-sm text-[#0D0920] placeholder:text-[#7A6E8F]',
        error
          ? 'border-[#BE123C] bg-[#FFF1F2]/40'
          : 'border-[#D4C2E8] hover:border-[#B99AD9] focus:border-[#6D00D9]',
        className
      )}
      {...props}
    />
  );
}

export function SelectInput({
  className,
  error,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  return (
    <select
      className={cn(
        'mq-control w-full border bg-white px-3.5 py-2.5 text-sm text-[#0D0920]',
        error
          ? 'border-[#BE123C] bg-[#FFF1F2]/40'
          : 'border-[#D4C2E8] hover:border-[#B99AD9] focus:border-[#6D00D9]',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function TextArea({
  className,
  error,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return (
    <textarea
      className={cn(
        'mq-control w-full min-h-[112px] border bg-white px-3.5 py-2.5 text-sm text-[#0D0920] placeholder:text-[#7A6E8F] resize-y',
        error
          ? 'border-[#BE123C] bg-[#FFF1F2]/40'
          : 'border-[#D4C2E8] hover:border-[#B99AD9] focus:border-[#6D00D9]',
        className
      )}
      {...props}
    />
  );
}

export function AvatarMonogram({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-12 h-12 text-base'
        : 'w-10 h-10 text-sm';

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-[#F7ECFF] text-[#25005B] font-display font-bold border border-[#E8DEF2] shrink-0 select-none',
        sizeClass
      )}
    >
      {initials || 'MQ'}
    </span>
  );
}

export function SkeletonLine({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-lg bg-[#F1E8FA] animate-pulse', className)}
    />
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Annuler',
  variant = 'danger',
  loading = false,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0920]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white border border-[#E8DEF2] p-6 shadow-brand-overlay">
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-modal-title" className="text-lg font-bold text-[#25005B]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la boîte de confirmation"
            className="mq-focusable min-w-[40px] min-h-[40px] rounded-xl inline-flex items-center justify-center text-[#5C5170] hover:bg-[#F7ECFF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-2 text-sm text-[#5C5170] leading-relaxed">{description}</p>
        {children ? <div className="mt-4">{children}</div> : null}
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ToastLiveRegion({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'success'
            ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
            : toast.tone === 'error'
              ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#881337]'
              : 'border-[#E8DEF2] bg-white text-[#0D0920]';

        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto rounded-2xl border p-4 shadow-lg flex items-start gap-3',
              toneStyles
            )}
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-xs opacity-85 leading-relaxed">{toast.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Fermer la notification"
              className="mq-focusable p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
