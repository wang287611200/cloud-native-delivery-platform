import { ArrowRightOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import {
  Alert,
  Button,
  Col,
  Drawer,
  Form,
  Input,
  InputNumber,
  message,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess, getClusterBindingMode } from '@/services/domainRules';
import type { EnvironmentRecord, EnvironmentTier } from '@/types/domain';

const { Text } = Typography;

const TIER_LABEL: Record<EnvironmentTier, string> = {
  dev: '研发/测试',
  staging: '预发灰度',
  prod: '生产环境',
};

const EnvClusterTopologyPage: React.FC = () => {
  const { state, createOrUpdateEnvironmentBinding, unbindEnvironment } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();

  const [viewMode, setViewMode] = useState<'topology' | 'table'>('topology');
  const [highlightedClusterId, setHighlightedClusterId] = useState<string | null>(null);
  const [highlightedEnvId, setHighlightedEnvId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEnv, setEditingEnv] = useState<EnvironmentRecord | null>(null);
  const [bindingError, setBindingError] = useState<string | null>(null);
  const [form] = Form.useForm();

  const teamEnvs = useMemo(
    () =>
      state.environments.filter(
        (e) =>
          e.teamId === state.currentUser.activeTeamId ||
          access.isPlatformAdmin ||
          access.isAuditor,
      ),
    [access.isAuditor, access.isPlatformAdmin, state.currentUser.activeTeamId, state.environments],
  );

  const teamClusters = useMemo(
    () =>
      state.clusters.filter(
        (c) =>
          c.teamId === state.currentUser.activeTeamId ||
          access.isPlatformAdmin ||
          access.isAuditor,
      ),
    [access.isAuditor, access.isPlatformAdmin, state.clusters, state.currentUser.activeTeamId],
  );

  const openCreateDrawer = () => {
    setEditingEnv(null);
    setBindingError(null);
    form.resetFields();
    form.setFieldsValue({
      tier: 'staging',
      cpuLimitCores: 16,
      memoryLimitGiB: 64,
      defaultContainerCpu: '500m',
      defaultContainerMemory: '1Gi',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (env: EnvironmentRecord) => {
    setEditingEnv(env);
    setBindingError(null);
    form.setFieldsValue({
      ...env,
      cpuLimitCores: env.quota.cpuLimitCores,
      memoryLimitGiB: env.quota.memoryLimitGiB,
      defaultContainerCpu: env.quota.defaultContainerCpu,
      defaultContainerMemory: env.quota.defaultContainerMemory,
    });
    setDrawerOpen(true);
  };

  return (
    <PageContainer
      title="环境映射管理"
      subTitle="管理应用环境、1:1 / N:1 Namespace 映射、共享配额与解绑保护"
      extra={[
        <Segmented
          key="view"
          value={viewMode}
          onChange={(val) => setViewMode(val as 'topology' | 'table')}
          options={[
            { label: '映射拓扑视图', value: 'topology' },
            { label: '资产表格视图', value: 'table' },
          ]}
        />,
        <AccessGuardWrapper key="add" allowed={access.canManageInfra}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateDrawer}>
            新建环境并绑定集群
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      {viewMode === 'topology' ? (
        <div className="cndp-panel" style={{ padding: 20 }}>
          <Row gutter={24}>
            <Col xs={24} lg={11}>
              <Text strong style={{ display: 'block', marginBottom: 12, fontSize: 14 }}>
                应用环境定义（环境标识 = K8s Namespace，共 {teamEnvs.length} 个）
              </Text>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {teamEnvs.map((env) => {
                  const cluster = teamClusters.find((c) => c.id === env.clusterId);
                  const modeInfo = getClusterBindingMode(env.clusterId, teamEnvs);
                  const isActive =
                    highlightedEnvId === env.id || highlightedClusterId === env.clusterId;
                  return (
                    <div
                      key={env.id}
                      role="button"
                      tabIndex={0}
                      className={`cndp-env-card ${isActive ? 'cndp-env-card-active' : ''}`}
                      onMouseEnter={() => {
                        setHighlightedEnvId(env.id);
                        setHighlightedClusterId(env.clusterId);
                      }}
                      onMouseLeave={() => {
                        setHighlightedEnvId(null);
                        setHighlightedClusterId(null);
                      }}
                      onClick={() => access.canManageInfra && openEditDrawer(env)}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && access.canManageInfra) {
                          openEditDrawer(env);
                        }
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 4,
                        }}
                      >
                        <Space size={6}>
                          <Text strong className="cndp-mono">
                            {env.identifier}
                          </Text>
                          <Tag>{TIER_LABEL[env.tier]}</Tag>
                          {env.isCrossBorder && <Tag color="geekblue">跨境</Tag>}
                        </Space>
                        <Tag color={modeInfo.mode === 'one_to_one' ? 'blue' : 'purple'}>
                          {modeInfo.mode === 'one_to_one' ? '1:1 独占' : 'N:1 共享'}
                        </Tag>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                        {env.displayName} · 集群{' '}
                        <span className="cndp-mono" style={{ fontWeight: 500 }}>
                          {cluster?.name ?? '-'}
                        </span>
                      </div>
                      <div
                        className="cndp-mono"
                        style={{ fontSize: 11, color: 'var(--cndp-text-muted)', marginTop: 4 }}
                      >
                        Quota: {env.quota.cpuLimitCores}C / {env.quota.memoryLimitGiB}GiB ·
                        LimitRange: {env.quota.defaultContainerCpu}/{env.quota.defaultContainerMemory}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Col>

            <Col
              xs={24}
              lg={2}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingBlock: 16,
              }}
            >
              <ArrowRightOutlined style={{ fontSize: 18, color: 'var(--cndp-primary)' }} />
              <Text type="secondary" style={{ fontSize: 11, textAlign: 'center' }}>
                Namespace 与配额映射
              </Text>
            </Col>

            <Col xs={24} lg={11}>
              <Text strong style={{ display: 'block', marginBottom: 12, fontSize: 14 }}>
                纳管 Kubernetes 集群与 Namespace 槽位（共 {teamClusters.length} 个）
              </Text>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {teamClusters.map((cls) => {
                  const binding = getClusterBindingMode(cls.id, teamEnvs);
                  const isHighlighted = highlightedClusterId === cls.id;
                  const allocatedCpu = binding.boundEnvs.reduce(
                    (acc, e) => acc + e.quota.cpuLimitCores,
                    0,
                  );
                  const allocatedMem = binding.boundEnvs.reduce(
                    (acc, e) => acc + e.quota.memoryLimitGiB,
                    0,
                  );
                  const cpuAllocPct = Math.min(
                    100,
                    Math.round((allocatedCpu / Math.max(1, cls.totalCpuCores)) * 100),
                  );
                  const memAllocPct = Math.min(
                    100,
                    Math.round((allocatedMem / Math.max(1, cls.totalMemGiB)) * 100),
                  );

                  return (
                    <div
                      key={cls.id}
                      className={`cndp-env-card ${isHighlighted ? 'cndp-env-card-active' : ''}`}
                      onMouseEnter={() => setHighlightedClusterId(cls.id)}
                      onMouseLeave={() => setHighlightedClusterId(null)}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 6,
                        }}
                      >
                        <Space size={8}>
                          <Text strong className="cndp-mono" style={{ fontSize: 14 }}>
                            {cls.name}
                          </Text>
                          <Tag>
                            {binding.mode === 'one_to_one'
                              ? '1:1 独占'
                              : binding.mode === 'many_to_one'
                                ? `N:1 共享 (${binding.boundEnvs.length} NS)`
                                : '未绑定环境'}
                          </Tag>
                        </Space>
                        <SemanticStatusPill
                          tone={cls.onboardStatus === 'managed' ? 'success' : 'warning'}
                          label={cls.onboardStatus === 'managed' ? '已纳管' : '纳管握手中'}
                          compact
                        />
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--cndp-text-secondary)',
                          marginBottom: 8,
                        }}
                      >
                        执行面 <span className="cndp-mono">{cls.regionPlaneId}</span> ·{' '}
                        {cls.k8sVersion} · 总容量 {cls.totalCpuCores}C / {cls.totalMemGiB}GiB
                      </div>

                      <div style={{ marginBottom: 8 }}>
                        <Text type="secondary" style={{ fontSize: 12, marginRight: 6 }}>
                          已映射 Namespace：
                        </Text>
                        {binding.boundEnvs.length === 0 ? (
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            暂无
                          </Text>
                        ) : (
                          binding.boundEnvs.map((e) => (
                            <Tag key={e.id} color="blue" className="cndp-mono">
                              {e.identifier} ({e.quota.cpuLimitCores}C)
                            </Tag>
                          ))
                        )}
                      </div>

                      {cls.onboardStatus === 'managed' && (
                        <Row gutter={12}>
                          <Col span={12}>
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              配额已分配 CPU: {allocatedCpu}/{cls.totalCpuCores}C ({cpuAllocPct}%)
                            </Text>
                            <Progress percent={cpuAllocPct} size="small" showInfo={false} />
                          </Col>
                          <Col span={12}>
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              配额已分配 Mem: {allocatedMem}/{cls.totalMemGiB}GiB ({memAllocPct}%)
                            </Text>
                            <Progress percent={memAllocPct} size="small" showInfo={false} />
                          </Col>
                        </Row>
                      )}
                    </div>
                  );
                })}
              </div>
            </Col>
          </Row>
        </div>
      ) : (
        <div className="cndp-panel" style={{ padding: 16 }}>
          <Table
            rowKey="id"
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            dataSource={teamEnvs}
            columns={[
              {
                title: '环境标识 (Namespace)',
                dataIndex: 'identifier',
                render: (v: string) => <span className="cndp-mono">{v}</span>,
              },
              { title: '环境名称', dataIndex: 'displayName' },
              {
                title: '绑定集群',
                dataIndex: 'clusterId',
                render: (cid: string) => (
                  <span className="cndp-mono">
                    {state.clusters.find((c) => c.id === cid)?.name ?? cid}
                  </span>
                ),
              },
              {
                title: 'ResourceQuota (CPU/Mem)',
                render: (_: unknown, r: EnvironmentRecord) => (
                  <span className="cndp-mono">
                    {r.quota.cpuLimitCores}C / {r.quota.memoryLimitGiB}GiB
                  </span>
                ),
              },
              {
                title: '操作',
                render: (_: unknown, r: EnvironmentRecord) => (
                  <AccessGuardWrapper allowed={access.canManageInfra}>
                    <Space size={4}>
                      <Button type="link" size="small" onClick={() => openEditDrawer(r)}>
                        编辑配额与绑定
                      </Button>
                      <Button
                        type="link"
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        onClick={() => {
                          const res = unbindEnvironment(r.id);
                          if (!res.ok) {
                            message.error(res.error);
                            return;
                          }
                          message.success(`已安全解绑环境 ${r.identifier}`);
                        }}
                      >
                        解绑
                      </Button>
                    </Space>
                  </AccessGuardWrapper>
                ),
              },
            ]}
          />
        </div>
      )}

      <Drawer
        title={
          editingEnv
            ? `编辑环境绑定与 Namespace 配额 · ${editingEnv.identifier}`
            : '新建环境并配置集群绑定与配额'
        }
        width={getDrawerWidth(500)}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        {bindingError && (
          <Alert type="error" showIcon message={bindingError} style={{ marginBottom: 16 }} />
        )}
        <Form
          form={form}
          layout="vertical"
          onFinish={(values: {
            identifier: string;
            displayName: string;
            tier: EnvironmentTier;
            clusterId: string;
            description: string;
            cpuLimitCores: number;
            memoryLimitGiB: number;
            defaultContainerCpu: string;
            defaultContainerMemory: string;
          }) => {
            const res = createOrUpdateEnvironmentBinding({
              envId: editingEnv?.id,
              identifier: values.identifier,
              displayName: values.displayName,
              tier: values.tier,
              clusterId: values.clusterId,
              description: values.description ?? '',
              quota: {
                cpuLimitCores: values.cpuLimitCores,
                memoryLimitGiB: values.memoryLimitGiB,
                defaultContainerCpu: values.defaultContainerCpu,
                defaultContainerMemory: values.defaultContainerMemory,
              },
            });
            if (!res.ok) {
              setBindingError(res.error ?? '绑定校验失败');
              return;
            }
            setDrawerOpen(false);
            message.success(`环境 ${values.identifier} 已通过冲突与配额校验并保存`);
          }}
        >
          <Form.Item
            name="identifier"
            label="环境标识（映射为目标集群 Namespace）"
            rules={[{ required: true }]}
          >
            <Input className="cndp-mono" placeholder="例如 uat-sg" disabled={Boolean(editingEnv)} />
          </Form.Item>
          <Form.Item name="displayName" label="环境展示名称" rules={[{ required: true }]}>
            <Input placeholder="例如 新加坡 UAT 验收环境" />
          </Form.Item>
          <Form.Item name="tier" label="环境级别" initialValue="staging">
            <Select
              options={[
                { value: 'dev', label: '研发/测试' },
                { value: 'staging', label: '预发灰度' },
                { value: 'prod', label: '生产环境' },
              ]}
            />
          </Form.Item>
          <Form.Item name="clusterId" label="绑定目标纳管集群" rules={[{ required: true }]}>
            <Select
              options={state.clusters.map((c) => ({
                value: c.id,
                disabled: c.onboardStatus !== 'managed',
                label: `${c.name} (${c.totalCpuCores}C/${c.totalMemGiB}GiB${c.onboardStatus !== 'managed' ? ' · 握手中不可选' : ''})`,
              }))}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="cpuLimitCores" label="Namespace CPU 配额 (Cores)" rules={[{ required: true }]}>
                <InputNumber min={1} max={256} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="memoryLimitGiB" label="Namespace 内存配额 (GiB)" rules={[{ required: true }]}>
                <InputNumber min={2} max={1024} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="defaultContainerCpu" label="LimitRange 默认 CPU" initialValue="500m">
                <Input className="cndp-mono" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="defaultContainerMemory" label="LimitRange 默认内存" initialValue="1Gi">
                <Input className="cndp-mono" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label="环境说明" initialValue="">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Button type="primary" htmlType="submit" block>
            校验 Namespace 冲突、集群容量并保存
          </Button>
        </Form>
      </Drawer>
    </PageContainer>
  );
};

export default EnvClusterTopologyPage;
