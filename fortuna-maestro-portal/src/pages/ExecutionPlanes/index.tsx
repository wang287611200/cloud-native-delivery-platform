import { CheckCircleOutlined, PlusOutlined, SyncOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import {
  Alert,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  message,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import React, { useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { RegionPlane } from '@/types/domain';

const { Text } = Typography;

const ExecutionPlanesPage: React.FC = () => {
  const {
    state,
    rotateExecutionPlaneCert,
    registerRegionPlane,
    simulatePlaneHeartbeatOnline,
  } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();

  const [registerOpen, setRegisterOpen] = useState(false);
  const [inspectPlane, setInspectPlane] = useState<RegionPlane | null>(null);
  const [form] = Form.useForm();

  const expiringPlanes = state.regionPlanes.filter((p) => p.certExpiresInDays <= 30);

  return (
    <PageContainer
      title="区域执行面"
      tags={<DataProvenanceTag kind="plane_reported" detail="注册配置 + 心跳上报" />}
      subTitle="注册接入区域执行面（单向 Pull 锚点）、查看 Agent 部署引导与 mTLS 证书轮转"
      extra={[
        <AccessGuardWrapper key="reg" allowed={access.canManageInfra}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setRegisterOpen(true)}>
            注册区域执行面
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {expiringPlanes.length > 0 && (
          <Alert
            type="warning"
            showIcon
            message={`mTLS 证书到期轮转预警：${expiringPlanes.length} 个区域执行面证书剩余不足 30 天`}
            description={expiringPlanes
              .map((p) => `${p.name} (剩余 ${p.certExpiresInDays} 天)`)
              .join('、')}
          />
        )}

        <div className="cndp-panel" style={{ padding: 16 }}>
          <Table
            rowKey="id"
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            locale={{ emptyText: '暂无区域执行面，请点击右上角「注册区域执行面」完成首个跨境/国内通道接入' }}
            dataSource={state.regionPlanes}
            columns={[
              {
                title: '执行面标识',
                dataIndex: 'name',
                render: (v: string, r: RegionPlane) => (
                  <div>
                    <span className="cndp-mono" style={{ fontWeight: 600 }}>
                      {v}
                    </span>
                    <div style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                      {r.locationLabel}
                    </div>
                  </div>
                ),
              },
              {
                title: '边界属性',
                dataIndex: 'isCrossBorder',
                render: (isCross: boolean) =>
                  isCross ? <Tag color="geekblue">跨境单向 Pull</Tag> : <Tag>国内合规域</Tag>,
              },
              {
                title: '心跳与拉取周期（上报）',
                render: (_: unknown, r: RegionPlane) => (
                  <span className="cndp-mono">
                    {r.lastHeartbeatAt} · 延迟 {r.heartbeatLatencySec}s (每 {r.pullIntervalSec}s)
                  </span>
                ),
              },
              {
                title: 'mTLS 证书剩余',
                render: (_: unknown, r: RegionPlane) => (
                  <Tag
                    color={
                      r.certExpiresInDays <= 7
                        ? 'red'
                        : r.certExpiresInDays <= 30
                          ? 'gold'
                          : 'green'
                    }
                  >
                    {r.certExpiresInDays} 天
                  </Tag>
                ),
              },
              {
                title: '状态',
                dataIndex: 'status',
                render: (st: RegionPlane['status']) => (
                  <SemanticStatusPill
                    tone={
                      st === 'online'
                        ? 'success'
                        : st === 'pending_connect'
                          ? 'neutral'
                          : 'warning'
                    }
                    label={
                      st === 'online'
                        ? '在线正常'
                        : st === 'pending_connect'
                          ? '等待首次心跳'
                          : '轻微延迟'
                    }
                    compact
                  />
                ),
              },
              {
                title: '操作',
                width: 220,
                render: (_: unknown, r: RegionPlane) => (
                  <Space size={4} wrap={false}>
                    <Button type="link" size="small" onClick={() => setInspectPlane(r)}>
                      接入引导
                    </Button>
                    <AccessGuardWrapper
                      allowed={access.canManageInfra && r.status === 'pending_connect'}
                    >
                      <Button
                        type="link"
                        size="small"
                        icon={<CheckCircleOutlined />}
                        onClick={() => {
                          simulatePlaneHeartbeatOnline(r.id);
                          message.success(`执行面 ${r.name} 已完成首次单向心跳握手上线`);
                        }}
                      >
                        确认上线
                      </Button>
                    </AccessGuardWrapper>
                    <AccessGuardWrapper
                      allowed={access.canManageInfra && r.certExpiresInDays <= 30}
                    >
                      <Button
                        type="link"
                        size="small"
                        icon={<SyncOutlined />}
                        onClick={() => {
                          rotateExecutionPlaneCert(r.id);
                          message.success(`已为 ${r.name} 完成 mTLS 证书轮转`);
                        }}
                      >
                        轮转证书
                      </Button>
                    </AccessGuardWrapper>
                  </Space>
                ),
              },
            ]}
          />
        </div>
      </div>

      <Drawer
        title="注册新区域执行面（单向 Pull Agent 接入）"
        width={getDrawerWidth(480)}
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values: {
            name: string;
            locationLabel: string;
            isCrossBorder: boolean;
            pullIntervalSec: number;
          }) => {
            registerRegionPlane(values);
            setRegisterOpen(false);
            form.resetFields();
            message.success(`已注册区域执行面 ${values.name}，可打开「接入引导」复制安装命令`);
          }}
        >
          <Form.Item name="name" label="执行面唯一标识" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="例如 us-west-plane" />
          </Form.Item>
          <Form.Item name="locationLabel" label="区域与合规域描述" rules={[{ required: true }]}>
            <Input placeholder="例如 美西 · 跨境执行域" />
          </Form.Item>
          <Form.Item name="isCrossBorder" label="是否跨境单向 Pull 边界" valuePropName="checked" initialValue>
            <Switch checkedChildren="跨境" unCheckedChildren="国内" />
          </Form.Item>
          <Form.Item name="pullIntervalSec" label="单向 Pull 拉取周期（秒）" initialValue={10}>
            <InputNumber min={3} max={60} style={{ width: '100%' }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            生成接入 Token 并注册
          </Button>
        </Form>
      </Drawer>

      <Drawer
        title={inspectPlane ? `Agent 单向 Pull 接入引导 · ${inspectPlane.name}` : '接入引导'}
        width={getDrawerWidth(600)}
        open={Boolean(inspectPlane)}
        onClose={() => setInspectPlane(null)}
      >
        {inspectPlane && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Alert
              type="info"
              showIcon
              message="零入站暴露安全架构"
              description="区域执行面仅主动向全局控制面发起单向 HTTPS/mTLS Pull 请求，无需向国内控制面开放海外集群 API Server 入站端口。"
            />
            <Text strong>Helm 部署命令（在目标区域 VPC 内执行）：</Text>
            <pre className="cndp-log-console" style={{ whiteSpace: 'pre-wrap' }}>
              {`helm upgrade --install cndp-agent oci://registry.internal/cndp/regional-plane \\
  --namespace cndp-system --create-namespace \\
  --set plane.id=${inspectPlane.name} \\
  --set plane.pullIntervalSeconds=${inspectPlane.pullIntervalSec} \\
  --set controlPlane.endpoint=https://cp.delivery.internal \\
  --set auth.bootstrapToken=${inspectPlane.bootstrapTokenMask ?? 'cndp_mtls_enrolled_****'}`}
            </pre>
          </div>
        )}
      </Drawer>
    </PageContainer>
  );
};

export default ExecutionPlanesPage;
