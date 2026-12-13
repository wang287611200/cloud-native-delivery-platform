import { SyncOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Button, Col, Drawer, message, Row, Space, Table, Tag, Typography } from 'antd';
import React, { useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { DriftRecord } from '@/types/domain';

const { Text } = Typography;

const DriftInspectorPage: React.FC = () => {
  const { state, reconcileDrift } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { isMobile, getDrawerWidth } = useResponsiveViewport();
  const [inspectDrift, setInspectDrift] = useState<DriftRecord | null>(null);

  return (
    <PageContainer
      title="集群配置漂移巡检"
      subTitle="对比全局控制面期望意图与区域执行面上报集群实际态，发现越权手工变更并一键下发纠偏意图"
    >
      <div className="cndp-panel" style={{ padding: isMobile ? 12 : 16 }}>
        {isMobile ? (
          <div className="cndp-mobile-card-list" data-testid="drift-mobile-cards">
            {state.drifts.length === 0 ? (
              <Text type="secondary">当前无配置漂移记录</Text>
            ) : (
              state.drifts.map((r) => (
                <div key={r.id} className="cndp-mobile-card">
                  <div className="cndp-mobile-card-header">
                    <Space size={6} wrap>
                      <span className="cndp-mono" style={{ fontWeight: 600 }}>
                        {r.assetName}
                      </span>
                      <Tag style={{ marginInlineEnd: 0 }}>
                        {r.assetType === 'app' ? '业务应用' : '开源组件'}
                      </Tag>
                    </Space>
                    <SemanticStatusPill
                      tone={r.status === 'resolved' ? 'success' : 'error'}
                      label={r.status === 'resolved' ? '已纠偏' : '存在漂移'}
                      compact
                    />
                  </div>
                  <div className="cndp-mobile-card-meta">
                    <span className="cndp-mono">
                      {r.clusterName} / {r.namespace}
                    </span>
                    <span className="cndp-mono">
                      {r.resourceKind}/{r.resourceName}
                    </span>
                  </div>
                  <Text style={{ fontSize: 13 }}>{r.summary}</Text>
                  <div className="cndp-mobile-card-actions">
                    <Button style={{ flex: 1 }} onClick={() => setInspectDrift(r)}>
                      查看 YAML Diff
                    </Button>
                    <AccessGuardWrapper allowed={!access.isReadOnlyGlobal && r.status === 'drifted'}>
                      <Button
                        type="primary"
                        style={{ flex: 1 }}
                        icon={<SyncOutlined />}
                        onClick={() => {
                          reconcileDrift(r.id);
                          message.success(`已向 ${r.regionPlaneId} 下发漂移纠偏意图并恢复期望态`);
                        }}
                      >
                        一键纠偏
                      </Button>
                    </AccessGuardWrapper>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <Table
            rowKey="id"
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            dataSource={state.drifts}
            columns={[
              {
                title: '巡检单号',
                dataIndex: 'id',
                render: (v: string) => <span className="cndp-mono">{v}</span>,
              },
              {
                title: '受影响资产',
                render: (_: unknown, r: DriftRecord) => (
                  <Space size={6}>
                    <span className="cndp-mono" style={{ fontWeight: 600 }}>
                      {r.assetName}
                    </span>
                    <Tag>{r.assetType === 'app' ? '业务应用' : '开源组件'}</Tag>
                  </Space>
                ),
              },
              {
                title: '集群 / Namespace',
                render: (_: unknown, r: DriftRecord) => (
                  <span className="cndp-mono">
                    {r.clusterName} / {r.namespace}
                  </span>
                ),
              },
              {
                title: '漂移资源',
                render: (_: unknown, r: DriftRecord) => (
                  <span className="cndp-mono">
                    {r.resourceKind}/{r.resourceName}
                  </span>
                ),
              },
              { title: '差异摘要', dataIndex: 'summary' },
              {
                title: '状态',
                dataIndex: 'status',
                render: (st: DriftRecord['status']) => (
                  <SemanticStatusPill
                    tone={st === 'resolved' ? 'success' : 'error'}
                    label={st === 'resolved' ? '已纠偏一致' : '存在漂移'}
                    compact
                  />
                ),
              },
              {
                title: '操作',
                render: (_: unknown, r: DriftRecord) => (
                  <Space size={4}>
                    <Button type="link" size="small" onClick={() => setInspectDrift(r)}>
                      YAML Diff
                    </Button>
                    <AccessGuardWrapper allowed={!access.isReadOnlyGlobal && r.status === 'drifted'}>
                      <Button
                        type="link"
                        size="small"
                        icon={<SyncOutlined />}
                        onClick={() => {
                          reconcileDrift(r.id);
                          message.success(`已向 ${r.regionPlaneId} 下发漂移纠偏意图并恢复期望态`);
                        }}
                      >
                        一键纠偏
                      </Button>
                    </AccessGuardWrapper>
                  </Space>
                ),
              },
            ]}
          />
        )}
      </div>

      <Drawer
        title={inspectDrift ? `期望意图 vs 集群实际态 Diff · ${inspectDrift.id}` : 'Diff 对比'}
        width={getDrawerWidth(760)}
        open={Boolean(inspectDrift)}
        onClose={() => setInspectDrift(null)}
        extra={
          inspectDrift && (
            <AccessGuardWrapper
              allowed={!access.isReadOnlyGlobal && inspectDrift.status === 'drifted'}
            >
              <Button
                type="primary"
                icon={<SyncOutlined />}
                onClick={() => {
                  reconcileDrift(inspectDrift.id);
                  setInspectDrift(null);
                  message.success('已签发漂移纠偏意图并留痕审计');
                }}
              >
                下发纠偏意图
              </Button>
            </AccessGuardWrapper>
          )
        }
      >
        {inspectDrift && (
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                全局控制面期望意图 (Expected)
              </Text>
              <pre className="cndp-log-console" style={{ whiteSpace: 'pre-wrap' }}>
                {inspectDrift.expectedYaml}
              </pre>
            </Col>
            <Col xs={24} md={12}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                区域执行面上报集群态 (Actual Reported)
              </Text>
              <pre className="cndp-log-console" style={{ whiteSpace: 'pre-wrap' }}>
                {inspectDrift.actualYaml}
              </pre>
            </Col>
          </Row>
        )}
      </Drawer>
    </PageContainer>
  );
};

export default DriftInspectorPage;
