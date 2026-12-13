import { Descriptions, Drawer, List, Typography } from 'antd';
import React from 'react';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import type { K8sResourceItem } from '@/types/domain';

const { Text } = Typography;

interface ClusterResourceStatusDrawerProps {
  resource: K8sResourceItem | null;
  clusterName?: string;
  onClose: () => void;
}

export const ClusterResourceStatusDrawer: React.FC<ClusterResourceStatusDrawerProps> = ({
  resource,
  clusterName,
  onClose,
}) => {
  const { getDrawerWidth } = useResponsiveViewport();

  return (
    <Drawer
      title={resource ? `集群资源详情 · ${resource.kind}/${resource.name}` : '集群资源详情'}
      width={getDrawerWidth(620)}
      open={Boolean(resource)}
      onClose={onClose}
      destroyOnClose
    >
      {resource && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
            <Descriptions.Item label="所属集群">
              <span className="cndp-mono">{clusterName ?? '-'}</span>
            </Descriptions.Item>
            <Descriptions.Item label="Namespace">
              <span className="cndp-mono">{resource.namespace}</span>
            </Descriptions.Item>
            <Descriptions.Item label="资源类型">{resource.kind}</Descriptions.Item>
            <Descriptions.Item label="运行状态">
              <SemanticStatusPill
                tone={
                  resource.status === 'healthy'
                    ? 'success'
                    : resource.status === 'updating'
                      ? 'warning'
                      : 'error'
                }
                label={resource.statusLabel}
                compact
              />
            </Descriptions.Item>
            <Descriptions.Item label="实例/修订">
              <span className="cndp-mono">{resource.replicas}</span>
            </Descriptions.Item>
            <Descriptions.Item label="镜像版本">
              <span className="cndp-mono">{resource.version}</span>
            </Descriptions.Item>
          </Descriptions>

          {resource.driftDiff && (
            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                期望意图 vs 集群上报差异（Drift Check）
              </Text>
              <div className="cndp-log-console" style={{ maxHeight: 140 }}>
                {resource.driftDiff}
              </div>
            </div>
          )}

          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              区域执行面最新上报事件
            </Text>
            <List
              bordered
              size="small"
              dataSource={resource.events}
              renderItem={(ev) => (
                <List.Item>
                  <span className="cndp-mono" style={{ fontSize: 12 }}>
                    {ev}
                  </span>
                </List.Item>
              )}
            />
          </div>
        </div>
      )}
    </Drawer>
  );
};
