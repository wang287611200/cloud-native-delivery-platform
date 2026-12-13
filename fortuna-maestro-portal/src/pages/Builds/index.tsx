import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Drawer, Segmented, Space, Table, Tag } from 'antd';
import React, { useMemo, useState } from 'react';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { UnifiedBuildPipelineViewer } from '@/components/Domain/UnifiedBuildPipelineViewer';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import type { BuildRunRecord } from '@/types/domain';

const BuildPipelinesPage: React.FC = () => {
  const { state } = useModel('portalModel');
  const { getDrawerWidth } = useResponsiveViewport();
  const [filterType, setFilterType] = useState<'all' | 'app' | 'component'>('all');
  const [selectedBuild, setSelectedBuild] = useState<BuildRunRecord | null>(null);

  const allBuilds = useMemo(() => {
    const appBuilds = state.applications.flatMap((a) => a.builds);
    const compBuilds = state.components.flatMap((c) => c.builds);
    const combined = [...appBuilds, ...compBuilds];
    return filterType === 'all' ? combined : combined.filter((b) => b.assetType === filterType);
  }, [filterType, state.applications, state.components]);

  return (
    <PageContainer
      title="构建流水中心"
      subTitle="国内合规域统一构建队列：覆盖业务应用构建与开源组件（Grafana LGTM 等）二次合规构建"
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <div style={{ marginBottom: 14, overflowX: 'auto' }}>
          <Segmented
            value={filterType}
            onChange={(v) => setFilterType(v as 'all' | 'app' | 'component')}
            options={[
              { label: '全部构建', value: 'all' },
              { label: '业务应用构建', value: 'app' },
              { label: '开源组件二次构建', value: 'component' },
            ]}
          />
        </div>

        <Table
          rowKey="id"
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={false}
          dataSource={allBuilds}
          onRow={(r) => ({ onClick: () => setSelectedBuild(r), style: { cursor: 'pointer' } })}
          columns={[
            {
              title: '构建单号',
              dataIndex: 'id',
              render: (v: string) => (
                <span className="cndp-mono" style={{ fontWeight: 600 }}>
                  {v}
                </span>
              ),
            },
            {
              title: '资产名称',
              render: (_: unknown, r: BuildRunRecord) => (
                <Space size={6}>
                  <span className="cndp-mono">{r.assetName}</span>
                  <Tag>{r.assetType === 'app' ? '业务应用' : '开源组件'}</Tag>
                </Space>
              ),
            },
            {
              title: '产出版本 / Commit',
              render: (_: unknown, r: BuildRunRecord) => (
                <span className="cndp-mono">
                  {r.version} ({r.commitSha})
                </span>
              ),
            },
            { title: '触发人', dataIndex: 'triggeredBy' },
            {
              title: '耗时',
              dataIndex: 'durationSec',
              render: (sec: number) => <span className="cndp-mono">{sec}s</span>,
            },
            {
              title: '合规扫描',
              render: (_: unknown, r: BuildRunRecord) => (
                <SemanticStatusPill
                  tone={r.sbomPassed && r.highCveCount === 0 ? 'success' : 'error'}
                  label={`SBOM 通过 · ${r.highCveCount} 高危`}
                  compact
                />
              ),
            },
          ]}
        />
      </div>

      <Drawer
        title={selectedBuild ? `构建流水线详情 · ${selectedBuild.id} (${selectedBuild.assetName})` : '构建详情'}
        width={getDrawerWidth(760)}
        open={Boolean(selectedBuild)}
        onClose={() => setSelectedBuild(null)}
        destroyOnClose
      >
        {selectedBuild && <UnifiedBuildPipelineViewer builds={[selectedBuild]} />}
      </Drawer>
    </PageContainer>
  );
};

export default BuildPipelinesPage;
