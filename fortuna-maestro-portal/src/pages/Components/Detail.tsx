import {
  ArrowLeftOutlined,
  CloudUploadOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel, useParams } from '@umijs/max';
import {
  Alert,
  Button,
  Descriptions,
  Form,
  Input,
  List,
  message,
  Modal,
  Result,
  Select,
  Space,
  Table,
  Tabs,
  Typography,
} from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import {
  ArtifactLifecycleBadge,
  ComponentCatalogBadge,
} from '@/components/Domain/LifecycleStatusBadge';
import { UnifiedBuildPipelineViewer } from '@/components/Domain/UnifiedBuildPipelineViewer';
import { computeAccess } from '@/services/domainRules';
import type { ComponentCatalogLifecycleStatus } from '@/types/domain';

const { Text } = Typography;

const BuildComponentDetailPage: React.FC = () => {
  const { compId } = useParams<{ compId: string }>();
  const { state, triggerBuild, updateComponentCatalogStatus, revokeArtifactVersion } =
    useModel('portalModel');
  const access = computeAccess(state.currentUser);

  const [revokeTargetVersion, setRevokeTargetVersion] = useState<string | null>(null);
  const [revokeForm] = Form.useForm();

  const activeComp = state.components.find((c) => c.id === compId);

  const affectedClustersByRevoked = useMemo(() => {
    if (!activeComp) return [];
    const revokedVersions = new Set(
      activeComp.versions.filter((v) => v.status === 'revoked').map((v) => v.version),
    );
    return activeComp.deployments.filter((d) => revokedVersions.has(d.version));
  }, [activeComp]);

  if (!activeComp) {
    return (
      <PageContainer header={{ title: undefined }}>
        <Result
          status="404"
          title="未找到开源组件"
          extra={
            <Button type="primary" onClick={() => history.push('/build/components')}>
              返回组件管理列表
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer header={{ title: undefined, breadcrumb: undefined }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
              onClick={() => history.push('/build/components')}
            >
              返回列表
            </Button>
            <span>|</span>
            <span>
              构建中心 / 组件管理 / <span className="cndp-mono">{activeComp.name}</span>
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
              <Text strong style={{ fontSize: 20 }}>
                {activeComp.displayName}
              </Text>
              <ComponentCatalogBadge status={activeComp.catalogStatus} compact={false} />
              <DataProvenanceTag kind="control_plane_config" detail="二次构建配方" />
            </Space>

            <Space size={8} wrap>
              <AccessGuardWrapper allowed={access.canRevokeArtifacts}>
                <Select
                  size="middle"
                  value={activeComp.catalogStatus}
                  style={{ width: 140 }}
                  onChange={(val: ComponentCatalogLifecycleStatus) => {
                    updateComponentCatalogStatus(activeComp.id, val);
                    message.success(`组件目录生命周期已更新为 ${val}`);
                  }}
                  options={[
                    { value: 'evaluating', label: '引入评估' },
                    { value: 'certified_available', label: '认证可用' },
                    { value: 'deprecated', label: '待替换弃用' },
                    { value: 'retired', label: '全局下线' },
                  ]}
                />
              </AccessGuardWrapper>
              <Button
                icon={<CloudUploadOutlined />}
                onClick={() => history.push(`/delivery/components/${activeComp.id}`)}
              >
                前往组件交付
              </Button>
              <AccessGuardWrapper allowed={access.canManageComponents}>
                <Button
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  onClick={() => {
                    const nextVer = `${activeComp.upstreamVersion}-cn${activeComp.versions.length + 1}`;
                    triggerBuild('component', activeComp.id, nextVer);
                    message.success(`已产出合规签名制品 ${activeComp.name} ${nextVer}`);
                  }}
                >
                  触发合规二次构建
                </Button>
              </AccessGuardWrapper>
            </Space>
          </div>
        </div>

        {affectedClustersByRevoked.length > 0 && (
          <Alert
            type="error"
            showIcon
            message={`CVE 安全召回联动：${affectedClustersByRevoked.length} 个纳管集群仍运行已召回版本`}
            description={
              <Space wrap>
                <span className="cndp-mono">
                  {affectedClustersByRevoked.map((c) => `${c.clusterName}(${c.version})`).join('、')}
                </span>
                <Button
                  size="small"
                  type="primary"
                  danger
                  onClick={() => history.push(`/delivery/components/${activeComp.id}`)}
                >
                  去组件交付页批量升级
                </Button>
              </Space>
            }
          />
        )}

        <div className="cndp-panel" style={{ padding: 18 }}>
          <Tabs
            items={[
              {
                key: 'recipe',
                label: '二次构建配方',
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <Descriptions bordered size="small" column={2}>
                      <Descriptions.Item label="上游源码仓库">
                        <span className="cndp-mono">{activeComp.upstreamRepo}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="上游基线版本">
                        <span className="cndp-mono">{activeComp.upstreamVersion}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="最新内部认证版">
                        <span className="cndp-mono">{activeComp.internalVersion}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="分类">{activeComp.category}</Descriptions.Item>
                      <Descriptions.Item label="说明" span={2}>
                        {activeComp.description}
                      </Descriptions.Item>
                    </Descriptions>
                    <div>
                      <Text strong style={{ display: 'block', marginBottom: 8 }}>
                        国内安全合规二次构建补丁清单
                      </Text>
                      <List
                        bordered
                        size="small"
                        dataSource={activeComp.patchNotes}
                        renderItem={(item) => <List.Item>{item}</List.Item>}
                      />
                    </div>
                  </div>
                ),
              },
              {
                key: 'versions',
                label: `版本与安全召回 (${activeComp.versions.length})`,
                children: (
                  <Table
                    size="small"
                    rowKey="version"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    dataSource={activeComp.versions}
                    columns={[
                      {
                        title: '内部发行版本',
                        dataIndex: 'version',
                        render: (v: string) => <span className="cndp-mono">{v}</span>,
                      },
                      {
                        title: 'Digest',
                        dataIndex: 'digest',
                        render: (v: string) => <span className="cndp-mono">{v}</span>,
                      },
                      {
                        title: '版本状态',
                        dataIndex: 'status',
                        render: (st) => <ArtifactLifecycleBadge status={st} />,
                      },
                      { title: '合规与召回说明', dataIndex: 'cveSummary' },
                      {
                        title: '操作',
                        render: (_: unknown, r) => (
                          <AccessGuardWrapper
                            allowed={access.canRevokeArtifacts && r.status === 'certified'}
                          >
                            <Button
                              type="link"
                              danger
                              size="small"
                              icon={<WarningOutlined />}
                              onClick={() => setRevokeTargetVersion(r.version)}
                            >
                              安全召回 (CVE 阻断)
                            </Button>
                          </AccessGuardWrapper>
                        ),
                      },
                    ]}
                  />
                ),
              },
              {
                key: 'builds',
                label: `构建历史 (${activeComp.builds.length})`,
                children: (
                  <UnifiedBuildPipelineViewer
                    builds={activeComp.builds}
                    patchNotes={activeComp.patchNotes}
                  />
                ),
              },
            ]}
          />
        </div>
      </div>

      <Modal
        title={`安全召回版本 · ${activeComp.name} ${revokeTargetVersion ?? ''}`}
        open={Boolean(revokeTargetVersion)}
        onCancel={() => setRevokeTargetVersion(null)}
        onOk={() => revokeForm.submit()}
      >
        <Form
          form={revokeForm}
          layout="vertical"
          onFinish={(values: { reason: string }) => {
            if (!revokeTargetVersion) return;
            revokeArtifactVersion(activeComp.id, revokeTargetVersion, values.reason);
            setRevokeTargetVersion(null);
            revokeForm.resetFields();
            message.warning(`已召回版本 ${revokeTargetVersion}`);
          }}
        >
          <Form.Item name="reason" label="CVE 编号与召回原因" rules={[{ required: true }]}>
            <Input placeholder="例如 CVE-2026-9912 高危漏洞" />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default BuildComponentDetailPage;
