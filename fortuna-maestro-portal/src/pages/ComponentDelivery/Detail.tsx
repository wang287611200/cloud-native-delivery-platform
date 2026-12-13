import {
  ArrowLeftOutlined,
  CloudUploadOutlined,
  DeleteOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel, useParams } from '@umijs/max';
import {
  Alert,
  Button,
  Form,
  Input,
  message,
  Modal,
  Result,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { ComponentCatalogBadge } from '@/components/Domain/LifecycleStatusBadge';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { ThreeTierDeliveryTopology } from '@/components/Domain/ThreeTierDeliveryTopology';
import { computeAccess } from '@/services/domainRules';

const { Text } = Typography;

const ComponentDeliveryDetailPage: React.FC = () => {
  const { compId } = useParams<{ compId: string }>();
  const { state, createCrossBorderDelivery, runDeliveryAction } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const [rolloutOpen, setRolloutOpen] = useState(false);
  const [rolloutForm] = Form.useForm();

  const activeComp = state.components.find((c) => c.id === compId);

  const certifiedVersions = useMemo(
    () => activeComp?.versions.filter((v) => v.status === 'certified') ?? [],
    [activeComp],
  );

  const revokedVersionSet = useMemo(
    () =>
      new Set(activeComp?.versions.filter((v) => v.status === 'revoked').map((v) => v.version) ?? []),
    [activeComp],
  );

  const affectedClusters = useMemo(
    () => activeComp?.deployments.filter((d) => revokedVersionSet.has(d.version)) ?? [],
    [activeComp, revokedVersionSet],
  );

  if (!activeComp) {
    return (
      <PageContainer header={{ title: undefined }}>
        <Result
          status="404"
          title="未找到组件"
          extra={
            <Button type="primary" onClick={() => history.push('/delivery/components')}>
              返回组件交付列表
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const latestDelivery = state.deliveries.find(
    (d) => d.assetType === 'component' && d.assetId === activeComp.id,
  );

  return (
    <PageContainer header={{ title: undefined, breadcrumb: undefined }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            borderBottom: '1px solid var(--cndp-border)',
            paddingBottom: 14,
          }}
        >
          <Space size={8} style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
            <Button
              type="link"
              size="small"
              icon={<ArrowLeftOutlined />}
              style={{ padding: 0 }}
              onClick={() => history.push('/delivery/components')}
            >
              返回列表
            </Button>
            <span>|</span>
            <span>
              交付中心 / 组件交付 / <span className="cndp-mono">{activeComp.name}</span>
            </span>
          </Space>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <Space size={10} wrap>
              <Text strong style={{ fontSize: 20 }}>
                {activeComp.displayName}
              </Text>
              <ComponentCatalogBadge status={activeComp.catalogStatus} compact={false} />
              <DataProvenanceTag kind="plane_reported" detail="跨集群组件运行态" />
            </Space>

            <AccessGuardWrapper allowed={access.canManageComponents}>
              <Button
                type="primary"
                icon={<CloudUploadOutlined />}
                onClick={() => {
                  rolloutForm.setFieldsValue({
                    version: certifiedVersions[0]?.version ?? activeComp.internalVersion,
                    namespace: activeComp.name === 'grafana-lgtm' ? 'observability' : activeComp.name,
                  });
                  setRolloutOpen(true);
                }}
              >
                安装 / 分发至集群
              </Button>
            </AccessGuardWrapper>
          </div>
        </div>

        {affectedClusters.length > 0 && (
          <Alert
            type="error"
            showIcon
            message={`安全召回应急升级：${affectedClusters.length} 个集群正在运行已召回版本`}
            description={
              <Space wrap>
                <span className="cndp-mono">
                  {affectedClusters.map((c) => `${c.clusterName}(${c.version})`).join('、')}
                </span>
                <AccessGuardWrapper allowed={access.canManageComponents}>
                  <Button
                    size="small"
                    type="primary"
                    danger
                    icon={<SyncOutlined />}
                    onClick={() => {
                      affectedClusters.forEach((dep) => {
                        createCrossBorderDelivery({
                          intentKind: 'release',
                          assetType: 'component',
                          assetId: activeComp.id,
                          assetName: activeComp.name,
                          version: activeComp.internalVersion,
                          clusterId: dep.clusterId,
                          envIdentifier: dep.namespace,
                        });
                      });
                      message.success(
                        `已向 ${affectedClusters.length} 个受影响集群批量下发 ${activeComp.internalVersion} 安全升级意图`,
                      );
                    }}
                  >
                    一键批量升级至 {activeComp.internalVersion}
                  </Button>
                </AccessGuardWrapper>
              </Space>
            }
          />
        )}

        <Tabs
          items={[
            {
              key: 'clusters',
              label: `已交付集群 (${activeComp.deployments.length})`,
              children: (
                <div className="cndp-panel" style={{ padding: 16 }}>
                  <Table
                    rowKey={(r) => `${r.clusterId}-${r.namespace}`}
                    size="middle"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    dataSource={activeComp.deployments}
                    columns={[
                      {
                        title: '目标纳管集群',
                        dataIndex: 'clusterName',
                        render: (v: string) => <span className="cndp-mono">{v}</span>,
                      },
                      {
                        title: '区域执行面',
                        dataIndex: 'regionPlaneId',
                        render: (v: string) => <span className="cndp-mono">{v}</span>,
                      },
                      {
                        title: 'Namespace',
                        dataIndex: 'namespace',
                        render: (v: string) => <span className="cndp-mono">{v}</span>,
                      },
                      {
                        title: '运行版本',
                        dataIndex: 'version',
                        render: (v: string) => (
                          <Space size={6}>
                            <span className="cndp-mono">{v}</span>
                            {revokedVersionSet.has(v) && <Tag color="red">已召回需升级</Tag>}
                          </Space>
                        ),
                      },
                      {
                        title: '集群状态',
                        dataIndex: 'status',
                        render: (st: string) => (
                          <SemanticStatusPill
                            tone={st === 'synced' ? 'success' : st === 'drifted' ? 'error' : 'warning'}
                            label={st === 'synced' ? '已一致' : st === 'drifted' ? '召回告警' : '执行中'}
                            compact
                          />
                        ),
                      },
                      {
                        title: '操作',
                        render: (_: unknown, dep) => (
                          <AccessGuardWrapper allowed={access.canManageComponents}>
                            <Space size={4}>
                              {dep.version !== activeComp.internalVersion && (
                                <Button
                                  type="link"
                                  size="small"
                                  onClick={() => {
                                    createCrossBorderDelivery({
                                      intentKind: 'release',
                                      assetType: 'component',
                                      assetId: activeComp.id,
                                      assetName: activeComp.name,
                                      version: activeComp.internalVersion,
                                      clusterId: dep.clusterId,
                                      envIdentifier: dep.namespace,
                                    });
                                    message.success(`已向 ${dep.clusterName} 发起升级意图`);
                                  }}
                                >
                                  升级
                                </Button>
                              )}
                              <Button
                                type="link"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={() => {
                                  createCrossBorderDelivery({
                                    intentKind: 'uninstall',
                                    assetType: 'component',
                                    assetId: activeComp.id,
                                    assetName: activeComp.name,
                                    version: dep.version,
                                    clusterId: dep.clusterId,
                                    envIdentifier: dep.namespace,
                                    routineSummary: `下发组件 ${activeComp.name} 安全卸载意图`,
                                  });
                                  message.warning(`已向 ${dep.clusterName} 下发安全卸载意图`);
                                }}
                              >
                                安全卸载
                              </Button>
                            </Space>
                          </AccessGuardWrapper>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: 'topology',
              label: '三段式交付追踪',
              children: latestDelivery ? (
                <ThreeTierDeliveryTopology
                  record={latestDelivery}
                  canOperate={access.canManageComponents}
                  canApprove={access.canApproveRequests}
                  onAction={(id, act) => {
                    runDeliveryAction(id, act);
                    message.success(`组件交付单 ${id} 状态已更新`);
                  }}
                />
              ) : (
                <div className="cndp-panel" style={{ padding: 28, textAlign: 'center' }}>
                  <Text type="secondary">暂无该组件的最新交付链路记录</Text>
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title={`分发已签认证组件 · ${activeComp.displayName}`}
        open={rolloutOpen}
        onCancel={() => setRolloutOpen(false)}
        onOk={() => rolloutForm.submit()}
      >
        <Form
          form={rolloutForm}
          layout="vertical"
          onFinish={(values: { version: string; clusterId: string; namespace: string }) => {
            const res = createCrossBorderDelivery({
              intentKind: 'release',
              assetType: 'component',
              assetId: activeComp.id,
              assetName: activeComp.name,
              version: values.version,
              clusterId: values.clusterId,
              envIdentifier: values.namespace,
            });
            if (!res.ok) {
              message.error(res.error);
              return;
            }
            setRolloutOpen(false);
            message.success(`已签发 ${activeComp.displayName} ${values.version} 跨区交付意图`);
          }}
        >
          <Form.Item name="version" label="选择已签认证版本" rules={[{ required: true }]}>
            <Select
              options={certifiedVersions.map((v) => ({
                value: v.version,
                label: `${v.version} (${v.cveSummary})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="clusterId" label="目标纳管集群" rules={[{ required: true }]}>
            <Select
              options={state.clusters
                .filter((c) => c.onboardStatus === 'managed')
                .map((c) => ({ value: c.id, label: `${c.name} (${c.regionPlaneId})` }))}
            />
          </Form.Item>
          <Form.Item name="namespace" label="目标 Namespace" rules={[{ required: true }]}>
            <Input className="cndp-mono" />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default ComponentDeliveryDetailPage;
