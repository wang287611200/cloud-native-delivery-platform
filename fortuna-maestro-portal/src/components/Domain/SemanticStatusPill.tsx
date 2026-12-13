import {
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled,
  ExclamationCircleFilled,
  SyncOutlined,
} from '@ant-design/icons';
import React from 'react';

export type PillTone = 'success' | 'processing' | 'warning' | 'error' | 'neutral' | 'crossBorder';

interface SemanticStatusPillProps {
  tone: PillTone;
  label: string;
  compact?: boolean;
}

const TONE_STYLE: Record<
  PillTone,
  { color: string; background: string; border: string; icon: React.ReactNode }
> = {
  success: {
    color: 'var(--cndp-success)',
    background: 'var(--cndp-success-bg)',
    border: 'var(--cndp-success-border)',
    icon: <CheckCircleFilled style={{ fontSize: 12 }} />,
  },
  processing: {
    color: 'var(--cndp-primary)',
    background: 'var(--cndp-primary-soft-bg)',
    border: 'var(--cndp-processing-border)',
    icon: <SyncOutlined spin style={{ fontSize: 12 }} />,
  },
  warning: {
    color: 'var(--cndp-warning)',
    background: 'var(--cndp-warning-bg)',
    border: 'var(--cndp-warning-border)',
    icon: <ExclamationCircleFilled style={{ fontSize: 12 }} />,
  },
  error: {
    color: 'var(--cndp-error)',
    background: 'var(--cndp-error-bg)',
    border: 'var(--cndp-error-border)',
    icon: <CloseCircleFilled style={{ fontSize: 12 }} />,
  },
  crossBorder: {
    color: 'var(--cndp-cross-border)',
    background: 'var(--cndp-cross-border-bg)',
    border: 'var(--cndp-cross-border-line)',
    icon: <ClockCircleFilled style={{ fontSize: 12 }} />,
  },
  neutral: {
    color: 'var(--cndp-text-secondary)',
    background: 'var(--cndp-bg-subtle)',
    border: 'var(--cndp-border)',
    icon: <ClockCircleFilled style={{ fontSize: 12 }} />,
  },
};

export const SemanticStatusPill: React.FC<SemanticStatusPillProps> = ({
  tone,
  label,
  compact = false,
}) => {
  const style = TONE_STYLE[tone];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: compact ? '1px 8px' : '2px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 500,
        lineHeight: '18px',
        whiteSpace: 'nowrap',
        color: style.color,
        background: style.background,
        border: `1px solid ${style.border}`,
      }}
    >
      {style.icon}
      <span>{label}</span>
    </span>
  );
};
