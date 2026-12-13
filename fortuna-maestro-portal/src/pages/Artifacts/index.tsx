import { RocketOutlined, WarningOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel } from '@umijs/max';
import { Button, Form, Input, message, Modal, Segmented, Space, Table, Tag } from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { ArtifactLifecycleBadge } from '@/components/Domain/LifecycleStatusBadge';
import { computeAccess } from '@/services/domainRules';
import type { SignedArtifactRecord } from '@/types/domain';

const ArtifactRegistryPage: React.FC = () => {
  const { state, revokeArtifactVersion } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const [typeFilter, setTypeFilter] = useState<'all' | 'app' | 'component'>('all');
  const [revokeTarget, setRevokeTarget] = useState<SignedArtifactRecord | null>(null);
  const [form] = Form.useForm();

  const filtered = useMemo(
    () =>
      typeFilter === 'all'
        ? state.artifacts
        : state.artifacts.filter((a) => a.assetType === typeFilter),
    [state.artifacts, typeFilter],
  );

  return (
    <PageContainer
      title="合规制品仓库"
      subTitle="构建中心与交付中心的唯一安全契约边界：仅允许已通过 SBOM/CVE 门禁并签名的制品进入跨境交付链路"
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <div style={{ marginBottom: 14, overflowX: 'auto' }}>
          <Segmented
            value={typeFilter}
            onChange={(v) => setTypeFilter(v as 'all' | 'app' | 'component')}
            options={[
              { label: '全部已签制品', value: 'all' },
              { label: '业务应用制品', value: 'app' },
              { label: '开源组件制品', value: 'component' },
            ]}
          />
        </div>

        <Table
          rowKey="id"
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={false}
          dataSource={filtered}
          columns={[
            {
              title: '制品编号',
              dataIndex: 'id',
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            {
              title: '资产与版本',
              render: (_: unknown, r: SignedArtifactRecord) => (
                <Space size={6}>
                  <span className="cndp-mono" style={{ fontWeight: 600 }}>
                    {r.assetName}
                  </span>
                  <Tag>{r.assetType === 'app' ? '应用' : '组件'}</Tag>
                  <span className="cndp-mono">{r.version}</span>
                </Space>
              ),
            },
            {
              title: 'Digest / 签名',
              render: (_: unknown, r: SignedArtifactRecord) => (
                <span className="cndp-mono" style={{ fontSize: 12 }}>
                  {r.digest} · {r.signature}
                </span>
              ),
            },
            {
              title: '制品状态',
              dataIndex: 'lifecycleStatus',
              render: (st) => <ArtifactLifecycleBadge status={st} />,
            },
            {
              title: '说明',
              render: (_: unknown, r: SignedArtifactRecord) =>
                r.revokeReason ?? `SBOM 通过 · ${r.highCveCount} 高危 CVE · ${r.signedAt}`,
            },
            {
              title: '操作',
              render: (_: unknown, r: SignedArtifactRecord) => (
                <Space size={4}>
                  <Button
                    type="link"
                    size="small"
                    icon={<RocketOutlined />}
                    disabled={r.lifecycleStatus !== 'certified'}
                    onClick={() =>
                      history.push(
                        r.assetType === 'app'
                          ? `/delivery/apps/${r.assetId}`
                          : `/delivery/components/${r.assetId}`,
                      )
                    }
                  >
                    去交付
                  </Button>
                  <AccessGuardWrapper
                    allowed={access.canRevokeArtifacts && r.lifecycleStatus === 'certified'}
                  >
                    <Button
                      type="link"
                      danger
                      size="small"
                      icon={<WarningOutlined />}
                      onClick={() => setRevokeTarget(r)}
                    >
                      安全召回
                    </Button>
                  </AccessGuardWrapper>
                </Space>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title={
          revokeTarget
            ? `安全召回制品 · ${revokeTarget.assetName} ${revokeTarget.version}`
            : '安全召回'
        }
        open={Boolean(revokeTarget)}
        onCancel={() => setRevokeTarget(null)}
        onOk={() => form.submit()}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values: { reason: string }) => {
            if (!revokeTarget) return;
            revokeArtifactVersion(revokeTarget.assetId, revokeTarget.version, values.reason);
            setRevokeTarget(null);
            form.resetFields();
            message.warning(`已安全召回 ${revokeTarget.assetName} ${revokeTarget.version}`);
          }}
        >
          <Form.Item name="reason" label="CVE 或安全召回原因" rules={[{ required: true }]}>
            <Input placeholder="例如 CVE-2026-8801 严重漏洞" />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default ArtifactRegistryPage;
