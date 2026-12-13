import { Alert, Button, Drawer, List, Space, Tag, Typography } from 'antd';
import React from 'react';
import { evaluateAppDecommissionPreflight } from '@/services/domainRules';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import type { ApplicationRecord, DeliveryRecord } from '@/types/domain';

const { Text } = Typography;

interface DecommissionPreflightDrawerProps {
  app: ApplicationRecord | null;
  deliveries: DeliveryRecord[];
  onClose: () => void;
  onUninstallAll: (appId: string) => void;
  onConfirmDecommission: (appId: string) => void;
}

export const DecommissionPreflightDrawer: React.FC<DecommissionPreflightDrawerProps> = ({
  app,
  deliveries,
  onClose,
  onUninstallAll,
  onConfirmDecommission,
}) => {
  const { getDrawerWidth } = useResponsiveViewport();
  const preflight = app ? evaluateAppDecommissionPreflight(app, deliveries) : null;

  return (
    <Drawer
      title={app ? `应用下线防呆门禁预检 · ${app.name}` : '应用下线预检'}
      width={getDrawerWidth(560)}
      open={Boolean(app)}
      onClose={onClose}
      destroyOnClose
    >
      {app && preflight && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {preflight.canDecommissionImmediately ? (
            <Alert
              type="success"
              showIcon
              message="跨区域实例清零检查通过"
              description="所有区域与环境均无运行中工作负载，可安全执行下线归档（将自动吊销团队外游客授权并保留审计存证）。"
            />
          ) : (
            <Alert
              type="error"
              showIcon
              message={`下线门禁拦截：检测到 ${preflight.activeDeployments.length} 个环境仍有运行中实例`}
              description="为防止海外/国内纳管集群残留孤儿工作负载，请先通过三段式跨境链路一键下发卸载意图并等待区域执行面确认清理。"
            />
          )}

          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              1. 跨区域运行实例核查
            </Text>
            <List
              bordered
              size="small"
              locale={{ emptyText: '所有环境运行实例已清零（0 Ready）' }}
              dataSource={preflight.activeDeployments}
              renderItem={(item) => (
                <List.Item>
                  <Space>
                    <Tag color="red">运行中</Tag>
                    <span className="cndp-mono">{item.envIdentifier}</span>
                    <Text type="secondary" className="cndp-mono">
                      {item.clusterName} ({item.readyPods} Pods)
                    </Text>
                  </Space>
                </List.Item>
              )}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              2. 关联外部游客权限自动回收检查
            </Text>
            <div className="cndp-panel" style={{ padding: 12, fontSize: 13 }}>
              下线确认后将自动吊销 <Text strong>{preflight.activeGuestCount}</Text>{' '}
              名团队外只读游客授权，并永久保留全链路审计日志供审计员核查。
            </div>
          </div>

          <Space style={{ marginTop: 8 }}>
            {!preflight.canDecommissionImmediately && (
              <Button type="primary" danger onClick={() => onUninstallAll(app.id)}>
                一键下发跨区卸载意图并清零实例
              </Button>
            )}
            <Button
              type="primary"
              danger
              disabled={!preflight.canDecommissionImmediately}
              onClick={() => onConfirmDecommission(app.id)}
            >
              确认下线并只读归档应用
            </Button>
          </Space>
        </div>
      )}
    </Drawer>
  );
};
