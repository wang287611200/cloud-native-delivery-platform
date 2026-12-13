import { CloudUploadOutlined, PlusOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel } from '@umijs/max';
import { Button, Drawer, Form, Input, message, Segmented, Select, Space, Table, Tag } from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { ComponentCatalogBadge } from '@/components/Domain/LifecycleStatusBadge';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { OpenSourceComponentRecord } from '@/types/domain';

const BuildComponentsListPage: React.FC = () => {
  const { state, onboardOpenSourceComponent } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();

  const [category, setCategory] = useState<string>('全部');
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [form] = Form.useForm();

  const filtered = useMemo(
    () =>
      category === '全部'
        ? state.components
        : state.components.filter((c) => c.category === category),
    [category, state.components],
  );

  return (
    <PageContainer
      title="组件管理"
      tags={<DataProvenanceTag kind="control_plane_config" detail="开源组件供应链目录" />}
      subTitle="构建中心开源组件目录（引入上游组件、维护国内合规补丁配方与版本安全召回）"
      extra={[
        <AccessGuardWrapper key="add" allowed={access.canManageComponents}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOnboardOpen(true)}>
            引入开源组件
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <div style={{ marginBottom: 14, overflowX: 'auto' }}>
          <Segmented
            value={category}
            onChange={(val) => setCategory(String(val))}
            options={['全部', '可观测性', '安全治理', '流量网关', '存储引擎']}
          />
        </div>

        <Table
          rowKey="id"
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={false}
          locale={{ emptyText: '暂无开源组件，点击右上角「引入开源组件」登记上游仓库与合规补丁配方' }}
          dataSource={filtered}
          onRow={(r) => ({
            onClick: () => history.push(`/build/components/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '组件名称',
              render: (_: unknown, r: OpenSourceComponentRecord) => (
                <div>
                  <span style={{ fontWeight: 600 }}>{r.displayName}</span>{' '}
                  <span className="cndp-mono" style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                    ({r.name})
                  </span>
                  <div style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                    {r.description}
                  </div>
                </div>
              ),
            },
            { title: '分类', dataIndex: 'category', width: 100, render: (v: string) => <Tag>{v}</Tag> },
            {
              title: '上游 / 内部认证版',
              render: (_: unknown, r: OpenSourceComponentRecord) => (
                <span className="cndp-mono">
                  {r.upstreamVersion} → {r.internalVersion}
                </span>
              ),
            },
            {
              title: '目录生命周期',
              dataIndex: 'catalogStatus',
              render: (st) => <ComponentCatalogBadge status={st} />,
            },
            {
              title: '安全召回提醒',
              render: (_: unknown, r: OpenSourceComponentRecord) =>
                r.versions.some((v) => v.status === 'revoked') ? (
                  <Tag color="red">含已召回版本</Tag>
                ) : (
                  <Tag color="green">无高危召回</Tag>
                ),
            },
            {
              title: '操作',
              width: 180,
              render: (_: unknown, r: OpenSourceComponentRecord) => (
                <Space size={4} wrap={false}>
                  <Button
                    type="link"
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      history.push(`/build/components/${r.id}`);
                    }}
                  >
                    配方与版本
                  </Button>
                  <Button
                    type="link"
                    size="small"
                    icon={<CloudUploadOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      history.push(`/delivery/components/${r.id}`);
                    }}
                  >
                    去分发
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </div>

      <Drawer
        title="引入上游开源组件与国内合规二次构建配方"
        width={getDrawerWidth(520)}
        open={onboardOpen}
        onClose={() => setOnboardOpen(false)}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values: {
            name: string;
            displayName: string;
            category: OpenSourceComponentRecord['category'];
            upstreamRepo: string;
            upstreamVersion: string;
            baseImageId?: string;
            description: string;
            patchText: string;
          }) => {
            onboardOpenSourceComponent({
              ...values,
              patchNotes: values.patchText.split('\n'),
            });
            setOnboardOpen(false);
            form.resetFields();
            message.success(`已引入开源组件 ${values.displayName}（初始状态：引入评估）`);
          }}
        >
          <Form.Item name="name" label="组件唯一标识" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="例如 envoy-gateway" />
          </Form.Item>
          <Form.Item name="displayName" label="组件展示名" rules={[{ required: true }]}>
            <Input placeholder="例如 Envoy Gateway 企业合规版" />
          </Form.Item>
          <Form.Item name="category" label="组件分类" initialValue="流量网关">
            <Select
              options={[
                { value: '可观测性', label: '可观测性' },
                { value: '安全治理', label: '安全治理' },
                { value: '流量网关', label: '流量网关' },
                { value: '存储引擎', label: '存储引擎' },
              ]}
            />
          </Form.Item>
          <Form.Item name="upstreamRepo" label="上游源码 / Helm 仓库" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="github.com/envoyproxy/gateway" />
          </Form.Item>
          <Form.Item name="upstreamVersion" label="上游基线版本" rules={[{ required: true }]}>
            <Input className="cndp-mono" placeholder="v1.2.0" />
          </Form.Item>
          <Form.Item name="baseImageId" label="绑定内部安全基础镜像（来自「安全基线」）">
            <Select
              allowClear
              placeholder="选择已认证内部基础镜像"
              options={state.baseImages
                .filter((i) => i.status === 'approved')
                .map((i) => ({ value: i.id, label: `${i.name} (${i.registryRef})` }))}
            />
          </Form.Item>
          <Form.Item name="description" label="组件简介" rules={[{ required: true }]}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item
            name="patchText"
            label="国内合规二次构建补丁项（每行一条）"
            initialValue={'替换基础镜像为内部认证安全基线\n关闭默认遥测与外部依赖拉取'}
          >
            <Input.TextArea rows={3} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            登记组件并进入引入评估
          </Button>
        </Form>
      </Drawer>
    </PageContainer>
  );
};

export default BuildComponentsListPage;
