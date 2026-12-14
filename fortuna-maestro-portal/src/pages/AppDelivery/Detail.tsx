import {
  ArrowLeftOutlined,
  ControlOutlined,
  HistoryOutlined,
  LinkOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel, useParams } from '@umijs/max';
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Drawer,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Result,
  Row,
  Select,
  Space,
  Steps,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { ClusterResourceStatusDrawer } from '@/components/Domain/ClusterResourceStatusDrawer';
import { ComplianceAuditEvidenceDrawer } from '@/components/Domain/ComplianceAuditEvidenceDrawer';
import { ConfigAndSecretRefEditor } from '@/components/Domain/ConfigAndSecretRefEditor';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { AppLifecycleBadge } from '@/components/Domain/LifecycleStatusBadge';
import { ObservabilityQuickLinks } from '@/components/Domain/ObservabilityQuickLinks';
import { SemanticStatusPill, type PillTone } from '@/components/Domain/SemanticStatusPill';
import { ThreeTierDeliveryTopology } from '@/components/Domain/ThreeTierDeliveryTopology';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { checkDeliveryComplianceBlock, computeAccess } from '@/services/domainRules';
import type { AuditLogEntry, DeliveryRecord, K8sResourceItem } from '@/types/domain';

const { Text } = Typography;

function envPill(status?: DeliveryRecord['overallStatus']): { tone: PillTone; label: string } {
  switch (status) {
    case 'synced':
      return { tone: 'success', label: '已一致' };
    case 'rolling_out':
    case 'pulling':
      return { tone: 'warning', label: '区域执行中' };
    case 'pending_approval':
      return { tone: 'warning', label: '待审批' };
    case 'blocked':
    case 'drifted':
      return { tone: 'error', label: '异常' };
    default:
      return { tone: 'neutral', label: '未交付' };
  }
}

const AppDeliveryDetailPage: React.FC = () => {
  const { appId } = useParams<{ appId: string }>();
  const {
    state,
    runDeliveryAction,
    createCrossBorderDelivery,
    saveEnvConfigOverride,
    attachDeploymentTarget,
  } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { isMobile, getDrawerWidth } = useResponsiveViewport();

  const activeApp = useMemo(() => {
    const found = state.applications.find((a) => a.id === appId);
    if (!found) return undefined;
    if (
      access.isExternalGuest &&
      !state.currentUser.authorizedGuestAppIds.includes(found.id)
    ) {
      return undefined;
    }
    return found;
  }, [access.isExternalGuest, appId, state.applications, state.currentUser.authorizedGuestAppIds]);

  const [selectedEnv, setSelectedEnv] = useState<string>('prod-sg');
  const [activeTab, setActiveTab] = useState<string>('chain');
  const [timelineDrawerOpen, setTimelineDrawerOpen] = useState(false);
  const [inspectResource, setInspectResource] = useState<K8sResourceItem | null>(null);
  const [inspectEvidence, setInspectEvidence] = useState<AuditLogEntry | null>(null);
  const [releaseDrawerOpen, setReleaseDrawerOpen] = useState(false);
  const [configDrawerOpen, setConfigDrawerOpen] = useState(false);
  const [attachEnvModalOpen, setAttachEnvModalOpen] = useState(false);
  const [scaleTarget, setScaleTarget] = useState<K8sResourceItem | null>(null);
  const [scaleReplicas, setScaleReplicas] = useState<number>(6);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [emergencyExemption, setEmergencyExemption] = useState(false);

  const [releaseForm] = Form.useForm();
  const [attachForm] = Form.useForm();

  const envCards = useMemo(() => {
    if (!activeApp) return [];
    return activeApp.envIdentifiers.map((envId) => {
      const envMeta = state.environments.find((e) => e.identifier === envId);
      const cluster = state.clusters.find((c) => c.id === envMeta?.clusterId);
      const delivery = state.deliveries.find(
        (d) => d.assetId === activeApp.id && d.envIdentifier === envId,
      );
      return {
        envIdentifier: envId,
        cluster,
        clusterName: cluster?.name ?? delivery?.clusterName ?? 'k8s-cn-shared-01',
        clusterId: cluster?.id ?? delivery?.clusterId ?? 'cls-cn-shared-01',
        regionPlaneId: cluster?.regionPlaneId ?? delivery?.regionPlaneId ?? 'cn-east-plane',
        isCrossBorder: envMeta?.isCrossBorder ?? delivery?.isCrossBorder ?? false,
        delivery,
      };
    });
  }, [activeApp, state.clusters, state.deliveries, state.environments]);

  const effectiveSelectedEnv = useMemo(() => {
    if (envCards.some((c) => c.envIdentifier === selectedEnv)) return selectedEnv;
    return envCards[0]?.envIdentifier ?? 'prod-sg';
  }, [envCards, selectedEnv]);

  const selectedEnvCard = envCards.find((c) => c.envIdentifier === effectiveSelectedEnv);

  const currentDelivery = useMemo(() => {
    if (!activeApp) return undefined;
    return state.deliveries.find(
      (d) => d.assetId === activeApp.id && d.envIdentifier === effectiveSelectedEnv,
    );
  }, [activeApp, effectiveSelectedEnv, state.deliveries]);

  const certifiedArtifacts = useMemo(() => {
    if (!activeApp) return [];
    return state.artifacts.filter(
      (a) => a.assetId === activeApp.id && a.lifecycleStatus === 'certified',
    );
  }, [activeApp, state.artifacts]);

  const activeComplianceBlock = useMemo(() => {
    if (!activeApp || !selectedEnvCard) return { blocked: false, allowEmergencyExemption: false };
    return checkDeliveryComplianceBlock({
      app: activeApp,
      envIdentifier: selectedEnvCard.envIdentifier,
      regionPlaneId: selectedEnvCard.regionPlaneId,
      freezeWindows: state.freezeWindows,
    });
  }, [activeApp, selectedEnvCard, state.freezeWindows]);

  if (!activeApp) {
    return (
      <PageContainer header={{ title: undefined }}>
        <Result
          status="404"
          title="应用不存在或无权访问"
          extra={
            <Button type="primary" onClick={() => history.push('/delivery/apps')}>
              返回应用交付列表
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const canMutateCurrentApp = access.canMutateApp(activeApp.id);
  const currentConfig = activeApp.envConfigs[effectiveSelectedEnv];
  const unmountedEnvs = state.environments.filter(
    (e) => !activeApp.envIdentifiers.includes(e.identifier),
  );

  const handleOpenEvidence = (record: DeliveryRecord) => {
    const matched = state.auditLogs.find((a) => a.assetSummary.includes(record.assetName));
    setInspectEvidence(
      matched ?? {
        id: `AUD-${record.id}`,
        timestamp: `2026-12-13 ${record.controlPlane.issuedAt}`,
        regionBoundary: record.isCrossBorder ? '跨境 · 国内 -> ap-sg-plane' : '国内控制面',
        isCrossBorder: record.isCrossBorder,
        teamId: record.teamId,
        actorName: state.currentUser.name,
        actorRoleLabel: state.currentUser.title,
        eventType: '应用交付',
        assetSummary: `${record.assetName} ${record.version} -> ${record.clusterName} (NS: ${record.envIdentifier})`,
        evidenceStatus: 'verified',
        evidenceChain: {
          approvalRecord: record.controlPlane.approver,
          intentHash: `ed25519:${record.controlPlane.digest}`,
          pullReceipt: `${record.executionPlane.planeId} (${record.executionPlane.pullLatencySec}s)`,
          clusterDiffSummary: `${record.managedCluster.clusterName}/${record.managedCluster.namespace}`,
        },
      },
    );
  };

  return (
    <PageContainer header={{ title: undefined, breadcrumb: undefined }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Breathable Detail Identity Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Space size={8} style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
            <Button
              type="link"
              size="small"
              icon={<ArrowLeftOutlined />}
              style={{ padding: 0 }}
              onClick={() => history.push('/delivery/apps')}
            >
              返回列表
            </Button>
            <span>|</span>
            <span>
              交付中心 / 应用交付 / <span className="cndp-mono">{activeApp.name}</span>
            </span>
          </Space>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <Space size={10} wrap>
              <Text strong className="cndp-mono" style={{ fontSize: 22 }}>
                {activeApp.name}
              </Text>
              <AppLifecycleBadge status={activeApp.lifecycleStatus} compact={false} />
              {access.isExternalGuest && <Tag color="gold">受邀游客 · 只读</Tag>}
            </Space>

            <Space size={8} wrap>
              {currentDelivery && (
                <Button
                  icon={<HistoryOutlined />}
                  onClick={() => setTimelineDrawerOpen(true)}
                >
                  审计时间线 ({currentDelivery.auditTimeline.length})
                </Button>
              )}
              <AccessGuardWrapper allowed={canMutateCurrentApp}>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setReleaseError(null);
                    setEmergencyExemption(false);
                    releaseForm.setFieldsValue({
                      version: certifiedArtifacts[0]?.version ?? activeApp.latestVersion,
                      envIdentifier: effectiveSelectedEnv,
                      canaryPct: 20,
                    });
                    setReleaseDrawerOpen(true);
                  }}
                >
                  发起跨境交付
                </Button>
              </AccessGuardWrapper>
            </Space>
          </div>
        </div>

        {activeComplianceBlock.blocked && (
          <Alert
            type="warning"
            showIcon
            message="当前环境命中变更门禁或封网冻结窗口"
            description={activeComplianceBlock.reason}
          />
        )}

        {/* Option A: Single-Row Compact Environment Switcher Rail */}
        <div
          className="cndp-env-rail"
          data-testid="env-switcher-rail"
          role="tablist"
          aria-label="部署环境切换"
        >
          {envCards.map((card) => {
            const isSelected = card.envIdentifier === effectiveSelectedEnv;
            const badge = envPill(card.delivery?.overallStatus);
            const versionText = card.delivery
              ? card.delivery.overallStatus === 'rolling_out'
                ? `${card.delivery.previousVersion} → ${card.delivery.version}`
                : card.delivery.version
              : '待首次交付';
            return (
              <div
                key={card.envIdentifier}
                role="tab"
                aria-selected={isSelected}
                tabIndex={0}
                title={`${card.envIdentifier} · ${card.clusterName}`}
                className={`cndp-env-rail-item ${isSelected ? 'cndp-env-rail-item-active' : ''}`}
                onClick={() => setSelectedEnv(card.envIdentifier)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedEnv(card.envIdentifier);
                  }
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <Space size={6} align="center">
                    <Text strong className="cndp-mono" style={{ fontSize: 14 }}>
                      {card.envIdentifier}
                    </Text>
                    {card.isCrossBorder && (
                      <Tag
                        color="geekblue"
                        style={{
                          marginInlineEnd: 0,
                          fontSize: 11,
                          lineHeight: '18px',
                          paddingInline: 6,
                        }}
                      >
                        跨境
                      </Tag>
                    )}
                  </Space>
                  <SemanticStatusPill tone={badge.tone} label={badge.label} compact />
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 12,
                  }}
                >
                  <span className="cndp-mono" style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>
                    {versionText}
                  </span>
                  <span
                    className="cndp-mono"
                    style={{
                      fontSize: 11,
                      color: 'var(--cndp-text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: 112,
                    }}
                  >
                    {card.clusterName}
                  </span>
                </div>
              </div>
            );
          })}

          <AccessGuardWrapper allowed={canMutateCurrentApp && unmountedEnvs.length > 0}>
            <button
              type="button"
              className="cndp-env-rail-add"
              onClick={() => setAttachEnvModalOpen(true)}
            >
              <LinkOutlined />
              <span>挂载环境</span>
            </button>
          </AccessGuardWrapper>
        </div>

        {/* Focused 3-Tab Separation */}
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'chain',
              label: '跨境交付链路',
              children: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {currentDelivery ? (
                    <>
                      <ThreeTierDeliveryTopology
                        record={currentDelivery}
                        canOperate={canMutateCurrentApp}
                        canApprove={access.canApproveRequests}
                        onAction={(id, action) => {
                          runDeliveryAction(id, action);
                          message.success(`交付单 ${id} 状态已更新`);
                        }}
                        onInspectEvidence={handleOpenEvidence}
                        footer={
                          <>
                            <span>
                              制品契约来源：构建中心制品仓库{' '}
                              <span className="cndp-mono">
                                {currentDelivery.controlPlane.digest}
                              </span>
                            </span>
                            <DataProvenanceTag
                              kind="plane_reported"
                              detail={`${currentDelivery.executionPlane.planeId} · ${currentDelivery.managedCluster.reportedAt}上报`}
                            />
                          </>
                        }
                      />

                      {currentDelivery.rolloutBatches && currentDelivery.rolloutBatches.length > 0 && (
                        <div className="cndp-panel" style={{ padding: '14px 18px' }}>
                          <Text strong style={{ display: 'block', fontSize: 14, marginBottom: 10 }}>
                            多区域分批灰度放量计划（异常自动熔断暂停）
                          </Text>
                          <Steps
                            size="small"
                            direction={isMobile ? 'vertical' : 'horizontal'}
                            items={currentDelivery.rolloutBatches.map((b) => ({
                              title: b.label,
                              status:
                                b.status === 'completed'
                                  ? 'finish'
                                  : b.status === 'active'
                                    ? 'process'
                                    : b.status === 'paused'
                                      ? 'error'
                                      : 'wait',
                              description: (
                                <span className="cndp-mono" style={{ fontSize: 12 }}>
                                  {b.envIdentifier} · {b.canaryPct}% · {b.observationMin}m
                                </span>
                              ),
                            }))}
                          />
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="cndp-panel" style={{ padding: 32, textAlign: 'center' }}>
                      <Text type="secondary">
                        当前环境暂无交付记录，点击右上角「发起跨境交付」签发首个三段式意图。
                      </Text>
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'resources',
              label: `集群运行资源 (${currentDelivery?.resources.length ?? 0})`,
              children: (
                <div className="cndp-panel" style={{ padding: 16 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 14,
                    }}
                  >
                    <Space size={8}>
                      <Text strong style={{ fontSize: 14 }}>
                        集群上报资源状态 (Namespace:{' '}
                        <span className="cndp-mono">{effectiveSelectedEnv}</span>)
                      </Text>
                      <DataProvenanceTag
                        kind="plane_reported"
                        detail={`${selectedEnvCard?.regionPlaneId ?? '-'} 只读遥测`}
                      />
                    </Space>
                    <ObservabilityQuickLinks
                      cluster={selectedEnvCard?.cluster}
                      namespace={effectiveSelectedEnv}
                      assetName={activeApp.name}
                    />
                  </div>

                  <Table
                    size="middle"
                    rowKey="id"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    dataSource={currentDelivery?.resources ?? []}
                    columns={[
                      { title: '类型', dataIndex: 'kind', width: 110 },
                      {
                        title: '资源名称',
                        dataIndex: 'name',
                        render: (val: string) => <span className="cndp-mono">{val}</span>,
                      },
                      {
                        title: '实例副本',
                        dataIndex: 'replicas',
                        render: (val: string) => <span className="cndp-mono">{val}</span>,
                      },
                      {
                        title: '运行版本',
                        dataIndex: 'version',
                        render: (val: string) => <span className="cndp-mono">{val}</span>,
                      },
                      {
                        title: '状态',
                        render: (_: unknown, r: K8sResourceItem) => (
                          <SemanticStatusPill
                            tone={
                              r.status === 'healthy'
                                ? 'success'
                                : r.status === 'updating'
                                  ? 'warning'
                                  : 'error'
                            }
                            label={r.statusLabel}
                            compact
                          />
                        ),
                      },
                      {
                        title: '日常变更意图',
                        width: 220,
                        render: (_: unknown, r: K8sResourceItem) => (
                          <Space size={4} wrap={false}>
                            <Button type="link" size="small" onClick={() => setInspectResource(r)}>
                              详情
                            </Button>
                            <AccessGuardWrapper
                              allowed={
                                canMutateCurrentApp &&
                                (r.kind === 'Deployment' || r.kind === 'StatefulSet')
                              }
                            >
                              <Button
                                type="link"
                                size="small"
                                icon={<ControlOutlined />}
                                onClick={() => {
                                  setScaleTarget(r);
                                  setScaleReplicas(r.desiredReplicasCount ?? 4);
                                }}
                              >
                                扩缩容
                              </Button>
                              <Button
                                type="link"
                                size="small"
                                icon={<ReloadOutlined />}
                                onClick={() => {
                                  if (!currentDelivery) return;
                                  createCrossBorderDelivery({
                                    intentKind: 'routine_change',
                                    assetType: 'app',
                                    assetId: activeApp.id,
                                    assetName: activeApp.name,
                                    version: currentDelivery.version,
                                    envIdentifier: effectiveSelectedEnv,
                                    clusterId: currentDelivery.clusterId,
                                    routineSummary: `下发 Pod 滚动重启日常变更意图 (${r.name})`,
                                  });
                                  message.success(`已签发 ${r.name} 滚动重启意图`);
                                }}
                              >
                                重启
                              </Button>
                            </AccessGuardWrapper>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            ...(!access.isExternalGuest
              ? [
                  {
                    key: 'config',
                    label: '环境配置密钥',
                    children: (
                      <div className="cndp-panel" style={{ padding: 18 }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 14,
                          }}
                        >
                          <Space size={8}>
                            <Text strong style={{ fontSize: 15 }}>
                              部署目标配置 · <span className="cndp-mono">{effectiveSelectedEnv}</span>
                            </Text>
                            <DataProvenanceTag
                              kind="control_plane_config"
                              detail="非敏感 Values + 本地 KMS 引用"
                            />
                          </Space>
                          <AccessGuardWrapper allowed={canMutateCurrentApp}>
                            <Button type="primary" onClick={() => setConfigDrawerOpen(true)}>
                              编辑配置与 KMS 引用
                            </Button>
                          </AccessGuardWrapper>
                        </div>

                        <Row gutter={16}>
                          <Col xs={24} lg={12}>
                            <Text strong style={{ display: 'block', marginBottom: 8 }}>
                              非敏感 Values YAML（期望副本数：{currentConfig?.replicas ?? 4}）
                            </Text>
                            <pre className="cndp-log-console" style={{ whiteSpace: 'pre-wrap' }}>
                              {currentConfig?.configValuesYaml ?? '# 尚未配置环境差异参数'}
                            </pre>
                          </Col>
                          <Col xs={24} lg={12}>
                            <Text strong style={{ display: 'block', marginBottom: 8 }}>
                              区域本地 KMS / ExternalSecret 引用（严禁明文跨境）
                            </Text>
                            <Table
                              size="small"
                              rowKey="key"
                              scroll={{ x: 'max-content' }}
                              pagination={false}
                              locale={{ emptyText: '当前环境未挂载本地密钥引用' }}
                              dataSource={currentConfig?.secretRefs ?? []}
                              columns={[
                                {
                                  title: '变量名',
                                  dataIndex: 'key',
                                  render: (v: string) => <span className="cndp-mono">{v}</span>,
                                },
                                {
                                  title: '区域本地引用协议',
                                  dataIndex: 'referenceUri',
                                  render: (v: string) => <span className="cndp-mono">{v}</span>,
                                },
                              ]}
                            />
                          </Col>
                        </Row>
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </div>

      {/* Slide-out Audit Timeline Drawer */}
      <Drawer
        title={currentDelivery ? `本次交付审计时间线 · ${currentDelivery.id}` : '审计时间线'}
        width={getDrawerWidth(480)}
        open={timelineDrawerOpen}
        onClose={() => setTimelineDrawerOpen(false)}
      >
        {currentDelivery && (
          <Timeline
            items={currentDelivery.auditTimeline.map((step) => ({
              color:
                step.status === 'done'
                  ? 'green'
                  : step.status === 'active'
                    ? 'blue'
                    : step.status === 'warning'
                      ? 'orange'
                      : 'red',
              children: (
                <div>
                  <div
                    className="cndp-mono"
                    style={{ fontSize: 12, color: 'var(--cndp-text-muted)' }}
                  >
                    {step.time} · {step.actor}
                  </div>
                  <div style={{ fontSize: 13 }}>{step.summary}</div>
                </div>
              ),
            }))}
          />
        )}
      </Drawer>

      <ClusterResourceStatusDrawer
        resource={inspectResource}
        clusterName={currentDelivery?.managedCluster.clusterName}
        onClose={() => setInspectResource(null)}
      />

      <ComplianceAuditEvidenceDrawer
        entry={inspectEvidence}
        onClose={() => setInspectEvidence(null)}
      />

      <ConfigAndSecretRefEditor
        open={configDrawerOpen}
        appName={activeApp.name}
        envIdentifier={effectiveSelectedEnv}
        canEdit={canMutateCurrentApp}
        initialConfig={currentConfig}
        onClose={() => setConfigDrawerOpen(false)}
        onSave={(payload) => {
          const res = saveEnvConfigOverride(activeApp.id, effectiveSelectedEnv, payload);
          if (res.ok) {
            message.success(`已保存 ${effectiveSelectedEnv} 环境差异配置与区域 KMS 密钥引用`);
          }
          return res;
        }}
      />

      <Modal
        title={`挂载目标环境（DeploymentTarget）· ${activeApp.name}`}
        open={attachEnvModalOpen}
        onCancel={() => setAttachEnvModalOpen(false)}
        onOk={() => attachForm.submit()}
      >
        <Form
          form={attachForm}
          layout="vertical"
          onFinish={(values: { envIdentifier: string }) => {
            const res = attachDeploymentTarget(activeApp.id, values.envIdentifier);
            if (!res.ok) {
              message.error(res.error);
              return;
            }
            setSelectedEnv(values.envIdentifier);
            setAttachEnvModalOpen(false);
            attachForm.resetFields();
            message.success(`已将环境 ${values.envIdentifier} 挂载至 ${activeApp.name}`);
          }}
        >
          <Form.Item name="envIdentifier" label="选择团队已定义环境" rules={[{ required: true }]}>
            <Select
              options={unmountedEnvs.map((e) => ({
                value: e.identifier,
                label: `${e.identifier} (${e.displayName} · ${e.isCrossBorder ? '跨境' : '国内'})`,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={`发起跨境交付（仅限已签合规制品）· ${activeApp.name}`}
        width={getDrawerWidth(520)}
        open={releaseDrawerOpen}
        onClose={() => setReleaseDrawerOpen(false)}
      >
        {releaseError && (
          <Alert type="error" showIcon message={releaseError} style={{ marginBottom: 14 }} />
        )}
        <Form
          form={releaseForm}
          layout="vertical"
          onFinish={(values: {
            version: string;
            envIdentifier: string;
            canaryPct: number;
            exemptionReason?: string;
          }) => {
            const targetEnv = state.environments.find(
              (e) => e.identifier === values.envIdentifier,
            );
            const res = createCrossBorderDelivery({
              intentKind: 'release',
              assetType: 'app',
              assetId: activeApp.id,
              assetName: activeApp.name,
              version: values.version,
              envIdentifier: values.envIdentifier,
              clusterId: targetEnv?.clusterId ?? 'cls-sg-prod-01',
              hasEmergencyExemption: emergencyExemption,
              emergencyExemptionReason: values.exemptionReason,
              rolloutBatches: [
                {
                  batchIndex: 1,
                  label: `批次 1 · 金丝雀放量 (${values.canaryPct}%)`,
                  envIdentifier: values.envIdentifier,
                  canaryPct: values.canaryPct,
                  observationMin: 5,
                  status: 'active',
                },
                {
                  batchIndex: 2,
                  label: '批次 2 · 全量放量 (100%)',
                  envIdentifier: values.envIdentifier,
                  canaryPct: 100,
                  observationMin: 10,
                  status: 'pending',
                },
              ],
            });
            if (!res.ok) {
              setReleaseError(res.error ?? '交付合规门禁拦截');
              return;
            }
            setSelectedEnv(values.envIdentifier);
            setReleaseDrawerOpen(false);
            message.success('已签发跨境交付意图并进入三段式异步 Pull 链路');
          }}
        >
          <Form.Item name="version" label="选择已签认证制品（构建中心产出）" rules={[{ required: true }]}>
            <Select
              options={
                certifiedArtifacts.length > 0
                  ? certifiedArtifacts.map((a) => ({
                      value: a.version,
                      label: `${a.version} (${a.digest} · Ed25519 已签)`,
                    }))
                  : [{ value: activeApp.latestVersion, label: `${activeApp.latestVersion} (最新)` }]
              }
            />
          </Form.Item>
          <Form.Item name="envIdentifier" label="目标环境 (Namespace)" rules={[{ required: true }]}>
            <Select
              options={envCards.map((c) => ({
                value: c.envIdentifier,
                label: `${c.envIdentifier} (${c.clusterName}${c.isCrossBorder ? ' · 跨境' : ' · 国内'})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="canaryPct" label="首批次金丝雀放量比例 (%)" initialValue={20}>
            <Select
              options={[
                { value: 20, label: '20% 金丝雀灰度 -> 观测 5 分钟 -> 全量' },
                { value: 50, label: '50% 分批滚动 -> 全量' },
                { value: 100, label: '100% 直接全量滚动' },
              ]}
            />
          </Form.Item>
          <Form.Item>
            <Checkbox
              checked={emergencyExemption}
              onChange={(e) => setEmergencyExemption(e.target.checked)}
            >
              申请紧急热修豁免（用于突破应用冻结或允许豁免的封网窗口）
            </Checkbox>
          </Form.Item>
          {emergencyExemption && (
            <Form.Item name="exemptionReason" label="豁免理由" rules={[{ required: true }]}>
              <Input placeholder="例如 修复 P0 跨境结算超时缺陷" />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" block>
            校验策略并签发交付意图
          </Button>
        </Form>
      </Drawer>

      <Modal
        title={scaleTarget ? `下发弹性扩缩容意图 · ${scaleTarget.name}` : '弹性扩缩容'}
        open={Boolean(scaleTarget)}
        onCancel={() => setScaleTarget(null)}
        onOk={() => {
          if (!scaleTarget || !currentDelivery) return;
          createCrossBorderDelivery({
            intentKind: 'routine_change',
            assetType: 'app',
            assetId: activeApp.id,
            assetName: activeApp.name,
            version: currentDelivery.version,
            envIdentifier: effectiveSelectedEnv,
            clusterId: currentDelivery.clusterId,
            routineSummary: `下发弹性扩缩容意图：${scaleTarget.name} -> ${scaleReplicas} 副本`,
          });
          setScaleTarget(null);
          message.success(`已签发 ${scaleTarget.name} 扩缩容至 ${scaleReplicas} 副本意图`);
        }}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Text type="secondary">
            日常资源变更同样遵循三段式单向 Pull 架构，全程留痕审计。
          </Text>
          <div>
            <Text style={{ marginRight: 12 }}>目标副本数：</Text>
            <InputNumber
              min={1}
              max={64}
              value={scaleReplicas}
              onChange={(v) => setScaleReplicas(Number(v ?? 1))}
            />
          </div>
        </Space>
      </Modal>
    </PageContainer>
  );
};

export default AppDeliveryDetailPage;
