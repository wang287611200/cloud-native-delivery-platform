import { PlusOutlined, UserAddOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import {
  Button,
  Form,
  Input,
  message,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { computeAccess, isGuestExpired } from '@/services/domainRules';
import type { TeamJoinRequest, TeamMemberItem, TeamMemberRole } from '@/types/domain';

const { Text } = Typography;

const TeamAutonomyPage: React.FC = () => {
  const {
    state,
    createTeam,
    inviteTeamMember,
    toggleTeamAdminRole,
    handleJoinRequest,
    revokeExternalGuest,
  } = useModel('portalModel');
  const access = computeAccess(state.currentUser);

  const activeTeam = useMemo(
    () => state.teams.find((t) => t.id === state.currentUser.activeTeamId) ?? state.teams[0],
    [state.currentUser.activeTeamId, state.teams],
  );

  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [teamForm] = Form.useForm();
  const [inviteForm] = Form.useForm();

  const teamExternalGuests = useMemo(() => {
    return state.applications
      .filter((app) => app.teamId === activeTeam?.id)
      .flatMap((app) =>
        app.members
          .filter((m) => m.role === 'external_guest')
          .map((m) => ({ ...m, appId: app.id, appName: app.name })),
      );
  }, [activeTeam?.id, state.applications]);

  if (!activeTeam) {
    return <PageContainer title="团队成员">暂无团队信息</PageContainer>;
  }

  const pendingJoinCount = activeTeam.joinRequests.filter((r) => r.status === 'pending').length;

  return (
    <PageContainer
      title={`团队自治 · ${activeTeam.name}`}
      subTitle={activeTeam.description}
      extra={[
        <AccessGuardWrapper key="newTeam" allowed={!access.isReadOnlyGlobal}>
          <Button icon={<PlusOutlined />} onClick={() => setCreateTeamOpen(true)}>
            自建新团队
          </Button>
        </AccessGuardWrapper>,
        <AccessGuardWrapper key="invite" allowed={access.canManageTeam}>
          <Button type="primary" icon={<UserAddOutlined />} onClick={() => setInviteOpen(true)}>
            邀请团队成员
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <Tabs
          items={[
            {
              key: 'members',
              label: `团队成员 (${activeTeam.members.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  pagination={false}
                  dataSource={activeTeam.members}
                  columns={[
                    { title: '姓名', dataIndex: 'name' },
                    {
                      title: '邮箱',
                      dataIndex: 'email',
                      render: (v: string) => <span className="cndp-mono">{v}</span>,
                    },
                    {
                      title: '团队角色',
                      dataIndex: 'role',
                      render: (role: TeamMemberRole) => (
                        <Tag color={role === 'team_admin' ? 'blue' : 'default'}>
                          {role === 'team_admin' ? '团队管理员' : '团队成员'}
                        </Tag>
                      ),
                    },
                    { title: '加入方式', dataIndex: 'joinedVia' },
                    { title: '负责/参与应用', dataIndex: 'appsSummary' },
                    {
                      title: '自治操作',
                      render: (_: unknown, r: TeamMemberItem) => (
                        <AccessGuardWrapper
                          allowed={access.canManageTeam && r.joinedVia !== '创建人'}
                        >
                          <Button
                            type="link"
                            size="small"
                            onClick={() => {
                              toggleTeamAdminRole(activeTeam.id, r.id);
                              message.success(`已调整 ${r.name} 的团队管理员身份`);
                            }}
                          >
                            {r.role === 'team_admin' ? '降级为成员' : '指派为团队管理员'}
                          </Button>
                        </AccessGuardWrapper>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'requests',
              label: `入队申请审批 (${pendingJoinCount})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  pagination={false}
                  dataSource={activeTeam.joinRequests}
                  columns={[
                    { title: '申请人', dataIndex: 'applicantName' },
                    { title: '所属部门', dataIndex: 'department' },
                    { title: '申请说明', dataIndex: 'reason' },
                    { title: '申请时间', dataIndex: 'requestedAt' },
                    {
                      title: '状态',
                      dataIndex: 'status',
                      render: (st: TeamJoinRequest['status']) => (
                        <Tag color={st === 'approved' ? 'green' : st === 'pending' ? 'gold' : 'red'}>
                          {st === 'approved' ? '已同意' : st === 'pending' ? '待审批' : '已拒绝'}
                        </Tag>
                      ),
                    },
                    {
                      title: '操作',
                      render: (_: unknown, r: TeamJoinRequest) => (
                        <AccessGuardWrapper allowed={access.canManageTeam && r.status === 'pending'}>
                          <Space size={4}>
                            <Button
                              type="link"
                              size="small"
                              onClick={() => {
                                handleJoinRequest(activeTeam.id, r.id, 'approved');
                                message.success(`已同意 ${r.applicantName} 加入团队`);
                              }}
                            >
                              同意
                            </Button>
                            <Button
                              type="link"
                              danger
                              size="small"
                              onClick={() => {
                                handleJoinRequest(activeTeam.id, r.id, 'rejected');
                                message.info(`已拒绝 ${r.applicantName} 的入队申请`);
                              }}
                            >
                              拒绝
                            </Button>
                          </Space>
                        </AccessGuardWrapper>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'guests',
              label: `应用外部游客与自动回收 (${teamExternalGuests.length})`,
              children: (
                <div>
                  <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 12 }}>
                    集中审计本团队各应用受邀的外部只读游客；超期游客自动标记失效，并支持团队管理员一键即时吊销。
                  </Text>
                  <Table
                    rowKey="id"
                    size="small"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    dataSource={teamExternalGuests}
                    columns={[
                      { title: '外部游客', dataIndex: 'userName' },
                      { title: '所属组织', dataIndex: 'department' },
                      {
                        title: '授权查看应用',
                        dataIndex: 'appName',
                        render: (v: string) => <span className="cndp-mono">{v}</span>,
                      },
                      {
                        title: '授权状态',
                        render: (_: unknown, r) => {
                          if (r.revoked) return <Tag color="red">已人工吊销</Tag>;
                          if (isGuestExpired(r.expiresAt)) {
                            return <Tag color="red">到期已自动回收</Tag>;
                          }
                          return <Tag color="green">有效（只读）</Tag>;
                        },
                      },
                      {
                        title: '有效期',
                        dataIndex: 'expiresAt',
                        render: (v?: string) => <span className="cndp-mono">{v ?? '-'}</span>,
                      },
                      {
                        title: '操作',
                        render: (_: unknown, r) => (
                          <AccessGuardWrapper
                            allowed={
                              access.canManageTeam && !r.revoked && !isGuestExpired(r.expiresAt)
                            }
                          >
                            <Button
                              type="link"
                              danger
                              size="small"
                              onClick={() => {
                                revokeExternalGuest(r.appId, r.id);
                                message.success(`已吊销外部游客 ${r.userName} 对 ${r.appName} 的访问`);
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

      <Modal
        title="自主创建新团队（创建人自动成为团队管理员）"
        open={createTeamOpen}
        onCancel={() => setCreateTeamOpen(false)}
        onOk={() => teamForm.submit()}
      >
        <Form
          form={teamForm}
          layout="vertical"
          onFinish={(values: { name: string; code: string; description: string }) => {
            createTeam(values);
            setCreateTeamOpen(false);
            teamForm.resetFields();
            message.success(`已创建团队「${values.name}」，你已成为团队管理员`);
          }}
        >
          <Form.Item name="name" label="团队名称" rules={[{ required: true }]}>
            <Input placeholder="例如 跨境风控团队" />
          </Form.Item>
          <Form.Item name="code" label="团队标识" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="risk-control" />
          </Form.Item>
          <Form.Item name="description" label="团队职责" rules={[{ required: true }]}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`邀请成员加入「${activeTeam.name}」`}
        open={inviteOpen}
        onCancel={() => setInviteOpen(false)}
        onOk={() => inviteForm.submit()}
      >
        <Form
          form={inviteForm}
          layout="vertical"
          onFinish={(values: { name: string; email: string; role: TeamMemberRole }) => {
            inviteTeamMember(activeTeam.id, values);
            setInviteOpen(false);
            inviteForm.resetFields();
            message.success(`已邀请 ${values.name} 加入团队`);
          }}
        >
          <Form.Item name="name" label="成员姓名" rules={[{ required: true }]}>
            <Input placeholder="例如 周工" />
          </Form.Item>
          <Form.Item name="email" label="企业邮箱" rules={[{ required: true }]}>
            <Input placeholder="zhou@corp.internal" />
          </Form.Item>
          <Form.Item name="role" label="初始团队角色" initialValue="team_member">
            <Select
              options={[
                { value: 'team_member', label: '团队成员' },
                { value: 'team_admin', label: '团队管理员' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default TeamAutonomyPage;
