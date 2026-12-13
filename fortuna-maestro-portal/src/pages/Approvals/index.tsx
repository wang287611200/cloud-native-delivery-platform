import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Button, message, Space, Table, Tag, Typography } from 'antd';
import React from 'react';
import { AccessGuardWrapper } from '@/components/Domain/AccessGuardWrapper';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { ApprovalRecord } from '@/types/domain';

const { Text } = Typography;

const TYPE_LABELS: Record<ApprovalRecord['type'], string> = {
  cross_border_delivery: '跨境交付门禁',
  cluster_onboard: '集群纳管握手',
  team_join: '团队入队申请',
  app_decommission: '应用下线审批',
  emergency_hotfix: '封网紧急豁免',
};

const ApprovalsPage: React.FC = () => {
  const { state, runDeliveryAction, completeClusterOnboarding, handleJoinRequest } =
    useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { isMobile } = useResponsiveViewport();

  const handleApprove = (record: ApprovalRecord) => {
    if (record.type === 'cross_border_delivery' || record.type === 'emergency_hotfix') {
      runDeliveryAction(record.relatedId, 'approve');
      message.success(`已签发跨境交付意图 ${record.relatedId}`);
    } else if (record.type === 'cluster_onboard') {
      completeClusterOnboarding(record.relatedId);
      message.success(`已确认集群纳管就绪`);
    } else if (record.type === 'team_join') {
      handleJoinRequest(record.teamId, record.relatedId, 'approved');
      message.success(`已同意 ${record.applicant} 加入团队`);
    }
  };

  return (
    <PageContainer
      title="审批中心"
      subTitle="统一处理跨境交付合规门禁签发、集群纳管握手确认与团队自治入队审批"
    >
      <div className="cndp-panel" style={{ padding: isMobile ? 12 : 16 }}>
        {isMobile ? (
          <div className="cndp-mobile-card-list" data-testid="approvals-mobile-cards">
            {state.approvals.length === 0 ? (
              <Text type="secondary">当前无审批记录</Text>
            ) : (
              state.approvals.map((r) => (
                <div key={r.id} className="cndp-mobile-card">
                  <div className="cndp-mobile-card-header">
                    <Space size={6} wrap>
                      <Tag color={r.type === 'cross_border_delivery' ? 'geekblue' : 'blue'}>
                        {TYPE_LABELS[r.type]}
                      </Tag>
                      <span className="cndp-mono" style={{ fontSize: 12, color: 'var(--cndp-text-muted)' }}>
                        {r.id}
                      </span>
                    </Space>
                    <SemanticStatusPill
                      tone={r.status === 'approved' ? 'success' : r.status === 'pending' ? 'warning' : 'error'}
                      label={r.status === 'approved' ? '已通过' : r.status === 'pending' ? '待审批' : '已驳回'}
                      compact
                    />
                  </div>
                  <Text strong style={{ fontSize: 14 }}>
                    {r.title}
                  </Text>
                  <div className="cndp-mobile-card-meta">
                    <span className="cndp-mono">{r.targetSummary}</span>
                    <span>{r.complianceSummary}</span>
                  </div>
                  <AccessGuardWrapper allowed={access.canApproveRequests && r.status === 'pending'}>
                    <div className="cndp-mobile-card-actions">
                      <Button type="primary" block onClick={() => handleApprove(r)}>
                        批准通过
                      </Button>
                    </div>
                  </AccessGuardWrapper>
                </div>
              ))
            )}
          </div>
        ) : (
          <Table
            rowKey="id"
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={false}
            dataSource={state.approvals}
            columns={[
              {
                title: '单号',
                dataIndex: 'id',
                render: (v: string) => <span className="cndp-mono">{v}</span>,
              },
              {
                title: '审批类型',
                dataIndex: 'type',
                render: (t: ApprovalRecord['type']) => (
                  <Tag color={t === 'cross_border_delivery' ? 'geekblue' : 'blue'}>
                    {TYPE_LABELS[t]}
                  </Tag>
                ),
              },
              { title: '审批事项', dataIndex: 'title' },
              {
                title: '目标范围',
                dataIndex: 'targetSummary',
                render: (v: string) => <span className="cndp-mono">{v}</span>,
              },
              { title: '合规预检摘要', dataIndex: 'complianceSummary' },
              {
                title: '状态',
                dataIndex: 'status',
                render: (st: ApprovalRecord['status']) => (
                  <SemanticStatusPill
                    tone={st === 'approved' ? 'success' : st === 'pending' ? 'warning' : 'error'}
                    label={st === 'approved' ? '已通过' : st === 'pending' ? '待审批' : '已驳回'}
                    compact
                  />
                ),
              },
              {
                title: '操作',
                render: (_: unknown, r: ApprovalRecord) => (
                  <AccessGuardWrapper allowed={access.canApproveRequests && r.status === 'pending'}>
                    <Space size={4}>
                      <Button type="primary" size="small" onClick={() => handleApprove(r)}>
                        批准通过
                      </Button>
                    </Space>
                  </AccessGuardWrapper>
                ),
              },
            ]}
          />
        )}
      </div>
    </PageContainer>
  );
};

export default ApprovalsPage;
