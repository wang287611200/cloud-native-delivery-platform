import { PlusOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Button, Drawer, Form, Input, message, Select, Switch, Table, Tag } from 'antd';
import React, { useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { PlatformRole, PlatformUserRecord } from '@/types/domain';

const ROLE_META: Record<PlatformRole, { color: string; label: string }> = {
  platform_admin: { color: 'blue', label: '平台管理员' },
  auditor: { color: 'purple', label: '平台审计员' },
  standard_user: { color: 'default', label: '普通用户' },
};

const PlatformUsersPage: React.FC = () => {
  const { state, createPlatformUser, updatePlatformUserRole, togglePlatformUserStatus } =
    useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form] = Form.useForm();

  return (
    <PageContainer
      title="平台用户管理"
      tags={<DataProvenanceTag kind="control_plane_config" detail="身份与角色源" />}
      subTitle="预置维护平台用户账号与三级平台角色（平台管理员 / 审计员 / 普通用户）"
      extra={[
        <AccessGuardWrapper key="add" allowed={access.canManageUsers}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawerOpen(true)}>
            新建平台用户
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
          dataSource={state.platformUsers}
          columns={[
            { title: '姓名', dataIndex: 'name' },
            {
              title: '企业邮箱',
              dataIndex: 'email',
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            { title: '所属部门', dataIndex: 'department' },
            { title: '认证来源', dataIndex: 'authSource', render: (v: string) => <Tag>{v}</Tag> },
            {
              title: '平台角色',
              render: (_: unknown, r: PlatformUserRecord) => (
                <AccessGuardWrapper
                  allowed={access.canManageUsers}
                  fallback={<Tag color={ROLE_META[r.platformRole].color}>{ROLE_META[r.platformRole].label}</Tag>}
                >
                  <Select
                    size="small"
                    value={r.platformRole}
                    style={{ width: 130 }}
                    onChange={(role: PlatformRole) => {
                      updatePlatformUserRole(r.id, role);
                      message.success(`已调整 ${r.name} 为 ${ROLE_META[role].label}`);
                    }}
                    options={[
                      { value: 'platform_admin', label: '平台管理员' },
                      { value: 'auditor', label: '平台审计员' },
                      { value: 'standard_user', label: '普通用户' },
                    ]}
                  />
                </AccessGuardWrapper>
              ),
            },
            {
              title: '状态',
              render: (_: unknown, r: PlatformUserRecord) => (
                <AccessGuardWrapper
                  allowed={access.canManageUsers}
                  fallback={<Tag color={r.status === 'active' ? 'green' : 'red'}>{r.status === 'active' ? '正常' : '已停用'}</Tag>}
                >
                  <Switch
                    checked={r.status === 'active'}
                    onChange={() => {
                      togglePlatformUserStatus(r.id);
                      message.success(`已更新用户 ${r.name} 状态`);
                    }}
                  />
                </AccessGuardWrapper>
              ),
            },
          ]}
        />
      </div>

      <Drawer
        title="新建平台用户账号"
        width={getDrawerWidth(460)}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values: {
            name: string;
            email: string;
            department: string;
            platformRole: PlatformRole;
          }) => {
            createPlatformUser(values);
            setDrawerOpen(false);
            form.resetFields();
            message.success(`已创建平台用户 ${values.name}`);
          }}
        >
          <Form.Item name="name" label="用户姓名" rules={[{ required: true }]}>
            <Input placeholder="例如 吴工" />
          </Form.Item>
          <Form.Item name="email" label="企业邮箱" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="wu@corp.internal" />
          </Form.Item>
          <Form.Item name="department" label="所属部门" rules={[{ required: true }]}>
            <Input placeholder="平台安全部" />
          </Form.Item>
          <Form.Item name="platformRole" label="平台级角色" initialValue="standard_user">
            <Select
              options={[
                { value: 'standard_user', label: '普通用户（可自主创建/加入团队）' },
                { value: 'auditor', label: '平台审计员（全局只读与合规审计）' },
                { value: 'platform_admin', label: '平台管理员（全局读写与治理）' },
              ]}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            创建用户
          </Button>
        </Form>
      </Drawer>
    </PageContainer>
  );
};

export default PlatformUsersPage;
