import { CheckCircleFilled, ExperimentOutlined, ReloadOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel } from '@umijs/max';
import { Button, Col, Drawer, List, message, Progress, Row, Space, Table, Tag, Typography } from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { SemanticStatusPill, type PillTone } from '@/components/Domain/SemanticStatusPill';
import { ThreeTierDeliveryTopology } from '@/components/Domain/ThreeTierDeliveryTopology';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { DeliveryRecord } from '@/types/domain';

const { Text } = Typography;

function deliveryStatusMeta(status: DeliveryRecord['overallStatus']): {
  tone: PillTone;
  label: string;
} {
  switch (status) {
    case 'synced':
      return { tone: 'success', label: '已一致' };
    case 'rolling_out':
    case 'pulling':
      return { tone: 'warning', label: '区域执行中' };
    case 'pending_approval':
      return { tone: 'warning', label: '待合规审批' };
    case 'blocked':
    case 'drifted':
      return { tone: 'error', label: '异常/漂移' };
    default:
      return { tone: 'neutral', label: '已签发' };
  }
}

const GlobalDeliveryOverviewPage: React.FC = () => {
  const { state, runDeliveryAction, resetToBlankOnboarding, restoreDemoWorkspace } =
    useModel('portalModel');
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryRecord | null>(null);
  const access = computeAccess(state.currentUser);
  const { isMobile, getDrawerWidth } = useResponsiveViewport();
  const regionFilter = state.currentUser.activeRegionId;

  const filteredDeliveries = useMemo(
    () =>
      regionFilter === 'all'
        ? state.deliveries
        : state.deliveries.filter((d) => d.regionPlaneId === regionFilter),
    [regionFilter, state.deliveries],
  );

  const onboardingSteps = [
    { label: '1. 注册区域执行面', done: state.regionPlanes.length > 0, path: '/infra/planes' },
    { label: '2. 纳管外部 K8s 集群', done: state.clusters.length > 0, path: '/infra/clusters' },
    { label: '3. 绑定环境 Namespace', done: state.environments.length > 0, path: '/infra/environments' },
    { label: '4. 预置构建安全基线', done: state.baseImages.length > 0 && state.signingKeys.length > 0, path: '/build/baselines' },
    { label: '5. 定义应用或引入组件', done: state.applications.length > 0 || state.components.length > 0, path: '/build/apps' },
    { label: '6. 产出已签名合规制品', done: state.artifacts.length > 0, path: '/build/artifacts' },
    { label: '7. 发起首次跨境交付', done: state.deliveries.length > 0, path: '/delivery/apps' },
  ];
  const completedCount = onboardingSteps.filter((s) => s.done).length;
  const onboardingPct = Math.round((completedCount / onboardingSteps.length) * 100);

  const pendingApprovals = state.approvals.filter((a) => a.status === 'pending');
  const activeDrifts = state.drifts.filter((d) => d.status === 'drifted').length;
  const revokedArtifacts = state.artifacts.filter((a) => a.lifecycleStatus === 'revoked').length;
  const onlinePlanesCount = state.regionPlanes.filter(
    (p) => p.status === 'online' || p.status === 'delayed',
  ).length;
  const managedClustersCount = state.clusters.filter((c) => c.onboardStatus === 'managed').length;

  const activeSelectedDelivery = selectedDelivery
    ? state.deliveries.find((d) => d.id === selectedDelivery.id) ?? selectedDelivery
    : null;

  return (
    <PageContainer
      title="态势总览"
      subTitle="多区域交付全局核心指标、0→1 冷启动引导与待办入口"
      extra={[
        <AccessGuardWrapper key="blank" allowed={!access.isReadOnlyGlobal}>
          {state.isBlankOnboardingMode ? (
            <Button
              icon={<ReloadOutlined />}
              onClick={() => {
                restoreDemoWorkspace();
                message.success('已恢复完整预置演示场景数据');
              }}
            >
              恢复演示场景
            </Button>
          ) : (
            <Button
              icon={<ExperimentOutlined />}
              onClick={() => {
                resetToBlankOnboarding();
                message.info('已切换至 0→1 空白冷启动态，可按引导逐项验证全部预置数据录入闭环');
              }}
            >
              0→1 冷启动空白态
            </Button>
          )}
        </AccessGuardWrapper>,
      ]}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* 0 -> 1 Cold-Start Onboarding Checklist (shown when incomplete) */}
        {completedCount < onboardingSteps.length && (
          <div className="cndp-panel" style={{ padding: 18 }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                marginBottom: 10,
              }}
            >
              <Text strong style={{ fontSize: 15 }}>
                0 → 1 平台冷启动初始化引导（{completedCount} / {onboardingSteps.length} 已就绪）
              </Text>
              <Progress percent={onboardingPct} size="small" style={{ width: isMobile ? '100%' : 180 }} />
            </div>
            <Space wrap size={[8, 8]}>
              {onboardingSteps.map((step) => (
                <Button
                  key={step.label}
                  size="small"
                  type={step.done ? 'default' : 'primary'}
                  ghost={!step.done}
                  icon={step.done ? <CheckCircleFilled style={{ color: 'var(--cndp-success)' }} /> : undefined}
                  onClick={() => history.push(step.path)}
                >
                  {step.label}
                </Button>
              ))}
            </Space>
          </div>
        )}

        {/* Slimmed 4 KPI Cards */}
        <Row gutter={[12, 12]}>
          <Col xs={12} sm={12} lg={6}>
            <div
              className="cndp-panel"
              style={{ padding: isMobile ? '12px' : '14px 16px', cursor: 'pointer', height: '100%' }}
              onClick={() => history.push('/infra/planes')}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>
                区域执行面在线
              </Text>
              <div className="cndp-tabular" style={{ fontSize: isMobile ? 20 : 24, fontWeight: 600, marginTop: 4 }}>
                {onlinePlanesCount} / {state.regionPlanes.length}
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                点击管理执行面注册与证书
              </Text>
            </div>
          </Col>

          <Col xs={12} sm={12} lg={6}>
            <div
              className="cndp-panel"
              style={{ padding: isMobile ? '12px' : '14px 16px', cursor: 'pointer', height: '100%' }}
              onClick={() => history.push('/infra/clusters')}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>
                纳管 K8s 集群
              </Text>
              <div className="cndp-tabular" style={{ fontSize: isMobile ? 20 : 24, fontWeight: 600, marginTop: 4 }}>
                {managedClustersCount} 个
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                已绑定 {state.environments.length} 个环境 Namespace
              </Text>
            </div>
          </Col>

          <Col xs={12} sm={12} lg={6}>
            <div
              className="cndp-panel"
              style={{ padding: isMobile ? '12px' : '14px 16px', cursor: 'pointer', height: '100%' }}
              onClick={() => history.push('/delivery/drift')}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>
                漂移与 CVE 安全召回
              </Text>
              <div
                className="cndp-tabular"
                style={{
                  fontSize: isMobile ? 18 : 24,
                  fontWeight: 600,
                  marginTop: 4,
                  color: activeDrifts + revokedArtifacts > 0 ? 'var(--cndp-error)' : undefined,
                }}
              >
                {activeDrifts} 漂移 · {revokedArtifacts} 召回
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                点击前往漂移巡检与升级
              </Text>
            </div>
          </Col>

          <Col xs={12} sm={12} lg={6}>
            <div
              className="cndp-panel"
              style={{ padding: isMobile ? '12px' : '14px 16px', cursor: 'pointer', height: '100%' }}
              onClick={() => access.canViewApprovals && history.push('/governance/approvals')}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>
                待处理合规审批
              </Text>
              <div
                className="cndp-tabular"
                style={{
                  fontSize: isMobile ? 20 : 24,
                  fontWeight: 600,
                  marginTop: 4,
                  color: pendingApprovals.length > 0 ? 'var(--cndp-warning)' : undefined,
                }}
              >
                {pendingApprovals.length} 单
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                跨境发布 / 集群纳管 / 入队审批
              </Text>
            </div>
          </Col>
        </Row>

        {/* Focused Two-Column Actionable Feed (Zero redundant tables) */}
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={16}>
            <div className="cndp-panel" style={{ padding: isMobile ? 12 : 16 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <Text strong style={{ fontSize: 15 }}>
                  最新三段式跨境交付流水
                </Text>
                <Button type="link" size="small" onClick={() => history.push('/delivery/pipelines')}>
                  全部流水
                </Button>
              </div>
              {isMobile ? (
                filteredDeliveries.length === 0 ? (
                  <Text type="secondary">暂无交付流水记录</Text>
                ) : (
                  <div className="cndp-mobile-card-list" data-testid="overview-mobile-cards">
                    {filteredDeliveries.slice(0, 5).map((r) => {
                      const m = deliveryStatusMeta(r.overallStatus);
                      return (
                        <div
                          key={r.id}
                          className="cndp-mobile-card"
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedDelivery(r)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setSelectedDelivery(r);
                          }}
                        >
                          <div className="cndp-mobile-card-header">
                            <Space size={6} wrap>
                              <span className="cndp-mono" style={{ fontWeight: 600 }}>
                                {r.assetName}
                              </span>
                              <Tag style={{ marginInlineEnd: 0 }}>{r.version}</Tag>
                            </Space>
                            <SemanticStatusPill tone={m.tone} label={m.label} compact />
                          </div>
                          <div className="cndp-mobile-card-meta cndp-mono">
                            <span>{r.id}</span>
                            <span>
                              {r.envIdentifier} · {r.clusterName}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <Table
                  size="small"
                  rowKey="id"
                  scroll={{ x: 'max-content' }}
                  pagination={false}
                  locale={{ emptyText: '暂无交付流水记录' }}
                  dataSource={filteredDeliveries.slice(0, 5)}
                  onRow={(r) => ({ onClick: () => setSelectedDelivery(r), style: { cursor: 'pointer' } })}
                  columns={[
                    {
                      title: '单号',
                      dataIndex: 'id',
                      render: (id: string) => <span className="cndp-mono">{id}</span>,
                    },
                    {
                      title: '资产 / 版本',
                      render: (_: unknown, r: DeliveryRecord) => (
                        <Space size={6}>
                          <span className="cndp-mono">{r.assetName}</span>
                          <Tag>{r.version}</Tag>
                        </Space>
                      ),
                    },
                    {
                      title: '环境 / 集群',
                      render: (_: unknown, r: DeliveryRecord) => (
                        <span className="cndp-mono">
                          {r.envIdentifier} · {r.clusterName}
                        </span>
                      ),
                    },
                    {
                      title: '状态',
                      dataIndex: 'overallStatus',
                      render: (st: DeliveryRecord['overallStatus']) => {
                        const m = deliveryStatusMeta(st);
                        return <SemanticStatusPill tone={m.tone} label={m.label} compact />;
                      },
                    },
                  ]}
                />
              )}
            </div>
          </Col>

          <Col xs={24} lg={8}>
            <div className="cndp-panel" style={{ padding: 16, height: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <Text strong style={{ fontSize: 15 }}>
                  待我处理审批 ({pendingApprovals.length})
                </Text>
                {access.canViewApprovals && (
                  <Button type="link" size="small" onClick={() => history.push('/governance/approvals')}>
                    审批中心
                  </Button>
                )}
              </div>
              <List
                size="small"
                dataSource={pendingApprovals.slice(0, 4)}
                locale={{ emptyText: '当前无待审批单据' }}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      title={<Text style={{ fontSize: 13 }}>{item.title}</Text>}
                      description={
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {item.complianceSummary}
                        </Text>
                      }
                    />
                  </List.Item>
                )}
              />
            </div>
          </Col>
        </Row>
      </div>

      <Drawer
        title={
          activeSelectedDelivery
            ? `三段式交付追踪 · ${activeSelectedDelivery.id} (${activeSelectedDelivery.assetName})`
            : '交付详情'
        }
        width={getDrawerWidth(920)}
        open={Boolean(activeSelectedDelivery)}
        onClose={() => setSelectedDelivery(null)}
        destroyOnClose
      >
        {activeSelectedDelivery && (
          <ThreeTierDeliveryTopology
            record={activeSelectedDelivery}
            canOperate={access.canMutateApp(activeSelectedDelivery.assetId)}
            canApprove={access.canApproveRequests}
            onAction={runDeliveryAction}
          />
        )}
      </Drawer>
    </PageContainer>
  );
};

export default GlobalDeliveryOverviewPage;
