import React from 'react';
import styles from './KpiCard.module.css';

interface KpiCardProps {
  label: string;
  value: string | number;
  meta?: string;
  tone?: 'default' | 'positive' | 'negative';
  icon?: React.ReactNode;
}

export function KpiCard({ label, value, meta, tone = 'default', icon }: KpiCardProps) {
  return (
    <div className={styles.kpi}>
      <div className={styles.top}>
        <span className={styles.label}>{label}</span>
        {icon && <span className={styles.iconWrap}>{icon}</span>}
      </div>
      <div className={styles.value}>{value}</div>
      {meta && (
        <div
          className={`${styles.meta} ${
            tone === 'positive' ? styles.positive : tone === 'negative' ? styles.negative : ''
          }`}
        >
          {meta}
        </div>
      )}
    </div>
  );
}
