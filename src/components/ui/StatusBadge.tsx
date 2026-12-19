import React from 'react';
import styles from './StatusBadge.module.css';

type Variant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const STATUS_MAP: Record<string, Variant> = {
  approved: 'success',
  posted: 'success',
  active: 'success',
  paid: 'success',
  pass: 'success',
  achieved: 'success',
  closed: 'success',
  resolved: 'success',
  verified: 'success',
  completed: 'success',
  submitted: 'info',
  in_progress: 'info',
  'in progress': 'info',
  planning: 'info',
  pending: 'warning',
  partial: 'warning',
  medium: 'warning',
  delayed: 'warning',
  'on hold': 'warning',
  draft: 'neutral',
  open: 'warning',
  cancelled: 'danger',
  canceled: 'danger',
  reversed: 'danger',
  rejected: 'danger',
  unpaid: 'danger',
  overdue: 'danger',
  fail: 'danger',
  high: 'danger',
  critical: 'danger',
  revoked: 'danger',
  expired: 'danger',
};

export function StatusBadge({ status, variant }: { status: string; variant?: Variant }) {
  const key = (status || '').toLowerCase().trim();
  const resolvedVariant = variant ?? STATUS_MAP[key] ?? 'neutral';
  const label = (status || '—').replace(/_/g, ' ');

  return (
    <span className={`${styles.badge} ${styles[resolvedVariant]}`}>
      <span className={styles.dot} />
      {label}
    </span>
  );
}
