import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ThreeTierDeliveryTopology } from '@/components/Domain/ThreeTierDeliveryTopology';
import { INITIAL_DELIVERIES } from '@/services/mockSeedData';

describe('ThreeTierDeliveryTopology', () => {
  it('renders all 3 unified stage cards and cross-border compliance boundary', () => {
    const record = INITIAL_DELIVERIES[0];
    render(
      <ThreeTierDeliveryTopology
        record={record}
        canOperate
        canApprove
      />,
    );

    const c1 = screen.getByTestId('tier-card-control-plane');
    const c2 = screen.getByTestId('tier-card-execution-plane');
    const c3 = screen.getByTestId('tier-card-managed-cluster');

    expect(c1).toHaveClass('cndp-tier-card');
    expect(c2).toHaveClass('cndp-tier-card');
    expect(c3).toHaveClass('cndp-tier-card');
    expect(screen.getByText('1. 全局控制面')).toBeInTheDocument();
    expect(screen.getByText('2. 区域执行面')).toBeInTheDocument();
    expect(screen.getByText('3. 纳管集群')).toBeInTheDocument();
    expect(screen.getByText('跨境合规边界 · 单向 Pull')).toBeInTheDocument();
  });

  it('hides write controls in read-only auditor/guest mode and invokes approve when permitted', () => {
    const pendingRecord = INITIAL_DELIVERIES.find((d) => d.overallStatus === 'pending_approval');
    expect(pendingRecord).toBeDefined();
    if (!pendingRecord) return;

    const { rerender } = render(
      <ThreeTierDeliveryTopology
        record={pendingRecord}
        canOperate={false}
        canApprove={false}
      />,
    );

    expect(screen.queryByText('审批并签发意图')).not.toBeInTheDocument();
    expect(screen.queryByText('版本回滚')).not.toBeInTheDocument();

    const onAction = vi.fn();
    rerender(
      <ThreeTierDeliveryTopology
        record={pendingRecord}
        canOperate
        canApprove
        onAction={onAction}
      />,
    );

    fireEvent.click(screen.getByText('审批并签发意图'));
    expect(onAction).toHaveBeenCalledWith(pendingRecord.id, 'approve');
  });
});
