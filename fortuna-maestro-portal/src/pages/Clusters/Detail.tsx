import { ArrowLeftOutlined, DeleteOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useModel, useParams } from '@umijs/max';
import {
  Alert,
  Button,
  Descriptions,
  message,
  Result,
  Space,
  Steps,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import React from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { DataProvenanceTag } from '@/components/Domain/DataProvenanceTag';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { computeAccess, evaluateClusterOffboardPreflight } from '@/services/domainRules';

const { Text } = Typography;

const ClusterDetailPage: React.FC = () => {
  const { clusterId } = useParams<{ clusterId: string }>();
  const { state, completeClusterOnboarding, offboardCluster } = useModel('portalModel');
  const access = computeAccess(state.currentUser);

  const cluster = state.clusters.find((c) => c.id === clusterId);
  if (!cluster) {
    return (
      <PageContainer header={{ title: undefined }}>
        <Result
          status="404"
          title="未找到纳管集群"
          extra={
            <Button type="primary" onClick={() => history.push('/infra/clusters')}>
              返回集群列表
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const offboardCheck = evaluateClusterOffboardPreflight(
    cluster.id,
    state.environments,
    state.components,
    state.deliveries,
  );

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
              onClick={() => history.push('/infra/clusters')}
            >
              返回列表
            </Button>
            <span>|</span>
            <span>
              环境集群 / 集群纳管 / <span className="cndp-mono">{cluster.name}</span>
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
                {cluster.name}
              </Text>
              <SemanticStatusPill
                tone={cluster.onboardStatus === 'managed' ? 'success' : 'warning'}
                label={cluster.onboardStatus === 'managed' ? '已纳管' : '纳管握手中'}
                compact={false}
              />
              <DataProvenanceTag kind="plane_reported" detail={`${cluster.regionPlaneId} 上报`} />
            </Space>

            <AccessGuardWrapper
              allowed={access.canApproveRequests && cluster.onboardStatus === 'handshaking'}
            >
              <Button
                type="primary"
                onClick={() => {
                  completeClusterOnboarding(cluster.id);
                  message.success(`集群 ${cluster.name} 已完成执行面握手`);
                }}
              >
                确认纳管就绪
              </Button>
            </AccessGuardWrapper>
          </div>
        </div>

        <div className="cndp-panel" style={{ padding: 18 }}>
          <Tabs
            items={[
              {
                key: 'handshake',
                label: '纳管握手与元数据',
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    <Descriptions bordered size="small" column={2}>
                      <Descriptions.Item label="归属区域执行面">
                        <span className="cndp-mono">{cluster.regionPlaneId}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="Kubernetes 版本">
                        <span className="cndp-mono">{cluster.k8sVersion}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="内网 API Server" span={2}>
                        <span className="cndp-mono">{cluster.apiServerEndpoint}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="总容量">
                        <span className="cndp-mono">
                          {cluster.totalCpuCores}C / {cluster.totalMemGiB}GiB ({cluster.nodeCount} 节点)
                        </span>
                      </Descriptions.Item>
                      <Descriptions.Item label="申请人">{cluster.createdBy}</Descriptions.Item>
                    </Descriptions>

                    <div>
                      <Text strong style={{ display: 'block', marginBottom: 12 }}>
                        区域执行面单向 Pull 纳管握手流水
                      </Text>
                      <Steps
                        direction="vertical"
                        size="small"
                        items={cluster.handshakeSteps.map((s) => ({
                          title: s.title,
                          status: s.status,
                          description: `${s.timestamp ? `[${s.timestamp}] ` : ''}${s.detail}`,
                        }))}
                      />
                    </div>
                  </div>
                ),
              },
              {
                key: 'assets',
                label: '承载环境与组件',
                children: (
                  <Descriptions bordered size="small" column={1}>
                    <Descriptions.Item label="已绑定环境 (Namespace)">
                      {offboardCheck.boundEnvs.length > 0 ? (
                        <Space wrap>
                          {offboardCheck.boundEnvs.map((e) => (
                            <Tag key={e} color="blue" className="cndp-mono">
                              {e}
                            </Tag>
                          ))}
                        </Space>
                      ) : (
                        '暂无绑定环境'
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label="运行中业务应用">
                      {offboardCheck.runningApps.length > 0
                        ? offboardCheck.runningApps.join('、')
                        : '暂无运行中应用'}
                    </Descriptions.Item>
                    <Descriptions.Item label="已安装开源组件">
                      {offboardCheck.installedComponents.length > 0
                        ? offboardCheck.installedComponents.join('、')
                        : '暂无已安装组件'}
                    </Descriptions.Item>
                  </Descriptions>
                ),
              },
              {
                key: 'offboard',
                label: '退管安全预检',
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {offboardCheck.canOffboard ? (
                      <Alert
                        type="success"
                        showIcon
                        message="退管前置防呆检查通过"
                        description="该集群无关联环境、无运行中应用且无已安装组件，可安全退管。"
                      />
                    ) : (
                      <Alert
                        type="error"
                        showIcon
                        message="退管防呆阻断：集群仍承载环境、应用或组件"
                        description="请先在「环境映射」解绑环境，并在「交付中心」完成应用/组件安全卸载。"
                      />
                    )}
                    <AccessGuardWrapper allowed={access.canManageInfra}>
                      <div>
                        <Button
                          type="primary"
                          danger
                          icon={<DeleteOutlined />}
                          disabled={!offboardCheck.canOffboard}
                          onClick={() => {
                            const res = offboardCluster(cluster.id);
                            if (!res.ok) {
                              message.error(res.error);
                              return;
                            }
                            message.success(`集群 ${cluster.name} 已安全退管`);
                            history.push('/infra/clusters');
                          }}
                        >
                          确认安全退管集群
                        </Button>
                      </div>
                    </AccessGuardWrapper>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </div>
    </PageContainer>
  );
};

export default ClusterDetailPage;
