import { KeyOutlined, PlusOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Button, Drawer, Form, Input, message, Modal, Space, Switch, Table, Tabs, Tag } from 'antd';
import React, { useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { BuildBaseImageRecord, SigningKeyRecord } from '@/types/domain';

const SecurityBaselinesPage: React.FC = () => {
  const { state, addBaseImage, toggleBaseImageStatus, createSigningKey } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();

  const [imgDrawerOpen, setImgDrawerOpen] = useState(false);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [imgForm] = Form.useForm();
  const [keyForm] = Form.useForm();

  return (
    <PageContainer
      title="构建安全基线"
      tags={<DataProvenanceTag kind="control_plane_config" detail="供应链安全底座" />}
      subTitle="预置维护国内内部认证基础镜像白名单与全局控制面 Ed25519 制品签名密钥元数据"
      extra={[
        <AccessGuardWrapper key="img" allowed={access.canManageBaselines}>
          <Button icon={<PlusOutlined />} onClick={() => setImgDrawerOpen(true)}>
            登记内部基础镜像
          </Button>
          <Button type="primary" icon={<KeyOutlined />} onClick={() => setKeyModalOpen(true)}>
            生成并轮转签名密钥
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <Tabs
          items={[
            {
              key: 'images',
              label: `内部认证基础镜像白名单 (${state.baseImages.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="middle"
                  scroll={{ x: 'max-content' }}
                  pagination={false}
                  locale={{ emptyText: '暂无认证基础镜像，请点击右上角「登记内部基础镜像」预置' }}
                  dataSource={state.baseImages}
                  columns={[
                    { title: '基线名称', dataIndex: 'name' },
                    {
                      title: '镜像引用地址',
                      dataIndex: 'registryRef',
                      render: (v: string) => <span className="cndp-mono">{v}</span>,
                    },
                    { title: '系统发行版', dataIndex: 'osFamily' },
                    {
                      title: '漏洞状态',
                      dataIndex: 'highCveCount',
                      render: (n: number) => (
                        <SemanticStatusPill
                          tone={n === 0 ? 'success' : 'error'}
                          label={`${n} 高危 CVE`}
                          compact
                        />
                      ),
                    },
                    { title: '维护人 / 更新日期', render: (_: unknown, r: BuildBaseImageRecord) => `${r.maintainedBy} · ${r.updatedAt}` },
                    {
                      title: '可用状态',
                      render: (_: unknown, r: BuildBaseImageRecord) => (
                        <AccessGuardWrapper
                          allowed={access.canManageBaselines}
                          fallback={<Tag>{r.status === 'approved' ? '已认证 (只读)' : '已弃用'}</Tag>}
                        >
                          <Switch
                            checked={r.status === 'approved'}
                            onChange={() => {
                              toggleBaseImageStatus(r.id);
                              message.success(`已更新基础镜像 ${r.name} 状态`);
                            }}
                          />
                        </AccessGuardWrapper>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'keys',
              label: `Ed25519 控制面签名密钥 (${state.signingKeys.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="middle"
                  scroll={{ x: 'max-content' }}
                  pagination={false}
                  locale={{ emptyText: '暂无控制面签名密钥，请点击右上角「生成并轮转签名密钥」初始化' }}
                  dataSource={state.signingKeys}
                  columns={[
                    {
                      title: '密钥别名',
                      dataIndex: 'alias',
                      render: (v: string) => <span className="cndp-mono">{v}</span>,
                    },
                    { title: '算法', dataIndex: 'algorithm', render: (v: string) => <Tag color="geekblue">{v}</Tag> },
                    {
                      title: '公钥指纹',
                      dataIndex: 'fingerprint',
                      render: (v: string) => <span className="cndp-mono">{v}</span>,
                    },
                    {
                      title: '有效期',
                      render: (_: unknown, r: SigningKeyRecord) => (
                        <span className="cndp-mono">
                          {r.createdAt} ~ {r.expiresAt}
                        </span>
                      ),
                    },
                    {
                      title: '状态',
                      dataIndex: 'status',
                      render: (st: SigningKeyRecord['status']) => (
                        <SemanticStatusPill
                          tone={st === 'active' ? 'success' : 'neutral'}
                          label={st === 'active' ? '当前主签发密钥' : '历史已轮转（仅验签）'}
                          compact
                        />
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </div>

      <Drawer
        title="登记内部认证基础镜像"
        width={getDrawerWidth(480)}
        open={imgDrawerOpen}
        onClose={() => setImgDrawerOpen(false)}
      >
        <Form
          form={imgForm}
          layout="vertical"
          onFinish={(values: { name: string; registryRef: string; osFamily: string }) => {
            addBaseImage(values);
            setImgDrawerOpen(false);
            imgForm.resetFields();
            message.success(`已登记安全基础镜像 ${values.name}`);
          }}
        >
          <Form.Item name="name" label="基线名称" rules={[{ required: true }]}>
            <Input placeholder="例如 Node 22 国内安全基线" />
          </Form.Item>
          <Form.Item name="registryRef" label="内部镜像地址" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="registry.internal/base/node:22-alpine-cn1" />
          </Form.Item>
          <Form.Item name="osFamily" label="底层系统" rules={[{ required: true }]}>
            <Input placeholder="Alpine Linux 3.20" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            保存至白名单
          </Button>
        </Form>
      </Drawer>

      <Modal
        title="生成并轮转 Ed25519 控制面签名密钥"
        open={keyModalOpen}
        onCancel={() => setKeyModalOpen(false)}
        onOk={() => keyForm.submit()}
      >
        <Form
          form={keyForm}
          layout="vertical"
          onFinish={(values: { alias: string }) => {
            createSigningKey(values.alias);
            setKeyModalOpen(false);
            keyForm.resetFields();
            message.success(`已生成新签名密钥 ${values.alias}，旧密钥转为仅验签态`);
          }}
        >
          <Space direction="vertical" style={{ width: '100%' }}>
            <Form.Item
              name="alias"
              label="新密钥别名"
              rules={[{ required: true }]}
              initialValue="control-plane-prod-2027q1"
            >
              <Input className="cndp-mono" />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default SecurityBaselinesPage;
