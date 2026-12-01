import React from 'react';
import { PRIORITY_MAP, STATUS_MAP } from '../utils/format';

export function StatusBadge({ status }) {
  const key = String(status || '').toUpperCase();
  const meta = STATUS_MAP[key] || { label: status || '—', cls: '' };
  return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
}

export function PriorityBadge({ priority }) {
  const key = String(priority || '').toUpperCase();
  const meta = PRIORITY_MAP[key] || { label: priority || '—', cls: '' };
  return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
}
