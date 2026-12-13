import { CloudUploadOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel } from '@umijs/max';
import { Button, Space, Table, Tag } from 'antd';
import React from 'react';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { ComponentCatalogBadge } from '@/components/Domain/LifecycleStatusBadge';
import type { OpenSourceComponentRecord } from '@/types/domain';

const ComponentDeliveryListPage: React.FC = () => {
  const { state } = useModel('portalModel');

  return (
    <PageContainer
      title="组件交付"
      tags={<DataProvenanceTag kind="workflow_generated" detail="多集群组件分发" />}
      subTitle="选择开源组件进入跨集群分发详情（管理多区域安装、CVE 安全召回批量升级与安全卸载）"
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <Table
          rowKey="id"
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={false}
          locale={{ emptyText: '暂无开源组件，请先在「构建中心 -> 组件管理」引入并二次构建认证版本' }}
          dataSource={state.components}
          onRow={(r) => ({
            onClick: () => history.push(`/delivery/components/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '开源组件',
              render: (_: unknown, r: OpenSourceComponentRecord) => (
                <div>
                  <span style={{ fontWeight: 600 }}>{r.displayName}</span>{' '}
                  <span className="cndp-mono" style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                    ({r.name})
                  </span>
                </div>
              ),
            },
            {
              title: '最新认证版',
              dataIndex: 'internalVersion',
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            {
              title: '目录状态',
              dataIndex: 'catalogStatus',
              render: (st) => <ComponentCatalogBadge status={st} />,
            },
            {
              title: '已覆盖集群 / 待升级召回',
              render: (_: unknown, r: OpenSourceComponentRecord) => {
                const revoked = new Set(
                  r.versions.filter((v) => v.status === 'revoked').map((v) => v.version),
                );
                const affected = r.deployments.filter((d) => revoked.has(d.version)).length;
                return (
                  <Space size={6}>
                    <Tag>{r.deployments.length} 集群</Tag>
                    {affected > 0 && <Tag color="red">{affected} 集群待安全升级</Tag>}
                  </Space>
                );
              },
            },
            {
              title: '操作',
              width: 140,
              render: (_: unknown, r: OpenSourceComponentRecord) => (
                <Button
                  type="link"
                  size="small"
                  icon={<CloudUploadOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    history.push(`/delivery/components/${r.id}`);
                  }}
                >
                  进入分发台
                </Button>
              ),
            },
          ]}
        />
      </div>
    </PageContainer>
  );
};

export default ComponentDeliveryListPage;
