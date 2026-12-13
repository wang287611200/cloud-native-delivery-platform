import { RocketOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel } from '@umijs/max';
import { Button, Input, Space, Table, Tag, Typography } from 'antd';
import React, { useMemo, useState } from 'react';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { AppLifecycleBadge } from '@/components/Domain/LifecycleStatusBadge';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { ApplicationRecord } from '@/types/domain';

const { Text } = Typography;

const AppDeliveryListPage: React.FC = () => {
  const { state } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { isMobile } = useResponsiveViewport();
  const [keyword, setKeyword] = useState('');

  const visibleApps = useMemo(() => {
    const base = access.isExternalGuest
      ? state.applications.filter((app) =>
          state.currentUser.authorizedGuestAppIds.includes(app.id),
        )
      : state.applications;
    if (!keyword.trim()) return base;
    return base.filter((a) =>
      `${a.name} ${a.description}`.toLowerCase().includes(keyword.toLowerCase()),
    );
  }, [access.isExternalGuest, keyword, state.applications, state.currentUser.authorizedGuestAppIds]);

  return (
    <PageContainer
      title="应用交付"
      tags={<DataProvenanceTag kind="workflow_generated" detail="跨境意图交付台" />}
      subTitle="选择业务应用进入独立跨境交付工作台（查看多环境链路、集群运行资源与 KMS 配置）"
    >
      <div className="cndp-panel" style={{ padding: isMobile ? 12 : 16 }}>
        <div className="cndp-filter-bar" style={{ marginBottom: 14 }}>
          <Input
            allowClear
            placeholder="搜索应用名称..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 260 }}
          />
        </div>

        {isMobile ? (
          <div className="cndp-mobile-card-list" data-testid="app-delivery-mobile-cards">
            {visibleApps.length === 0 ? (
              <Text type="secondary">
                暂无可交付应用，请先在「构建中心 → 应用管理」创建应用并构建签名制品
              </Text>
            ) : (
              visibleApps.map((r) => {
                const appDeliveries = state.deliveries.filter((d) => d.assetId === r.id);
                const hasPending = appDeliveries.some(
                  (d) => d.overallStatus === 'pending_approval',
                );
                const hasRolling = appDeliveries.some(
                  (d) => d.overallStatus === 'rolling_out' || d.overallStatus === 'pulling',
                );
                return (
                  <div
                    key={r.id}
                    className="cndp-mobile-card"
                    role="button"
                    tabIndex={0}
                    onClick={() => history.push(`/delivery/apps/${r.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        history.push(`/delivery/apps/${r.id}`);
                      }
                    }}
                  >
                    <div className="cndp-mobile-card-header">
                      <div>
                        <Space size={6} wrap>
                          <span className="cndp-mono" style={{ fontWeight: 600, fontSize: 15 }}>
                            {r.name}
                          </span>
                          <AppLifecycleBadge status={r.lifecycleStatus} />
                        </Space>
                        <div style={{ fontSize: 12, color: 'var(--cndp-text-secondary)', marginTop: 2 }}>
                          {r.description}
                        </div>
                      </div>
                      {hasRolling ? (
                        <SemanticStatusPill tone="warning" label="执行中" compact />
                      ) : hasPending ? (
                        <SemanticStatusPill tone="warning" label="待审批" compact />
                      ) : (
                        <SemanticStatusPill tone="success" label="运行稳定" compact />
                      )}
                    </div>
                    <Space size={4} wrap>
                      {r.envIdentifiers.map((env) => (
                        <Tag key={env} className="cndp-mono" style={{ marginInlineEnd: 0 }}>
                          {env}
                        </Tag>
                      ))}
                    </Space>
                    <div className="cndp-mobile-card-actions">
                      <Button
                        type="primary"
                        ghost
                        block
                        icon={<RocketOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          history.push(`/delivery/apps/${r.id}`);
                        }}
                      >
                        进入跨境交付台
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <Table
            rowKey="id"
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            locale={{ emptyText: '暂无可交付应用，请先在「构建中心 -> 应用管理」创建应用并构建签名制品' }}
            dataSource={visibleApps}
            onRow={(r) => ({
              onClick: () => history.push(`/delivery/apps/${r.id}`),
              style: { cursor: 'pointer' },
            })}
            columns={[
              {
                title: '业务应用',
                render: (_: unknown, r: ApplicationRecord) => (
                  <div>
                    <span className="cndp-mono" style={{ fontWeight: 600 }}>
                      {r.name}
                    </span>
                    <div style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                      {r.description}
                    </div>
                  </div>
                ),
              },
              {
                title: '生命周期',
                dataIndex: 'lifecycleStatus',
                width: 120,
                render: (st: ApplicationRecord['lifecycleStatus']) => (
                  <AppLifecycleBadge status={st} />
                ),
              },
              {
                title: '已挂载环境 (DeploymentTarget)',
                render: (_: unknown, r: ApplicationRecord) => (
                  <Space size={4} wrap>
                    {r.envIdentifiers.map((env) => (
                      <Tag key={env} className="cndp-mono">
                        {env}
                      </Tag>
                    ))}
                  </Space>
                ),
              },
              {
                title: '当前交付态势',
                render: (_: unknown, r: ApplicationRecord) => {
                  const appDeliveries = state.deliveries.filter((d) => d.assetId === r.id);
                  const hasPending = appDeliveries.some((d) => d.overallStatus === 'pending_approval');
                  const hasRolling = appDeliveries.some(
                    (d) => d.overallStatus === 'rolling_out' || d.overallStatus === 'pulling',
                  );
                  if (hasRolling) {
                    return <SemanticStatusPill tone="warning" label="区域拉取执行中" compact />;
                  }
                  if (hasPending) {
                    return <SemanticStatusPill tone="warning" label="待合规审批" compact />;
                  }
                  return <SemanticStatusPill tone="success" label="运行稳定" compact />;
                },
              },
              {
                title: '操作',
                width: 140,
                render: (_: unknown, r: ApplicationRecord) => (
                  <Button
                    type="link"
                    size="small"
                    icon={<RocketOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      history.push(`/delivery/apps/${r.id}`);
                    }}
                  >
                    进入交付台
                  </Button>
                ),
              },
            ]}
          />
        )}
      </div>
    </PageContainer>
  );
};

export default AppDeliveryListPage;
