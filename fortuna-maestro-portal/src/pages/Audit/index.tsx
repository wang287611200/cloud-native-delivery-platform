import { DownloadOutlined, FileProtectOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Button, Input, message, Select, Space, Table, Tag } from 'antd';
import React, { useMemo, useState } from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { ComplianceAuditEvidenceDrawer } from '@/components/Domain/ComplianceAuditEvidenceDrawer';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { computeAccess } from '@/services/domainRules';
import type { AuditLogEntry } from '@/types/domain';

const ComplianceAuditPage: React.FC = () => {
  const { state } = useModel('portalModel');
  const access = computeAccess(state.currentUser);

  const [boundaryFilter, setBoundaryFilter] = useState<'all' | 'cross' | 'domestic'>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [keyword, setKeyword] = useState('');
  const [activeEntry, setActiveEntry] = useState<AuditLogEntry | null>(null);

  const filteredLogs = useMemo(() => {
    return state.auditLogs.filter((entry) => {
      if (boundaryFilter === 'cross' && !entry.isCrossBorder) return false;
      if (boundaryFilter === 'domestic' && entry.isCrossBorder) return false;
      if (eventFilter !== 'all' && entry.eventType !== eventFilter) return false;
      if (
        keyword.trim() &&
        !`${entry.id} ${entry.assetSummary} ${entry.actorName}`
          .toLowerCase()
          .includes(keyword.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [boundaryFilter, eventFilter, keyword, state.auditLogs]);

  return (
    <PageContainer
      title="全链路跨境合规审计中心"
      subTitle="不可篡改记录全局意图签名、跨境审批门禁、区域执行面 Pull 回执、集群纳管与权限变更存证"
      extra={[
        <AccessGuardWrapper key="export" allowed={access.canExportAudit}>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={() => message.success(`已导出 ${filteredLogs.length} 条跨境合规审计报告`)}
          >
            导出合规审计报告
          </Button>
        </AccessGuardWrapper>,
      ]}
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <div className="cndp-filter-bar" style={{ marginBottom: 16 }}>
          <Select
            value={boundaryFilter}
            onChange={(val) => setBoundaryFilter(val)}
            style={{ width: 160 }}
            options={[
              { value: 'all', label: '边界: 全部链路' },
              { value: 'cross', label: '仅跨境交付链路' },
              { value: 'domestic', label: '仅国内控制面' },
            ]}
          />
          <Select
            value={eventFilter}
            onChange={(val) => setEventFilter(val)}
            style={{ width: 160 }}
            options={[
              { value: 'all', label: '事件: 全部类型' },
              { value: '应用交付', label: '应用交付' },
              { value: '组件交付', label: '组件交付' },
              { value: '集群纳管', label: '集群纳管' },
              { value: '环境绑定', label: '环境绑定' },
              { value: '权限变更', label: '权限变更' },
            ]}
          />
          <Input
            allowClear
            placeholder="搜索审计单号、资产或操作人..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 260 }}
          />
        </div>

        <Table
          rowKey="id"
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={false}
          dataSource={filteredLogs}
          columns={[
            {
              title: '审计时间',
              dataIndex: 'timestamp',
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            {
              title: '区域边界',
              render: (_: unknown, r: AuditLogEntry) => (
                <Space size={6}>
                  {r.isCrossBorder ? <Tag color="geekblue">跨境</Tag> : <Tag>国内</Tag>}
                  <span className="cndp-mono" style={{ fontSize: 12 }}>
                    {r.regionBoundary}
                  </span>
                </Space>
              ),
            },
            {
              title: '操作主体',
              render: (_: unknown, r: AuditLogEntry) => `${r.actorName} (${r.actorRoleLabel})`,
            },
            {
              title: '事件类型',
              dataIndex: 'eventType',
              render: (t: string) => <Tag>{t}</Tag>,
            },
            {
              title: '变更资产与摘要',
              dataIndex: 'assetSummary',
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            {
              title: '证据链状态',
              dataIndex: 'evidenceStatus',
              render: (st: AuditLogEntry['evidenceStatus']) => (
                <SemanticStatusPill
                  tone={st === 'verified' ? 'success' : st === 'awaiting_receipt' ? 'warning' : 'error'}
                  label={st === 'verified' ? '完整存证' : st === 'awaiting_receipt' ? '待回执' : '已拦截'}
                  compact
                />
              ),
            },
            {
              title: '存证详情',
              render: (_: unknown, r: AuditLogEntry) => (
                <Button
                  type="link"
                  size="small"
                  icon={<FileProtectOutlined />}
                  onClick={() => setActiveEntry(r)}
                >
                  证据链
                </Button>
              ),
            },
          ]}
        />
      </div>

      <ComplianceAuditEvidenceDrawer entry={activeEntry} onClose={() => setActiveEntry(null)} />
    </PageContainer>
  );
};

export default ComplianceAuditPage;
