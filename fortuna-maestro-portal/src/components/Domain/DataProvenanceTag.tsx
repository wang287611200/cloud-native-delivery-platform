import { CloudDownloadOutlined, EditOutlined, SyncOutlined } from '@ant-design/icons';
import { Tag } from 'antd';
import React from 'react';
import type { DataProvenanceKind } from '@/types/domain';

interface DataProvenanceTagProps {
  kind: DataProvenanceKind;
  detail?: string;
}

const META: Record<
  DataProvenanceKind,
  { color: string; label: string; icon: React.ReactNode }
> = {
  control_plane_config: {
    color: 'blue',
    label: '控制面预置',
    icon: <EditOutlined />,
  },
  workflow_generated: {
    color: 'purple',
    label: '流程自动产出',
    icon: <SyncOutlined />,
  },
  plane_reported: {
    color: 'cyan',
    label: '执行面上报',
    icon: <CloudDownloadOutlined />,
  },
};

export const DataProvenanceTag: React.FC<DataProvenanceTagProps> = ({ kind, detail }) => {
  const meta = META[kind];
  return (
    <Tag color={meta.color} icon={meta.icon} style={{ marginInlineEnd: 0 }}>
      {detail ? `${meta.label} · ${detail}` : meta.label}
    </Tag>
  );
};
