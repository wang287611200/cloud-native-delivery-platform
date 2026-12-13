import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import {
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  message,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
} from 'antd';
import React, { useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type {
  CompliancePolicyRule,
  EnvironmentTier,
  FreezeWindowRule,
  NotificationSubscription,
} from '@/types/domain';

const CompliancePoliciesPage: React.FC = () => {
  const {
    state,
    togglePolicyRule,
    createPolicyRule,
    deletePolicyRule,
    toggleFreezeWindow,
    createFreezeWindow,
    deleteFreezeWindow,
    toggleNotificationSub,
    createNotificationSub,
    deleteNotificationSub,
  } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();

  const [policyDrawerOpen, setPolicyDrawerOpen] = useState(false);
  const [freezeDrawerOpen, setFreezeDrawerOpen] = useState(false);
  const [notifyDrawerOpen, setNotifyDrawerOpen] = useState(false);
  const [policyForm] = Form.useForm();
  const [freezeForm] = Form.useForm();
  const [notifyForm] = Form.useForm();

  return (
    <PageContainer
      title="合规策略中心"
      tags={<DataProvenanceTag kind="control_plane_config" detail="治理规则预置" />}
      subTitle="统一配置跨境交付门禁策略、发布封网冻结窗口与飞书/企微事件通知订阅（完整 CRUD）"
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <Tabs
          items={[
            {
              key: 'policies',
              label: `跨境门禁规则 (${state.policies.length})`,
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                    <AccessGuardWrapper allowed={access.canManagePolicies}>
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => setPolicyDrawerOpen(true)}
                      >
                        新建门禁规则
                      </Button>
                    </AccessGuardWrapper>
                  </div>
                  <Table
                    rowKey="id"
                    size="middle"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    dataSource={state.policies}
                    columns={[
                      { title: '策略名称', dataIndex: 'name' },
                      {
                        title: '适用边界 / 级别',
                        render: (_: unknown, r: CompliancePolicyRule) => (
                          <Space size={6}>
                            <Tag color={r.regionScope === 'cross_border' ? 'geekblue' : 'default'}>
                              {r.regionScope === 'cross_border' ? '跨境链路' : '国内域'}
                            </Tag>
                            <Tag>{r.envTier}</Tag>
                          </Space>
                        ),
                      },
                      {
                        title: 'SBOM & 高危 CVE 门禁',
                        render: (_: unknown, r: CompliancePolicyRule) => (
                          <span className="cndp-mono">
                            {r.requireSbom ? '强制 SBOM' : '可选'} · 高危上限 {r.maxHighCve}
                          </span>
                        ),
                      },
                      {
                        title: 'Ed25519 / 审批人数',
                        render: (_: unknown, r: CompliancePolicyRule) => (
                          <span className="cndp-mono">
                            {r.requireEd25519Signature ? '强制验签' : '不要求'} · 需{' '}
                            {r.requiredApprovals} 人审批
                          </span>
                        ),
                      },
                      {
                        title: '启用状态',
                        render: (_: unknown, r: CompliancePolicyRule) => (
                          <AccessGuardWrapper
                            allowed={access.canManagePolicies}
                            fallback={<Tag>{r.enabled ? '已启用 (只读)' : '未启用 (只读)'}</Tag>}
                          >
                            <Space size={8}>
                              <Switch
                                checked={r.enabled}
                                onChange={() => {
                                  togglePolicyRule(r.id);
                                  message.success(`已切换策略「${r.name}」状态`);
                                }}
                              />
                              <Button
                                type="link"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={() => {
                                  deletePolicyRule(r.id);
                                  message.info(`已删除策略「${r.name}」`);
                                }}
                              />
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
              key: 'freeze',
              label: `发布窗口与封网冻结 (${state.freezeWindows.length})`,
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                    <AccessGuardWrapper allowed={access.canManagePolicies}>
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => setFreezeDrawerOpen(true)}
                      >
                        新建封网窗口
                      </Button>
                    </AccessGuardWrapper>
                  </div>
                  <Table
                    rowKey="id"
                    size="middle"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    dataSource={state.freezeWindows}
                    columns={[
                      { title: '封网窗口名称', dataIndex: 'name' },
                      {
                        title: '锁定环境',
                        render: (_: unknown, r: FreezeWindowRule) => (
                          <Space size={4} wrap>
                            {r.envIdentifiers.map((e) => (
                              <Tag key={e} color="geekblue" className="cndp-mono">
                                {e}
                              </Tag>
                            ))}
                          </Space>
                        ),
                      },
                      {
                        title: '生效时段',
                        render: (_: unknown, r: FreezeWindowRule) => (
                          <span className="cndp-mono" style={{ fontSize: 12 }}>
                            {r.startAt} ~ {r.endAt}
                          </span>
                        ),
                      },
                      {
                        title: '状态',
                        render: (_: unknown, r: FreezeWindowRule) => (
                          <SemanticStatusPill
                            tone={r.active ? 'error' : 'neutral'}
                            label={r.active ? '封网生效中' : '未激活'}
                            compact
                          />
                        ),
                      },
                      {
                        title: '操作',
                        render: (_: unknown, r: FreezeWindowRule) => (
                          <AccessGuardWrapper
                            allowed={access.canManagePolicies}
                            fallback={<Tag>仅只读</Tag>}
                          >
                            <Space size={8}>
                              <Switch
                                checked={r.active}
                                onChange={() => {
                                  toggleFreezeWindow(r.id);
                                  message.warning(
                                    r.active ? `已解除封网「${r.name}」` : `已激活封网「${r.name}」`,
                                  );
                                }}
                              />
                              <Button
                                type="link"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={() => deleteFreezeWindow(r.id)}
                              />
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
              key: 'notifications',
              label: `事件通知与审批触达 (${state.notifications.length})`,
              children: (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                    <AccessGuardWrapper allowed={access.canManagePolicies}>
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => setNotifyDrawerOpen(true)}
                      >
                        新增通知订阅
                      </Button>
                    </AccessGuardWrapper>
                  </div>
                  <Table
                    rowKey="id"
                    size="middle"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    dataSource={state.notifications}
                    columns={[
                      { title: '订阅名称', dataIndex: 'name' },
                      {
                        title: '渠道',
                        dataIndex: 'channel',
                        render: (ch: string) => <Tag color="blue">{ch}</Tag>,
                      },
                      {
                        title: 'Webhook（脱敏）',
                        dataIndex: 'endpointMask',
                        render: (v: string) => <span className="cndp-mono">{v}</span>,
                      },
                      {
                        title: '订阅事件',
                        dataIndex: 'events',
                        render: (evs: string[]) => (
                          <Space size={4} wrap>
                            {evs.map((e) => (
                              <Tag key={e}>{e}</Tag>
                            ))}
                          </Space>
                        ),
                      },
                      {
                        title: '启用',
                        render: (_: unknown, r: NotificationSubscription) => (
                          <AccessGuardWrapper
                            allowed={access.canManagePolicies}
                            fallback={<Tag>{r.enabled ? '已订阅 (只读)' : '已停用 (只读)'}</Tag>}
                          >
                            <Space size={8}>
                              <Switch
                                checked={r.enabled}
                                onChange={() => {
                                  toggleNotificationSub(r.id);
                                  message.success(`已更新通知订阅「${r.name}」`);
                                }}
                              />
                              <Button
                                type="link"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={() => deleteNotificationSub(r.id)}
                              />
                            </Space>
                          </AccessGuardWrapper>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
          ]}
        />
      </div>

      <Drawer
        title="新建跨境合规门禁规则"
        width={getDrawerWidth(460)}
        open={policyDrawerOpen}
        onClose={() => setPolicyDrawerOpen(false)}
      >
        <Form
          form={policyForm}
          layout="vertical"
          onFinish={(values: {
            name: string;
            regionScope: 'domestic' | 'cross_border' | 'all';
            envTier: EnvironmentTier | 'all';
            requireSbom: boolean;
            maxHighCve: number;
            requireEd25519Signature: boolean;
            requiredApprovals: number;
          }) => {
            createPolicyRule(values);
            setPolicyDrawerOpen(false);
            policyForm.resetFields();
            message.success(`已创建门禁规则「${values.name}」`);
          }}
        >
          <Form.Item name="name" label="规则名称" rules={[{ required: true }]}>
            <Input placeholder="例如 欧洲生产 GDPR 强门禁" />
          </Form.Item>
          <Form.Item name="regionScope" label="适用边界" initialValue="cross_border">
            <Select
              options={[
                { value: 'cross_border', label: '跨境链路' },
                { value: 'domestic', label: '国内域' },
                { value: 'all', label: '全局' },
              ]}
            />
          </Form.Item>
          <Form.Item name="envTier" label="环境级别" initialValue="prod">
            <Select
              options={[
                { value: 'prod', label: '生产环境' },
                { value: 'staging', label: '预发灰度' },
                { value: 'dev', label: '研发测试' },
                { value: 'all', label: '全部级别' },
              ]}
            />
          </Form.Item>
          <Form.Item name="requireSbom" label="强制 SBOM 完整校验" valuePropName="checked" initialValue>
            <Switch />
          </Form.Item>
          <Form.Item name="requireEd25519Signature" label="强制 Ed25519 验签" valuePropName="checked" initialValue>
            <Switch />
          </Form.Item>
          <Form.Item name="maxHighCve" label="允许高危 CVE 上限" initialValue={0}>
            <InputNumber min={0} max={10} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="requiredApprovals" label="最少审批人数" initialValue={2}>
            <InputNumber min={0} max={5} style={{ width: '100%' }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            保存门禁规则
          </Button>
        </Form>
      </Drawer>

      <Drawer
        title="新建发布封网冻结窗口"
        width={getDrawerWidth(460)}
        open={freezeDrawerOpen}
        onClose={() => setFreezeDrawerOpen(false)}
      >
        <Form
          form={freezeForm}
          layout="vertical"
          onFinish={(values: {
            name: string;
            envIdentifiers: string[];
            startAt: string;
            endAt: string;
            allowEmergencyHotfix: boolean;
            reason: string;
          }) => {
            createFreezeWindow(values);
            setFreezeDrawerOpen(false);
            freezeForm.resetFields();
            message.warning(`已创建并激活封网窗口「${values.name}」`);
          }}
        >
          <Form.Item name="name" label="封网名称" rules={[{ required: true }]}>
            <Input placeholder="例如 春节海外生产封网期" />
          </Form.Item>
          <Form.Item name="envIdentifiers" label="锁定环境" rules={[{ required: true }]}>
            <Select
              mode="multiple"
              options={state.environments.map((e) => ({ value: e.identifier, label: e.identifier }))}
            />
          </Form.Item>
          <Form.Item name="startAt" label="开始时间" initialValue="2026-12-24 00:00">
            <Input className="cndp-mono" />
          </Form.Item>
          <Form.Item name="endAt" label="结束时间" initialValue="2026-12-26 23:59">
            <Input className="cndp-mono" />
          </Form.Item>
          <Form.Item name="allowEmergencyHotfix" label="允许紧急热修审批豁免" valuePropName="checked" initialValue>
            <Switch />
          </Form.Item>
          <Form.Item name="reason" label="封网说明" rules={[{ required: true }]}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            创建并激活封网
          </Button>
        </Form>
      </Drawer>

      <Drawer
        title="新增事件通知 Webhook 订阅"
        width={getDrawerWidth(460)}
        open={notifyDrawerOpen}
        onClose={() => setNotifyDrawerOpen(false)}
      >
        <Form
          form={notifyForm}
          layout="vertical"
          onFinish={(values: {
            name: string;
            channel: NotificationSubscription['channel'];
            endpointMask: string;
            events: string[];
          }) => {
            createNotificationSub(values);
            setNotifyDrawerOpen(false);
            notifyForm.resetFields();
            message.success(`已新增通知订阅「${values.name}」`);
          }}
        >
          <Form.Item name="name" label="订阅名称" rules={[{ required: true }]}>
            <Input placeholder="例如 跨境发布审批通知群" />
          </Form.Item>
          <Form.Item name="channel" label="渠道类型" initialValue="飞书机器人">
            <Select
              options={[
                { value: '飞书机器人', label: '飞书机器人' },
                { value: '企业微信', label: '企业微信' },
                { value: '钉钉机器人', label: '钉钉机器人' },
                { value: 'Webhook', label: '自定义 Webhook' },
              ]}
            />
          </Form.Item>
          <Form.Item name="endpointMask" label="Webhook URL" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..." />
          </Form.Item>
          <Form.Item
            name="events"
            label="订阅事件类型"
            initialValue={['跨境审批待办', '集群配置漂移', 'CVE 安全召回']}
          >
            <Select
              mode="multiple"
              options={[
                { value: '跨境审批待办', label: '跨境审批待办' },
                { value: '执行面失联/延迟', label: '执行面失联/延迟' },
                { value: '集群配置漂移', label: '集群配置漂移' },
                { value: 'CVE 安全召回', label: 'CVE 安全召回' },
                { value: 'mTLS 证书到期预警', label: 'mTLS 证书到期预警' },
              ]}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            保存通知订阅
          </Button>
        </Form>
      </Drawer>
    </PageContainer>
  );
};

export default CompliancePoliciesPage;
