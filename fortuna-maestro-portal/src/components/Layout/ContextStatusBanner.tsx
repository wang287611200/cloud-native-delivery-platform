import {
  ExclamationCircleOutlined,
  EyeOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Space, Typography } from 'antd';
import React from 'react';
import { computeAccess } from '@/services/domainRules';
import type { CurrentUserContext, RegionPlane } from '@/types/domain';

const { Text } = Typography;

interface ContextStatusBannerProps {
  currentUser: CurrentUserContext;
  regionPlanes: RegionPlane[];
}

export const ContextStatusBanner: React.FC<ContextStatusBannerProps> = ({
  currentUser,
  regionPlanes,
}) => {
  const access = computeAccess(currentUser);
  const delayedPlanes = regionPlanes.filter((p) => p.status !== 'online');

  if (access.isAuditor) {
    return (
      <div
        role="status"
        style={{
          padding: '8px 24px',
          background: 'var(--cndp-cross-border-bg)',
          borderBottom: '1px solid var(--cndp-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Space size={8}>
          <SafetyCertificateOutlined style={{ color: 'var(--cndp-cross-border)' }} />
          <Text strong style={{ fontSize: 13, color: 'var(--cndp-cross-border)' }}>
            审计员只读模式
          </Text>
          <Text style={{ fontSize: 13, color: 'var(--cndp-text-secondary)' }}>
            当前拥有全局跨境交付与权限变更审计视野，所有业务写操作已锁定禁用。
          </Text>
        </Space>
      </div>
    );
  }

  if (access.isExternalGuest) {
    return (
      <div
        role="status"
        style={{
          padding: '8px 24px',
          background: 'var(--cndp-warning-bg)',
          borderBottom: '1px solid var(--cndp-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Space size={8}>
          <EyeOutlined style={{ color: 'var(--cndp-warning)' }} />
          <Text strong style={{ fontSize: 13, color: 'var(--cndp-warning)' }}>
            受邀外部游客 · 只读视图
          </Text>
          <Text style={{ fontSize: 13, color: 'var(--cndp-text-secondary)' }}>
            仅可查看受邀授权应用（order-service），已自动隔离其他团队、集群与写操作入口。
          </Text>
        </Space>
      </div>
    );
  }

  if (delayedPlanes.length > 0) {
    return (
      <div
        role="status"
        style={{
          padding: '6px 24px',
          background: 'var(--cndp-warning-bg)',
          borderBottom: '1px solid var(--cndp-border)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <ExclamationCircleOutlined style={{ color: 'var(--cndp-warning)' }} />
        <Text style={{ fontSize: 12, color: 'var(--cndp-text-primary)' }}>
          区域执行面同步提示：
          <span className="cndp-mono" style={{ fontWeight: 600 }}>
            {delayedPlanes.map((p) => `${p.name} (${p.heartbeatLatencySec}s)`).join('、')}
          </span>{' '}
          当前存在轻微跨境拉取延迟，交付意图仍按序安全同步。
        </Text>
      </div>
    );
  }

  return null;
};
