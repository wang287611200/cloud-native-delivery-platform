import { AreaChartOutlined, FileSearchOutlined, NodeIndexOutlined } from '@ant-design/icons';
import { Button, message, Space, Tag, Tooltip } from 'antd';
import React from 'react';
import type { ManagedCluster } from '@/types/domain';

interface ObservabilityQuickLinksProps {
  cluster?: ManagedCluster;
  namespace: string;
  assetName: string;
}

export const ObservabilityQuickLinks: React.FC<ObservabilityQuickLinksProps> = ({
  cluster,
  namespace,
  assetName,
}) => {
  if (!cluster?.hasGrafanaLgtm) {
    return (
      <Tooltip title="请前往「交付中心 -> 组件交付」为该集群安装 Grafana LGTM 合规套件">
        <Tag>未安装 Grafana LGTM</Tag>
      </Tooltip>
    );
  }

  const base = cluster.grafanaBaseUrl ?? 'https://obs.internal/grafana';

  const openContext = (pillar: string, path: string) => {
    const deepUrl = `${base}${path}?var-cluster=${cluster.name}&var-namespace=${namespace}&var-app=${assetName}`;
    message.info(`已生成 ${pillar} 上下文透传链接：${deepUrl}`);
  };

  return (
    <Space size={4} wrap>
      <Button
        size="small"
        type="link"
        icon={<FileSearchOutlined />}
        onClick={() => openContext('Loki 日志', '/explore/loki')}
      >
        Loki 日志
      </Button>
      <Button
        size="small"
        type="link"
        icon={<AreaChartOutlined />}
        onClick={() => openContext('Mimir 指标', '/d/k8s-workload')}
      >
        Mimir 指标
      </Button>
      <Button
        size="small"
        type="link"
        icon={<NodeIndexOutlined />}
        onClick={() => openContext('Tempo 链路', '/explore/tempo')}
      >
        Tempo 链路
      </Button>
    </Space>
  );
};
