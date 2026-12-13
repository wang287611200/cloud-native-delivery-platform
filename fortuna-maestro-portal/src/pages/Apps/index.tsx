import { PlusOutlined, RocketOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel } from '@umijs/max';
import { Button, Form, Input, message, Modal, Select, Space, Table, Tag } from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { AppLifecycleBadge } from '@/components/Domain/LifecycleStatusBadge';
import { computeAccess } from '@/services/domainRules';
import type { ApplicationLifecycleStatus, ApplicationRecord } from '@/types/domain';

const BuildAppsListPage: React.FC = () => {
  const { state, createApplication } = useModel('portalModel');
  const access = computeAccess(state.currentUser);

  const [keyword, setKeyword] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState<'all' | ApplicationLifecycleStatus>('all');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm] = Form.useForm();

  const filteredApps = useMemo(() => {
    return state.applications.filter((app) => {
      if (lifecycleFilter !== 'all' && app.lifecycleStatus !== lifecycleFilter) return false;
      if (
        keyword.trim() &&
        !`${app.name} ${app.description} ${app.ownerName}`
          .toLowerCase()
          .includes(keyword.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [keyword, lifecycleFilter, state.applications]);

  return (
    <PageContainer
      title="应用管理"
      subTitle="构建中心业务应用资产目录（点击任意应用进入独立详情页管理生命周期、构建与成员）"
      extra={[
        <DataProvenanceTag key="src" kind="control_plane_config" detail="研发资产台账" />,
        <AccessGuardWrapper key="create" allowed={access.canCreateApp}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalOpen(true)}>
            新建业务应用
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <div className="cndp-filter-bar" style={{ marginBottom: 14 }}>
          <Input
            allowClear
            placeholder="搜索应用标识、负责人或简介..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 260 }}
          />
          <Select
            value={lifecycleFilter}
            onChange={(val) => setLifecycleFilter(val)}
            style={{ width: 160 }}
            options={[
              { value: 'all', label: '全部生命周期' },
              { value: 'draft', label: '筹备草稿' },
              { value: 'developing', label: '开发迭代' },
              { value: 'active', label: '正式运行' },
              { value: 'frozen', label: '变更冻结' },
              { value: 'decommissioned', label: '下线归档' },
            ]}
          />
        </div>

        <Table
          rowKey="id"
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={false}
          locale={{ emptyText: '暂无业务应用，点击右上角「新建业务应用」录入首个研发资产' }}
          dataSource={filteredApps}
          onRow={(r) => ({
            onClick: () => history.push(`/build/apps/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '应用标识',
              dataIndex: 'name',
              render: (v: string, r: ApplicationRecord) => (
                <div>
                  <span className="cndp-mono" style={{ fontWeight: 600 }}>
                    {v}
                  </span>
                  <div style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                    {r.description}
                  </div>
                </div>
              ),
            },
            { title: '语言栈', dataIndex: 'language', width: 110, render: (v: string) => <Tag>{v}</Tag> },
            {
              title: '最新签名版',
              dataIndex: 'latestVersion',
              width: 120,
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            { title: '负责人', dataIndex: 'ownerName', width: 90 },
            {
              title: '生命周期阶段',
              dataIndex: 'lifecycleStatus',
              width: 130,
              render: (st: ApplicationRecord['lifecycleStatus']) => (
                <AppLifecycleBadge status={st} />
              ),
            },
            {
              title: '操作',
              width: 180,
              render: (_: unknown, r: ApplicationRecord) => (
                <Space size={4} wrap={false}>
                  <Button
                    type="link"
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      history.push(`/build/apps/${r.id}`);
                    }}
                  >
                    进入详情
                  </Button>
                  <Button
                    type="link"
                    size="small"
                    icon={<RocketOutlined />}
                    disabled={r.lifecycleStatus === 'decommissioned'}
                    onClick={(e) => {
                      e.stopPropagation();
                      history.push(`/delivery/apps/${r.id}`);
                    }}
                  >
                    去交付
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title="新建业务应用（初始生命周期：筹备草稿）"
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        onOk={() => createForm.submit()}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={(values: { name: string; description: string; language: string; repoUrl: string }) => {
            createApplication(values);
            setCreateModalOpen(false);
            createForm.resetFields();
            message.success(`应用 ${values.name} 已创建（筹备草稿阶段）`);
          }}
        >
          <Form.Item name="name" label="应用标识" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="例如 settlement-worker" />
          </Form.Item>
          <Form.Item name="language" label="技术栈" initialValue="Go 1.23">
            <Select
              options={[
                { value: 'Go 1.23', label: 'Go 1.23' },
                { value: 'Java 21', label: 'Java 21' },
                { value: 'TypeScript', label: 'TypeScript' },
              ]}
            />
          </Form.Item>
          <Form.Item name="repoUrl" label="代码仓库" rules={[{ required: true }]}>
            <Input placeholder="git.internal/trade/settlement-worker" />
          </Form.Item>
          <Form.Item name="description" label="应用简介" rules={[{ required: true }]}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default BuildAppsListPage;
