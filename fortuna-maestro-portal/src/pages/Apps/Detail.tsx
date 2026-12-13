import {
  ArrowLeftOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  RocketOutlined,
  StopOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel, useParams } from '@umijs/max';
import {
  Alert,
  Button,
  Descriptions,
  Form,
  Input,
  message,
  Modal,
  Result,
  Select,
  Space,
  Steps,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import React, { useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { DecommissionPreflightDrawer } from '@/components/Domain/DecommissionPreflightDrawer';
import { AppLifecycleBadge } from '@/components/Domain/LifecycleStatusBadge';
import { UnifiedBuildPipelineViewer } from '@/components/Domain/UnifiedBuildPipelineViewer';
import { computeAccess, isGuestExpired } from '@/services/domainRules';
import type { ApplicationRecord, AppMemberRole } from '@/types/domain';

const { Text } = Typography;

const ROLE_LABELS: Record<AppMemberRole, string> = {
  app_owner: '应用负责人',
  app_developer: '应用开发',
  external_guest: '外部游客 (只读)',
};

const LIFECYCLE_STEP_INDEX: Record<ApplicationRecord['lifecycleStatus'], number> = {
  draft: 0,
  developing: 1,
  active: 2,
  frozen: 3,
  decommissioned: 4,
};

const BuildAppDetailPage: React.FC = () => {
  const { appId } = useParams<{ appId: string }>();
  const {
    state,
    triggerBuild,
    updateAppLifecycle,
    issueAppUninstallAllEnvs,
    addAppMemberOrGuest,
    revokeExternalGuest,
  } = useModel('portalModel');
  const access = computeAccess(state.currentUser);

  const [freezeModalOpen, setFreezeModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [decommissionOpen, setDecommissionOpen] = useState(false);
  const [freezeForm] = Form.useForm();
  const [inviteForm] = Form.useForm();

  const activeApp = state.applications.find((a) => a.id === appId);
  if (!activeApp) {
    return (
      <PageContainer header={{ title: undefined }}>
        <Result
          status="404"
          title="未找到业务应用"
          extra={
            <Button type="primary" onClick={() => history.push('/build/apps')}>
              返回应用管理列表
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const canMutate = access.canMutateApp(activeApp.id);
  const canManageMembers = access.canManageAppMembers(activeApp.id);

  return (
    <PageContainer header={{ title: undefined, breadcrumb: undefined }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Clean Breadcrumb + Identity Bar */}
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
              onClick={() => history.push('/build/apps')}
            >
              返回列表
            </Button>
            <span>|</span>
            <span>
              构建中心 / 应用管理 / <span className="cndp-mono">{activeApp.name}</span>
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
              <Text strong className="cndp-mono" style={{ fontSize: 20 }}>
                {activeApp.name}
              </Text>
              <AppLifecycleBadge status={activeApp.lifecycleStatus} compact={false} />
              <DataProvenanceTag kind="control_plane_config" detail="研发资产本体" />
            </Space>

            <Space size={8} wrap>
              <Button
                icon={<RocketOutlined />}
                disabled={activeApp.lifecycleStatus === 'decommissioned'}
                onClick={() => history.push(`/delivery/apps/${activeApp.id}`)}
              >
                前往交付中心
              </Button>
              <AccessGuardWrapper
                allowed={canMutate && activeApp.lifecycleStatus !== 'decommissioned'}
              >
                <Button
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  onClick={() => {
                    const nextVer = `v2.4.${activeApp.builds.length + 1}`;
                    triggerBuild('app', activeApp.id, nextVer);
                    message.success(`已构建并签名制品 ${activeApp.name} ${nextVer}（已入制品仓库）`);
                  }}
                >
                  触发合规构建
                </Button>
              </AccessGuardWrapper>
            </Space>
          </div>
        </div>

        {/* Focused 3-Tab Detail Content */}
        <div className="cndp-panel" style={{ padding: 18 }}>
          <Tabs
            items={[
              {
                key: 'lifecycle',
                label: '生命周期与概览',
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    {activeApp.lifecycleStatus === 'frozen' && activeApp.freezeReason && (
                      <Alert
                        type="warning"
                        showIcon
                        message={`变更冻结生效中：${activeApp.freezeReason}`}
                      />
                    )}

                    <Steps
                      size="small"
                      current={LIFECYCLE_STEP_INDEX[activeApp.lifecycleStatus]}
                      items={[
                        { title: '筹备草稿', description: '禁止生产交付' },
                        { title: '开发迭代', description: '允许测试/预发' },
                        { title: '正式运行', description: '全区域多活交付' },
                        { title: '变更冻结', description: '仅允紧急热修' },
                        { title: '下线归档', description: '清零实例+回收游客' },
                      ]}
                    />

                    <Descriptions bordered size="small" column={2}>
                      <Descriptions.Item label="代码仓库">
                        <span className="cndp-mono">{activeApp.repoUrl}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="语言栈">{activeApp.language}</Descriptions.Item>
                      <Descriptions.Item label="应用负责人">{activeApp.ownerName}</Descriptions.Item>
                      <Descriptions.Item label="最新签名制品">
                        <span className="cndp-mono">{activeApp.latestVersion}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="应用简介" span={2}>
                        {activeApp.description}
                      </Descriptions.Item>
                    </Descriptions>

                    <Space size={8} wrap>
                      <AccessGuardWrapper
                        allowed={
                          canManageMembers &&
                          (activeApp.lifecycleStatus === 'active' ||
                            activeApp.lifecycleStatus === 'developing')
                        }
                      >
                        <Button
                          icon={<PauseCircleOutlined />}
                          onClick={() => setFreezeModalOpen(true)}
                        >
                          开启变更冻结
                        </Button>
                      </AccessGuardWrapper>
                      <AccessGuardWrapper
                        allowed={canManageMembers && activeApp.lifecycleStatus === 'frozen'}
                      >
                        <Button
                          type="primary"
                          icon={<PlayCircleOutlined />}
                          onClick={() => {
                            updateAppLifecycle(activeApp.id, 'active');
                            message.success(`已解除 ${activeApp.name} 变更冻结`);
                          }}
                        >
                          解除变更冻结
                        </Button>
                      </AccessGuardWrapper>
                      <AccessGuardWrapper
                        allowed={canManageMembers && activeApp.lifecycleStatus !== 'decommissioned'}
                      >
                        <Button
                          danger
                          icon={<StopOutlined />}
                          onClick={() => setDecommissionOpen(true)}
                        >
                          下线防呆预检
                        </Button>
                      </AccessGuardWrapper>
                    </Space>
                  </div>
                ),
              },
              {
                key: 'builds',
                label: `构建流水 (${activeApp.builds.length})`,
                children: <UnifiedBuildPipelineViewer builds={activeApp.builds} />,
              },
              {
                key: 'members',
                label: `成员与游客 (${activeApp.members.length})`,
                children: (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 12,
                      }}
                    >
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        应用负责人可邀请开发成员或团队外只读游客，超期自动失效并支持一键吊销。
                      </Text>
                      <AccessGuardWrapper
                        allowed={
                          canManageMembers && activeApp.lifecycleStatus !== 'decommissioned'
                        }
                      >
                        <Button size="small" type="primary" onClick={() => setInviteModalOpen(true)}>
                          + 邀请开发 / 外部游客
                        </Button>
                      </AccessGuardWrapper>
                    </div>
                    <Table
                      size="small"
                      rowKey="id"
                      scroll={{ x: 'max-content' }}
                      pagination={false}
                      dataSource={activeApp.members}
                      columns={[
                        { title: '姓名', dataIndex: 'userName' },
                        { title: '所属组织', dataIndex: 'department' },
                        {
                          title: '角色',
                          dataIndex: 'role',
                          render: (role: AppMemberRole) => (
                            <Tag color={role === 'external_guest' ? 'gold' : 'blue'}>
                              {ROLE_LABELS[role]}
                            </Tag>
                          ),
                        },
                        {
                          title: '有效期 / 凭证态',
                          render: (_: unknown, r) => {
                            if (r.revoked) return <Tag color="red">已吊销</Tag>;
                            if (r.role === 'external_guest' && isGuestExpired(r.expiresAt)) {
                              return <Tag color="red">已到期自动失效 ({r.expiresAt})</Tag>;
                            }
                            return <span className="cndp-mono">{r.expiresAt ?? '长期有效'}</span>;
                          },
                        },
                        {
                          title: '操作',
                          render: (_: unknown, r) => (
                            <AccessGuardWrapper
                              allowed={
                                canManageMembers && r.role === 'external_guest' && !r.revoked
                              }
                            >
                              <Button
                                type="link"
                                danger
                                size="small"
                                onClick={() => {
                                  revokeExternalGuest(activeApp.id, r.id);
                                  message.success(`已吊销外部游客 ${r.userName} 访问权限`);
                                }}
                              >
                                一键吊销
                              </Button>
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
      </div>

      <DecommissionPreflightDrawer
        app={decommissionOpen ? activeApp : null}
        deliveries={state.deliveries}
        onClose={() => setDecommissionOpen(false)}
        onUninstallAll={(id) => {
          issueAppUninstallAllEnvs(id);
          message.success('已向全部区域执行面下发卸载意图并清零运行实例');
        }}
        onConfirmDecommission={(id) => {
          const res = updateAppLifecycle(id, 'decommissioned', '已完成跨区清零并归档');
          if (!res.ok) {
            message.error(res.error);
            return;
          }
          setDecommissionOpen(false);
          message.success('应用已安全下线归档，所有外部游客授权已自动回收');
        }}
      />

      <Modal
        title={`开启变更冻结 · ${activeApp.name}`}
        open={freezeModalOpen}
        onCancel={() => setFreezeModalOpen(false)}
        onOk={() => freezeForm.submit()}
      >
        <Form
          form={freezeForm}
          layout="vertical"
          onFinish={(values: { reason: string }) => {
            updateAppLifecycle(activeApp.id, 'frozen', values.reason);
            setFreezeModalOpen(false);
            freezeForm.resetFields();
            message.warning(`已冻结应用 ${activeApp.name} 的常规交付`);
          }}
        >
          <Form.Item name="reason" label="冻结原因" rules={[{ required: true }]}>
            <Input placeholder="例如 大促封网期或合规审查窗口" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`邀请成员或外部游客 · ${activeApp.name}`}
        open={inviteModalOpen}
        onCancel={() => setInviteModalOpen(false)}
        onOk={() => inviteForm.submit()}
      >
        <Form
          form={inviteForm}
          layout="vertical"
          onFinish={(values: {
            userName: string;
            department: string;
            role: AppMemberRole;
            expiresAt?: string;
          }) => {
            addAppMemberOrGuest(activeApp.id, values);
            setInviteModalOpen(false);
            inviteForm.resetFields();
            message.success(`已添加 ${values.userName}`);
          }}
        >
          <Form.Item name="userName" label="用户姓名" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="department" label="所属组织" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="授权角色" initialValue="external_guest">
            <Select
              options={[
                { value: 'app_developer', label: '应用开发人员' },
                { value: 'external_guest', label: '团队外游客（仅只读查看应用）' },
              ]}
            />
          </Form.Item>
          <Form.Item name="expiresAt" label="游客有效期" initialValue="2027-02-01">
            <Input className="cndp-mono" />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default BuildAppDetailPage;
