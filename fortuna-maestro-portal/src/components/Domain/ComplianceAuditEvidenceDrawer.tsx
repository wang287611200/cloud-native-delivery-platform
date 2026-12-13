import { Descriptions, Drawer, Steps, Typography } from 'antd';
import React from 'react';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import type { AuditLogEntry } from '@/types/domain';

const { Text } = Typography;

interface ComplianceAuditEvidenceDrawerProps {
  entry: AuditLogEntry | null;
  onClose: () => void;
}

export const ComplianceAuditEvidenceDrawer: React.FC<ComplianceAuditEvidenceDrawerProps> = ({
  entry,
  onClose,
}) => {
  const { getDrawerWidth } = useResponsiveViewport();

  return (
    <Drawer
      title={entry ? `跨境合规审计证据链 · ${entry.id}` : '审计证据链'}
      width={getDrawerWidth(660)}
      open={Boolean(entry)}
      onClose={onClose}
      destroyOnClose
    >
      {entry && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
            <Descriptions.Item label="审计单号">
              <span className="cndp-mono">{entry.id}</span>
            </Descriptions.Item>
            <Descriptions.Item label="发生时间">
              <span className="cndp-mono">{entry.timestamp}</span>
            </Descriptions.Item>
            <Descriptions.Item label="区域链路">{entry.regionBoundary}</Descriptions.Item>
            <Descriptions.Item label="存证状态">
              <SemanticStatusPill
                tone={
                  entry.evidenceStatus === 'verified'
                    ? 'success'
                    : entry.evidenceStatus === 'awaiting_receipt'
                      ? 'warning'
                      : 'error'
                }
                label={
                  entry.evidenceStatus === 'verified'
                    ? '完整存证'
                    : entry.evidenceStatus === 'awaiting_receipt'
                      ? '等待回执'
                      : '合规拦截'
                }
                compact
              />
            </Descriptions.Item>
            <Descriptions.Item label="操作主体">
              {entry.actorName} ({entry.actorRoleLabel})
            </Descriptions.Item>
            <Descriptions.Item label="事件类型">{entry.eventType}</Descriptions.Item>
            <Descriptions.Item label="变更资产" span={2}>
              <span className="cndp-mono">{entry.assetSummary}</span>
            </Descriptions.Item>
          </Descriptions>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 12 }}>
              四段式不可篡改存证链路
            </Text>
            <Steps
              direction="vertical"
              size="small"
              items={[
                {
                  title: '1. 发起与合规审批记录',
                  status: 'finish',
                  description: entry.evidenceChain.approvalRecord,
                },
                {
                  title: '2. 控制面意图哈希签名',
                  status: 'finish',
                  description: <span className="cndp-mono">{entry.evidenceChain.intentHash}</span>,
                },
                {
                  title: '3. 区域执行面单向 Pull 回执',
                  status: entry.evidenceStatus === 'awaiting_receipt' ? 'process' : 'finish',
                  description: entry.evidenceChain.pullReceipt,
                },
                {
                  title: '4. 纳管集群变更差异报告',
                  status: entry.evidenceStatus === 'verified' ? 'finish' : 'wait',
                  description: (
                    <span className="cndp-mono">{entry.evidenceChain.clusterDiffSummary}</span>
                  ),
                },
              ]}
            />
          </div>
        </div>
      )}
    </Drawer>
  );
};
