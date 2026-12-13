import React from 'react';
import { SemanticStatusPill, type PillTone } from '@/components/Domain/SemanticStatusPill';
import type {
  ApplicationLifecycleStatus,
  ArtifactVersionLifecycleStatus,
  ComponentCatalogLifecycleStatus,
} from '@/types/domain';

const APP_LIFECYCLE_META: Record<ApplicationLifecycleStatus, { tone: PillTone; label: string }> = {
  draft: { tone: 'neutral', label: '筹备草稿' },
  developing: { tone: 'processing', label: '开发迭代' },
  active: { tone: 'success', label: '正式运行' },
  frozen: { tone: 'warning', label: '变更冻结' },
  decommissioned: { tone: 'error', label: '下线归档' },
};

const COMP_CATALOG_META: Record<ComponentCatalogLifecycleStatus, { tone: PillTone; label: string }> =
  {
    evaluating: { tone: 'neutral', label: '引入评估' },
    certified_available: { tone: 'success', label: '认证可用' },
    deprecated: { tone: 'warning', label: '待替换弃用' },
    retired: { tone: 'error', label: '全局下线' },
  };

const ARTIFACT_META: Record<ArtifactVersionLifecycleStatus, { tone: PillTone; label: string }> = {
  candidate: { tone: 'neutral', label: '候选构建' },
  certified: { tone: 'success', label: '已签认证' },
  revoked: { tone: 'error', label: '安全召回' },
  eol: { tone: 'warning', label: 'EOL 停维' },
};

export const AppLifecycleBadge: React.FC<{
  status: ApplicationLifecycleStatus;
  compact?: boolean;
}> = ({ status, compact = true }) => {
  const meta = APP_LIFECYCLE_META[status];
  return <SemanticStatusPill tone={meta.tone} label={meta.label} compact={compact} />;
};

export const ComponentCatalogBadge: React.FC<{
  status: ComponentCatalogLifecycleStatus;
  compact?: boolean;
}> = ({ status, compact = true }) => {
  const meta = COMP_CATALOG_META[status];
  return <SemanticStatusPill tone={meta.tone} label={meta.label} compact={compact} />;
};

export const ArtifactLifecycleBadge: React.FC<{
  status: ArtifactVersionLifecycleStatus;
  compact?: boolean;
}> = ({ status, compact = true }) => {
  const meta = ARTIFACT_META[status];
  return <SemanticStatusPill tone={meta.tone} label={meta.label} compact={compact} />;
};
