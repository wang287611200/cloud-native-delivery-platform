import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Drawer, Input, message, Select, Space, Table, Tag } from 'antd';
import React, { useMemo, useState } from 'react';
import { SemanticStatusPill, type PillTone } from '@/components/Domain/SemanticStatusPill';
import { ThreeTierDeliveryTopology } from '@/components/Domain/ThreeTierDeliveryTopology';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import type { DeliveryIntentKind, DeliveryRecord } from '@/types/domain';

function statusBadge(st: DeliveryRecord['overallStatus']): { tone: PillTone; label: string } {
  switch (st) {
    case 'synced':
      return { tone: 'success', label: '已一致' };
    case 'rolling_out':
    case 'pulling':
      return { tone: 'warning', label: '执行中' };
    case 'pending_approval':
      return { tone: 'warning', label: '待审批' };
    default:
      return { tone: 'error', label: '异常' };
  }
}

const INTENT_LABELS: Record<DeliveryIntentKind, { color: string; label: string }> = {
  release: { color: 'blue', label: '版本发布' },
  routine_change: { color: 'cyan', label: '日常变更' },
  uninstall: { color: 'red', label: '安全卸载' },
  reconcile: { color: 'purple', label: '漂移纠偏' },
};

const DeliveriesPage: React.FC = () => {
  const { state, runDeliveryAction } = useModel('portalModel');
  const access = computeAccess(state.currentUser);
  const { getDrawerWidth } = useResponsiveViewport();
  const [typeFilter, setTypeFilter] = useState<'all' | 'app' | 'component'>('all');
  const [intentFilter, setIntentFilter] = useState<'all' | DeliveryIntentKind>('all');
  const [keyword, setKeyword] = useState('');
  const [drawerDeliveryId, setDrawerDeliveryId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      state.deliveries.filter((d) => {
        if (typeFilter !== 'all' && d.assetType !== typeFilter) return false;
        if (intentFilter !== 'all' && d.intentKind !== intentFilter) return false;
        if (
          state.currentUser.activeRegionId !== 'all' &&
          d.regionPlaneId !== state.currentUser.activeRegionId
        ) {
          return false;
        }
        if (
          keyword.trim() &&
          !`${d.id} ${d.assetName} ${d.clusterName} ${d.envIdentifier}`
            .toLowerCase()
            .includes(keyword.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [intentFilter, keyword, state.currentUser.activeRegionId, state.deliveries, typeFilter],
  );

  const activeDelivery = drawerDeliveryId
    ? state.deliveries.find((d) => d.id === drawerDeliveryId) ?? null
    : null;

  return (
    <PageContainer
      title="交付流水管理"
      subTitle="统一追踪版本发布、日常资源变更、安全卸载与漂移纠偏四类三段式跨境意图流水"
    >
      <div className="cndp-panel" style={{ padding: 16 }}>
        <div className="cndp-filter-bar" style={{ marginBottom: 16 }}>
          <Select
            value={typeFilter}
            onChange={(val) => setTypeFilter(val)}
            style={{ width: 140 }}
            options={[
              { value: 'all', label: '全部资产' },
              { value: 'app', label: '业务应用' },
              { value: 'component', label: '开源组件' },
            ]}
          />
          <Select
            value={intentFilter}
            onChange={(val) => setIntentFilter(val)}
            style={{ width: 150 }}
            options={[
              { value: 'all', label: '全部意图类型' },
              { value: 'release', label: '版本发布' },
              { value: 'routine_change', label: '日常变更' },
              { value: 'uninstall', label: '安全卸载' },
              { value: 'reconcile', label: '漂移纠偏' },
            ]}
          />
          <Input
            allowClear
            placeholder="搜索单号、应用/组件名、集群或 Namespace..."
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
          dataSource={filtered}
          onRow={(r) => ({ onClick: () => setDrawerDeliveryId(r.id), style: { cursor: 'pointer' } })}
          columns={[
            {
              title: '交付单号',
              dataIndex: 'id',
              render: (v: string) => <span className="cndp-mono">{v}</span>,
            },
            {
              title: '意图类型',
              dataIndex: 'intentKind',
              render: (k: DeliveryIntentKind) => (
                <Tag color={INTENT_LABELS[k].color}>{INTENT_LABELS[k].label}</Tag>
              ),
            },
            {
              title: '资产与版本',
              render: (_: unknown, r: DeliveryRecord) => (
                <Space size={6}>
                  <span className="cndp-mono">{r.assetName}</span>
                  <Tag>{r.assetType === 'app' ? '应用' : '组件'}</Tag>
                  <span className="cndp-mono">{r.version}</span>
                </Space>
              ),
            },
            {
              title: '区域执行面',
              render: (_: unknown, r: DeliveryRecord) => (
                <Space size={6}>
                  <span className="cndp-mono">{r.regionPlaneId}</span>
                  {r.isCrossBorder && <Tag color="geekblue">跨境</Tag>}
                </Space>
              ),
            },
            {
              title: '纳管集群 / Namespace',
              render: (_: unknown, r: DeliveryRecord) => (
                <span className="cndp-mono">
                  {r.clusterName} / {r.envIdentifier}
                </span>
              ),
            },
            {
              title: '三段式状态',
              dataIndex: 'overallStatus',
              render: (st: DeliveryRecord['overallStatus']) => {
                const meta = statusBadge(st);
                return <SemanticStatusPill tone={meta.tone} label={meta.label} compact />;
              },
            },
          ]}
        />
      </div>

      <Drawer
        title={activeDelivery ? `三段式交付追踪 · ${activeDelivery.id}` : '交付详情'}
        width={getDrawerWidth(920)}
        open={Boolean(activeDelivery)}
        onClose={() => setDrawerDeliveryId(null)}
        destroyOnClose
      >
        {activeDelivery && (
          <ThreeTierDeliveryTopology
            record={activeDelivery}
            canOperate={access.canMutateApp(activeDelivery.assetId)}
            canApprove={access.canApproveRequests}
            onAction={(id, action) => {
              runDeliveryAction(id, action);
              message.success(`交付单 ${id} 已执行 ${action}`);
            }}
          />
        )}
      </Drawer>
    </PageContainer>
  );
};

export default DeliveriesPage;
