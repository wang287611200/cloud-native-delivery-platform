import { SafetyCertificateOutlined } from '@ant-design/icons';
import { Empty, Input, Space, Steps, Typography } from 'antd';
import React, { useMemo, useState } from 'react';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import type { BuildRunRecord } from '@/types/domain';

const { Text } = Typography;

interface UnifiedBuildPipelineViewerProps {
  builds: BuildRunRecord[];
  patchNotes?: string[];
}

export const UnifiedBuildPipelineViewer: React.FC<UnifiedBuildPipelineViewerProps> = ({
  builds,
  patchNotes,
}) => {
  const [selectedBuildId, setSelectedBuildId] = useState<string | undefined>(builds[0]?.id);
  const [logKeyword, setLogKeyword] = useState('');

  const activeBuild = useMemo(
    () => builds.find((b) => b.id === selectedBuildId) ?? builds[0],
    [builds, selectedBuildId],
  );

  if (!activeBuild) {
    return <Empty description="暂无构建记录，可点击上方按钮发起首次合规构建" />;
  }

  const filteredLogs = logKeyword.trim()
    ? activeBuild.logs.filter((line) => line.toLowerCase().includes(logKeyword.toLowerCase()))
    : activeBuild.logs;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <Space size={8} wrap>
          {builds.slice(0, 5).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedBuildId(b.id)}
              style={{
                cursor: 'pointer',
                padding: '4px 12px',
                borderRadius: 6,
                border:
                  b.id === activeBuild.id
                    ? '1px solid var(--cndp-primary)'
                    : '1px solid var(--cndp-border)',
                background:
                  b.id === activeBuild.id
                    ? 'var(--cndp-primary-soft-bg)'
                    : 'var(--cndp-bg-surface)',
                color: b.id === activeBuild.id ? 'var(--cndp-primary)' : 'var(--cndp-text-primary)',
                fontSize: 13,
                fontWeight: 500,
              }}
              className="cndp-mono"
            >
              {b.version} ({b.id})
            </button>
          ))}
        </Space>

        <Space size={8}>
          <SemanticStatusPill
            tone={activeBuild.sbomPassed && activeBuild.highCveCount === 0 ? 'success' : 'error'}
            label={`SBOM 通过 · ${activeBuild.highCveCount} 高危 CVE`}
          />
          <Text type="secondary" className="cndp-mono" style={{ fontSize: 12 }}>
            {activeBuild.branch} @ {activeBuild.commitSha} · {activeBuild.durationSec}s
          </Text>
        </Space>
      </div>

      <Steps
        size="small"
        items={activeBuild.stages.map((stage) => ({
          title: stage.name,
          description: <span className="cndp-mono">{stage.duration}</span>,
          status: stage.status,
        }))}
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: patchNotes && patchNotes.length > 0 ? '1fr 1.4fr' : '1fr',
          gap: 16,
        }}
      >
        {patchNotes && patchNotes.length > 0 && (
          <div className="cndp-panel" style={{ padding: 14 }}>
            <Space size={6} style={{ marginBottom: 10 }}>
              <SafetyCertificateOutlined style={{ color: 'var(--cndp-primary)' }} />
              <Text strong style={{ fontSize: 13 }}>
                国内合规二次构建补丁摘要
              </Text>
            </Space>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--cndp-text-secondary)', fontSize: 13 }}>
              {patchNotes.map((note) => (
                <li key={note} style={{ marginBottom: 6 }}>
                  {note}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="cndp-panel" style={{ padding: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <Text strong style={{ fontSize: 13 }}>
              构建流水线只读日志 ({activeBuild.id})
            </Text>
            <Input
              size="small"
              allowClear
              placeholder="筛选日志关键字..."
              value={logKeyword}
              onChange={(e) => setLogKeyword(e.target.value)}
              style={{ width: 200 }}
            />
          </div>
          <div className="cndp-log-console">
            {filteredLogs.length === 0 ? (
              <div>未匹配到日志行</div>
            ) : (
              filteredLogs.map((line) => <div key={line}>{line}</div>)
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
