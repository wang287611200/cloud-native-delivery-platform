import {
  ArrowDownOutlined,
  ArrowRightOutlined,
  CloudServerOutlined,
  CloudUploadOutlined,
  DeploymentUnitOutlined,
  FileProtectOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Button, Space, Tag, Typography } from 'antd';
import React from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { SemanticStatusPill, type PillTone } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import type { DeliveryAction } from '@/services/domainRules';
import type { DeliveryRecord } from '@/types/domain';

const { Text } = Typography;

interface ThreeTierDeliveryTopologyProps {
  record: DeliveryRecord;
  canOperate: boolean;
  canApprove: boolean;
  onAction?: (deliveryId: string, action: DeliveryAction) => void;
  onInspectEvidence?: (record: DeliveryRecord) => void;
  footer?: React.ReactNode;
}

function getControlPlaneBadge(record: DeliveryRecord): { tone: PillTone; label: string } {
  if (record.controlPlane.approvalStatus === 'approved') {
    return { tone: 'success', label: '已签发' };
  }
  if (record.controlPlane.approvalStatus === 'pending') {
    return { tone: 'warning', label: '待审批' };
  }
  return { tone: 'error', label: '已驳回' };
}

function getExecutionPlaneBadge(record: DeliveryRecord): { tone: PillTone; label: string } {
  switch (record.executionPlane.status) {
    case 'synced':
      return { tone: 'success', label: '同步完成' };
    case 'pulling':
    case 'applying':
      return { tone: 'warning', label: '拉取执行' };
    case 'failed':
      return { tone: 'error', label: '执行异常' };
    default:
      return { tone: 'neutral', label: '等待拉取' };
  }
}

function getClusterBadge(record: DeliveryRecord): { tone: PillTone; label: string } {
  if (record.overallStatus === 'synced') {
    return { tone: 'success', label: '已一致' };
  }
  if (record.overallStatus === 'rolling_out' || record.overallStatus === 'pulling') {
    return { tone: 'warning', label: '滚动落地' };
  }
  if (record.overallStatus === 'drifted') {
    return { tone: 'error', label: '状态漂移' };
  }
  return { tone: 'neutral', label: '等待变更' };
}

const INTENT_KIND_LABELS: Record<DeliveryRecord['intentKind'], { color: string; text: string }> = {
  release: { color: 'blue', text: '版本发布' },
  routine_change: { color: 'cyan', text: '日常变更' },
  uninstall: { color: 'red', text: '安全卸载' },
  reconcile: { color: 'purple', text: '漂移纠偏' },
};

export const ThreeTierDeliveryTopology: React.FC<ThreeTierDeliveryTopologyProps> = ({
  record,
  canOperate,
  canApprove,
  onAction,
  onInspectEvidence,
  footer,
}) => {
  const { isMobile, isTablet } = useResponsiveViewport();
  const isStacked = isMobile || isTablet;
  const stage1 = getControlPlaneBadge(record);
  const stage2 = getExecutionPlaneBadge(record);
  const stage3 = getClusterBadge(record);

  const gateLabel =
    record.complianceGate.policyDecision === 'allow'
      ? '合规门禁: 通过'
      : record.complianceGate.policyDecision === 'pending'
        ? '合规门禁: 待审批'
        : '合规门禁: 拦截';

  const gateColor =
    record.complianceGate.policyDecision === 'allow'
      ? 'var(--cndp-success)'
      : record.complianceGate.policyDecision === 'pending'
        ? 'var(--cndp-warning)'
        : 'var(--cndp-error)';

  return (
    <div className="cndp-panel" style={{ padding: '16px 20px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <Space size={8} wrap>
          <Text strong style={{ fontSize: 15 }}>
            三段式跨境交付链路追踪
          </Text>
          <Tag color={INTENT_KIND_LABELS[record.intentKind].color}>
            {INTENT_KIND_LABELS[record.intentKind].text}
          </Tag>
          <Text type="secondary" className="cndp-mono" style={{ fontSize: 13 }}>
            {record.id} · {record.envIdentifier}
          </Text>
        </Space>

        <Space size={8} wrap>
          <AccessGuardWrapper allowed={canApprove && record.overallStatus === 'pending_approval'}>
            <Button
              type="primary"
              size="small"
              onClick={() => onAction?.(record.id, 'approve')}
            >
              审批并签发意图
            </Button>
          </AccessGuardWrapper>

          <AccessGuardWrapper
            allowed={
              canOperate &&
              (record.overallStatus === 'pulling' || record.overallStatus === 'rolling_out')
            }
          >
            <Button
              size="small"
              onClick={() => onAction?.(record.id, 'complete_rollout')}
            >
              确认集群落地一致
            </Button>
          </AccessGuardWrapper>

          {onInspectEvidence && (
            <Button
              type="link"
              size="small"
              icon={<FileProtectOutlined />}
              onClick={() => onInspectEvidence(record)}
            >
              查看合规证据
            </Button>
          )}

          <AccessGuardWrapper allowed={canOperate}>
            <Button
              type="link"
              size="small"
              icon={<RollbackOutlined />}
              onClick={() => onAction?.(record.id, 'rollback')}
            >
              版本回滚
            </Button>
          </AccessGuardWrapper>
        </Space>
      </div>

      {/* Unified 3-Tier Stage Cards + Inline Cross-Border Compliance Boundary */}
      <div className="cndp-tier-flow" data-testid="three-tier-flow">
        {/* Stage 1: Global Control Plane */}
        <div className="cndp-tier-card" data-testid="tier-card-control-plane">
          <div className="cndp-tier-card-header">
            <Space size={6}>
              <CloudUploadOutlined style={{ color: 'var(--cndp-primary)', fontSize: 15 }} />
              <Text strong style={{ fontSize: 13 }}>
                1. 全局控制面
              </Text>
            </Space>
            <SemanticStatusPill tone={stage1.tone} label={stage1.label} compact />
          </div>
          <div className="cndp-tier-card-body">
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">交付版本</span>
              <span className="cndp-tier-value cndp-mono">{record.controlPlane.version}</span>
            </div>
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">审批结论</span>
              <span className="cndp-tier-value">{record.controlPlane.approver}</span>
            </div>
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">意图签名</span>
              <span className="cndp-tier-value cndp-mono">{record.controlPlane.signature}</span>
            </div>
          </div>
        </div>

        {/* Connector 1 -> 2: Cross-Border Boundary & Inline Compliance Gate */}
        <div className="cndp-boundary-connector">
          {record.isCrossBorder && <div className="cndp-boundary-line" />}
          <span
            style={{
              position: 'relative',
              zIndex: 1,
              fontSize: 11,
              fontWeight: 600,
              color: record.isCrossBorder ? 'var(--cndp-cross-border)' : 'var(--cndp-text-muted)',
              background: 'var(--cndp-bg-surface)',
              padding: '2px 6px',
              borderRadius: 4,
              marginBottom: 6,
              whiteSpace: 'nowrap',
            }}
          >
            {record.isCrossBorder ? '跨境合规边界 · 单向 Pull' : '国内域 · 单向 Pull'}
          </span>

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              color: 'var(--cndp-border-strong)',
              marginBottom: 6,
            }}
          >
            {isStacked ? (
              <ArrowDownOutlined style={{ fontSize: 13, color: 'var(--cndp-cross-border)' }} />
            ) : (
              <>
                <div style={{ flex: 1, height: 1, background: 'var(--cndp-border-strong)' }} />
                <ArrowRightOutlined style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }} />
              </>
            )}
          </div>

          <span
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 11,
              fontWeight: 500,
              color: gateColor,
              background: 'var(--cndp-bg-surface)',
              border: '1px solid var(--cndp-border-strong)',
              borderRadius: 999,
              padding: '2px 10px',
              whiteSpace: 'nowrap',
            }}
          >
            <SafetyCertificateOutlined />
            {gateLabel}
          </span>
        </div>

        {/* Stage 2: Regional Execution Plane */}
        <div className="cndp-tier-card" data-testid="tier-card-execution-plane">
          <div className="cndp-tier-card-header">
            <Space size={6}>
              <CloudServerOutlined style={{ color: 'var(--cndp-primary)', fontSize: 15 }} />
              <Text strong style={{ fontSize: 13 }}>
                2. 区域执行面
              </Text>
            </Space>
            <SemanticStatusPill tone={stage2.tone} label={stage2.label} compact />
          </div>
          <div className="cndp-tier-card-body">
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">执行节点</span>
              <span className="cndp-tier-value cndp-mono">{record.executionPlane.planeId}</span>
            </div>
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">拉取延迟</span>
              <span className="cndp-tier-value cndp-mono">
                {record.executionPlane.pullLatencySec}s (单向)
              </span>
            </div>
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">执行进度</span>
              <span className="cndp-tier-value cndp-mono">
                {record.executionPlane.progressPct}%{' '}
                {record.executionPlane.status === 'synced' ? '已完成' : '同步中'}
              </span>
            </div>
          </div>
        </div>

        {/* Connector 2 -> 3 */}
        <div className="cndp-stage-connector">
          <span style={{ fontSize: 11, color: 'var(--cndp-text-muted)', whiteSpace: 'nowrap' }}>
            资源下发
          </span>
          {isStacked ? (
            <ArrowDownOutlined style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }} />
          ) : (
            <div
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <div style={{ flex: 1, height: 1, background: 'var(--cndp-border-strong)' }} />
              <ArrowRightOutlined style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }} />
            </div>
          )}
        </div>

        {/* Stage 3: Managed Cluster */}
        <div className="cndp-tier-card" data-testid="tier-card-managed-cluster">
          <div className="cndp-tier-card-header">
            <Space size={6}>
              <DeploymentUnitOutlined style={{ color: 'var(--cndp-primary)', fontSize: 15 }} />
              <Text strong style={{ fontSize: 13 }}>
                3. 纳管集群
              </Text>
            </Space>
            <SemanticStatusPill tone={stage3.tone} label={stage3.label} compact />
          </div>
          <div className="cndp-tier-card-body">
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">目标集群</span>
              <span className="cndp-tier-value cndp-mono">{record.managedCluster.clusterName}</span>
            </div>
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">命名空间</span>
              <span className="cndp-tier-value cndp-mono">{record.managedCluster.namespace}</span>
            </div>
            <div className="cndp-tier-row">
              <span className="cndp-tier-label">实例状态</span>
              <span className="cndp-tier-value cndp-mono">
                {record.managedCluster.readyPods}/{record.managedCluster.desiredPods} Ready ·{' '}
                {record.managedCluster.driftStatus === 'none' ? '无漂移' : '漂移'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {footer && <div className="cndp-topology-footer">{footer}</div>}
    </div>
  );
};
