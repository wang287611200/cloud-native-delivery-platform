import { PlusOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel } from '@umijs/max';
import {
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  message,
  Progress,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import React, { useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess, getClusterBindingMode } from '@/services/domainRules';
import type { ManagedCluster } from '@/types/domain';

const { Text } = Typography;

const ClustersListPage: React.FC = () => {
  const { state, requestClusterOnboarding, completeClusterOnboarding } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [form] = Form.useForm();

  return (
    <PageContainer
      title="集群纳管"
      tags={<DataProvenanceTag kind="control_plane_config" detail="元数据登记 + 执行面握手" />}
      subTitle="纳管 Kubernetes 集群目录（点击任意集群进入独立详情页查看握手进度、承载资产与退管预检）"
      extra={[
        <AccessGuardWrapper key="onboard" allowed={access.canManageInfra}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOnboardOpen(true)}>
            申请纳管 K8s 集群
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <Table
          rowKey="id"
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={false}
          locale={{ emptyText: '暂无纳管集群，请先注册区域执行面后申请纳管外部 K8s 集群' }}
          dataSource={state.clusters}
          onRow={(r) => ({
            onClick: () => history.push(`/infra/clusters/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '集群标识',
              dataIndex: 'name',
              render: (v: string) => (
                <span className="cndp-mono" style={{ fontWeight: 600 }}>
                  {v}
                </span>
              ),
            },
            {
              title: '归属区域执行面',
              dataIndex: 'regionPlaneId',
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            {
              title: 'K8s 版本 / 可观测',
              render: (_: unknown, r: ManagedCluster) => (
                <Space size={6}>
                  <span className="cndp-mono">{r.k8sVersion}</span>
                  {r.hasGrafanaLgtm ? <Tag color="green">Grafana LGTM</Tag> : <Tag>未装 LGTM</Tag>}
                </Space>
              ),
            },
            {
              title: '绑定模式',
              render: (_: unknown, r: ManagedCluster) => {
                const b = getClusterBindingMode(r.id, state.environments);
                return (
                  <Tag color={b.mode === 'many_to_one' ? 'purple' : 'blue'}>
                    {b.mode === 'one_to_one'
                      ? '1:1 独占'
                      : b.mode === 'many_to_one'
                        ? `N:1 共享 (${b.boundEnvs.length} NS)`
                        : '未绑定'}
                  </Tag>
                );
              },
            },
            {
              title: '节点 / CPU 水位（上报）',
              render: (_: unknown, r: ManagedCluster) =>
                r.onboardStatus === 'managed' ? (
                  <Space size={8}>
                    <span className="cndp-mono">
                      {r.readyNodeCount}/{r.nodeCount}
                    </span>
                    <Progress percent={r.cpuUsagePct} size="small" style={{ width: 68 }} />
                  </Space>
                ) : (
                  <Text type="secondary">待首次上报</Text>
                ),
            },
            {
              title: '纳管状态',
              dataIndex: 'onboardStatus',
              render: (st: ManagedCluster['onboardStatus']) => (
                <SemanticStatusPill
                  tone={st === 'managed' ? 'success' : st === 'handshaking' ? 'warning' : 'error'}
                  label={st === 'managed' ? '已纳管' : st === 'handshaking' ? '握手中' : '待审批'}
                  compact
                />
              ),
            },
            {
              title: '操作',
              width: 170,
              render: (_: unknown, r: ManagedCluster) => (
                <Space size={4} wrap={false}>
                  <Button
                    type="link"
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      history.push(`/infra/clusters/${r.id}`);
                    }}
                  >
                    进入详情
                  </Button>
                  <AccessGuardWrapper
                    allowed={access.canApproveRequests && r.onboardStatus === 'handshaking'}
                  >
                    <Button
                      type="link"
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        completeClusterOnboarding(r.id);
                        message.success(`集群 ${r.name} 已完成执行面握手`);
                      }}
                    >
                      确认就绪
                    </Button>
                  </AccessGuardWrapper>
                </Space>
              ),
            },
          ]}
        />
      </div>

      <Drawer
        title="登记 Kubernetes 集群元数据并申请纳管"
        width={getDrawerWidth(500)}
        open={onboardOpen}
        onClose={() => setOnboardOpen(false)}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values: {
            name: string;
            regionPlaneId: string;
            k8sVersion: string;
            providerLabel: string;
            apiServerEndpoint: string;
            nodeCount: number;
          }) => {
            requestClusterOnboarding(values);
            setOnboardOpen(false);
            form.resetFields();
            message.success(`已提交集群 ${values.name} 纳管申请`);
          }}
        >
          <Form.Item name="name" label="集群唯一标识" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="例如 k8s-sg-dr-01" />
          </Form.Item>
          <Form.Item name="regionPlaneId" label="所属区域执行面" rules={[{ required: true }]}>
            <Select
              options={state.regionPlanes.map((p) => ({
                value: p.id,
                label: `${p.name} (${p.locationLabel})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="k8sVersion" label="Kubernetes 版本" initialValue="v1.30.4">
            <Input className="cndp-mono" />
          </Form.Item>
          <Form.Item name="providerLabel" label="基础设施来源" initialValue="AWS EKS">
            <Input />
          </Form.Item>
          <Form.Item name="apiServerEndpoint" label="内网 API Server 地址" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="https://eks-sg-dr.internal:443" />
          </Form.Item>
          <Form.Item name="nodeCount" label="规划节点数" initialValue={8}>
            <InputNumber min={1} max={500} style={{ width: '100%' }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            提交纳管申请
          </Button>
        </Form>
      </Drawer>
    </PageContainer>
  );
};

export default ClustersListPage;
