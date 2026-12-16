import React, { useEffect, useId, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';

const STATUS_BADGE_MAP = {
  published: 'bg-[#9AC21E] text-[#14091E] border-[#14091E]',
  draft: 'bg-[#EAE5F0] text-[#14091E] border-[#14091E]',
  unpublished: 'bg-[#FFF3CD] text-[#5C4300] border-[#14091E]',
  scheduled: 'bg-[#F5E11B] text-[#14091E] border-[#14091E]',
  archived: 'bg-[#E2E8F0] text-[#475569] border-[#475569]',
  new: 'bg-[#E61C7A] text-white border-[#14091E]',
  in_review: 'bg-[#F26D1F] text-white border-[#14091E]',
  handled: 'bg-[#9AC21E] text-[#14091E] border-[#14091E]',
  super_admin: 'bg-[#5B1E84] text-[#F5E11B] border-[#14091E]',
  admin: 'bg-[#E61C7A] text-white border-[#14091E]',
  editor: 'bg-[#F5E11B] text-[#14091E] border-[#14091E]',
  active: 'bg-[#9AC21E] text-[#14091E] border-[#14091E]',
  inactive: 'bg-[#FEE2E2] text-[#991B1B] border-[#991B1B]',
};

export function AdminStatusBadge({ value, label, className = '' }) {
  const key = typeof value === 'string' ? value.toLowerCase() : '';
  const style =
    STATUS_BADGE_MAP[key] || 'da-inset da-text border-[var(--da-border)]';
  const text = label || (typeof value === 'string' ? value.replace(/_/g, ' ') : '—');
  return (
    <span
      className={`datara-mono-label inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${style} ${className}`}
    >
      {text}
    </span>
  );
}

export function AdminThemeToggle({ theme = 'light', onToggle, className = '' }) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`da-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded px-2.5 sm:px-3 py-1.5 text-xs font-bold ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[#F5E11B]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-[#5B1E84]" aria-hidden="true" />
      )}
      <span className="hidden md:inline">{isDark ? 'Light' : 'Dark'}</span>
    </button>
  );
}

export function AdminSearchInput({
  id,
  label = 'Search Loaded Page',
  value,
  onChange,
  placeholder = 'Search...',
  className = '',
}) {
  return (
    <div className={`min-w-[200px] flex-1 ${className}`}>
      <label
        htmlFor={id}
        className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider"
      >
        {label}
      </label>
      <div
        data-testid="datara-admin-search-box"
        className="datara-admin-search-box"
      >
        <Search
          data-testid="datara-admin-search-icon"
          className="datara-admin-search-icon"
          aria-hidden="true"
        />
        <input
          id={id}
          type="search"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="datara-admin-input datara-admin-search-input"
        />
      </div>
    </div>
  );
}

export function AdminAlert({ variant = 'info', title, message, onDismiss, className = '' }) {
  if (!message && !title) return null;

  const styles = {
    error: 'da-alert-error',
    success: 'da-alert-success',
    warning: 'da-alert-warning',
    info: 'da-alert-info',
  };

  const Icon = variant === 'error' ? AlertCircle : variant === 'success' ? CheckCircle2 : Info;
  const roleAttr = variant === 'error' || variant === 'warning' ? 'alert' : 'status';

  return (
    <div
      role={roleAttr}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={`flex items-start justify-between gap-3 rounded-lg border-2 px-4 py-3 text-sm ${
        styles[variant] || styles.info
      } ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          {title && <p className="font-bold leading-snug">{title}</p>}
          {message && <p className={title ? 'mt-0.5 leading-snug' : 'leading-snug'}>{message}</p>}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="rounded p-1 hover:bg-black/5"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * Accessible native <dialog> wrapper managed with showModal().
 * Uses native Esc handling and top-layer backdrop without role="dialog" duplication.
 */
export function AdminDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer = null,
  scrollableBody = true,
  maxWidthClass = 'w-full max-w-2xl',
  dismissOnBackdrop = false,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }, [open]);

  // Trap wheel chaining across top-layer dialog header, footer, backdrop, and scroll boundaries
  // without mutating root html/body overflow (preserving sticky dashboard chrome & scroll position).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return undefined;

    const canScrollInDirection = (el, deltaY) => {
      if (!el || deltaY === 0) return false;
      const { scrollTop, scrollHeight, clientHeight } = el;
      if (scrollHeight <= clientHeight + 1) return false;
      if (deltaY < 0) return scrollTop > 0;
      return scrollTop + clientHeight < scrollHeight - 1;
    };

    const handleWheel = (event) => {
      if (event.deltaY === 0) return;
      let node = event.target instanceof Element ? event.target : null;
      while (node && node !== dialog) {
        if (node instanceof HTMLElement) {
          const { overflowY } = window.getComputedStyle(node);
          if (
            (overflowY === 'auto' || overflowY === 'scroll') &&
            canScrollInDirection(node, event.deltaY)
          ) {
            return;
          }
        }
        node = node.parentElement;
      }
      event.preventDefault();
    };

    dialog.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      dialog.removeEventListener('wheel', handleWheel);
    };
  }, [open]);

  if (!open) return null;

  const handleCancel = (event) => {
    event.preventDefault();
    onClose?.();
  };

  const handleBackdropClick = (event) => {
    if (!dismissOnBackdrop) return;
    if (event.target === dialogRef.current) {
      onClose?.();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={`datara-admin-dialog rounded-lg ${maxWidthClass}`}
    >
      <header className="datara-admin-dialog-header flex shrink-0 items-start justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <h2 id={titleId} className="datara-heading da-text text-lg font-extrabold break-words">
            {title}
          </h2>
          {subtitle && <p className="da-muted mt-0.5 text-xs break-words">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="da-btn-icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>
      {scrollableBody ? (
        <div
          data-testid="datara-admin-dialog-body"
          className="datara-admin-dialog-body px-5 py-4"
        >
          {children}
        </div>
      ) : (
        children
      )}
      {footer && (
        <footer
          data-testid="datara-admin-dialog-footer"
          className="datara-admin-dialog-footer shrink-0 px-5 py-3.5"
        >
          {footer}
        </footer>
      )}
    </dialog>
  );
}

/**
 * Accessible confirmation modal for destructive operations (deletes, role revocations).
 */
export function ConfirmDialog({
  open,
  title = 'Confirm action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  busy = false,
  errorMessage = '',
  onConfirm,
  onCancel,
}) {
  return (
    <AdminDialog open={open} onClose={busy ? undefined : onCancel} title={title} maxWidthClass="w-full max-w-md">
      <div className="space-y-4">
        <p className="da-text text-sm leading-relaxed opacity-90">{message}</p>
        {errorMessage && <AdminAlert variant="error" message={errorMessage} />}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={onCancel}
            className="da-btn-secondary inline-flex min-h-[44px] items-center justify-center rounded px-4 py-2 text-sm font-bold disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex min-h-[44px] items-center justify-center rounded border-2 border-[var(--da-border)] px-4 py-2 text-sm font-bold shadow-[3px_3px_0_var(--da-shadow)] disabled:opacity-50 ${
              destructive
                ? 'bg-[#C41264] text-white hover:bg-[#9E0B4E]'
                : 'da-btn-primary'
            }`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </AdminDialog>
  );
}

export function PaginationBar({ page, pageSize, itemCount, hasMore, onPageChange }) {
  const from = itemCount === 0 ? 0 : page * pageSize + 1;
  const to = page * pageSize + itemCount;

  return (
    <div className="da-muted flex flex-wrap items-center justify-between gap-3 pt-3 text-xs">
      <p>
        Showing <span className="da-text font-bold">{from}</span>–
        <span className="da-text font-bold">{to}</span> (Page {page + 1})
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(0, page - 1))}
          disabled={page === 0}
          className="da-btn-secondary inline-flex min-h-[40px] items-center gap-1 rounded px-3 py-1.5 font-bold hover:!bg-[#F5E11B] hover:!text-[#14091E] disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={!hasMore}
          className="da-btn-secondary inline-flex min-h-[40px] items-center gap-1 rounded px-3 py-1.5 font-bold hover:!bg-[#F5E11B] hover:!text-[#14091E] disabled:opacity-40 disabled:pointer-events-none"
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
