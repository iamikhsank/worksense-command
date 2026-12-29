import { safeText } from '../utils/format';
import { Badge, type BadgeProps } from './tremor/Badge';

function resolveVariant(value: string): NonNullable<BadgeProps['variant']> {
  const key = value.toUpperCase();
  if (
    key === 'QA_PASSED' ||
    key === 'APPROVED_PROD' ||
    key === 'ACTIVE' ||
    key === 'RESOLVED' ||
    key === 'MERGED_DONE' ||
    key === 'QUEUED' ||
    key === 'DONE' ||
    key === 'DATASET'
  ) {
    return 'success';
  }
  if (
    key === 'READY_CLOUD' ||
    key === 'STAGING_DEPLOYED' ||
    key === 'CLOUD_F01' ||
    key === 'NEW' ||
    key === 'CONTENT' ||
    key === 'ACKNOWLEDGED'
  ) {
    return 'default';
  }
  if (
    key === 'READY_LOCAL' ||
    key === 'LOCAL_WIN' ||
    key === 'MEDIUM' ||
    key === 'WARNING' ||
    key === 'COMPETITOR' ||
    key === 'PENDING_REVIEW'
  ) {
    return 'warning';
  }
  if (
    key === 'QA_FAILED' ||
    key === 'NEEDS_HUMAN_REVIEW' ||
    key === 'HIGH' ||
    key === 'CRITICAL' ||
    key === 'OPEN'
  ) {
    return 'error';
  }
  if (key === 'PAUSED' || key === 'UI_REF') {
    return 'orange';
  }
  return 'neutral';
}

interface StatusBadgeProps {
  value: string;
  compact?: boolean;
  dot?: boolean;
}

export function StatusBadge({ value, compact = false, dot = true }: StatusBadgeProps) {
  const label = safeText(value, '-');
  const variant = resolveVariant(label);
  return (
    <Badge
      variant={variant}
      dot={dot}
      className={compact ? 'px-1.5 py-0 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'}
    >
      {label}
    </Badge>
  );
}
