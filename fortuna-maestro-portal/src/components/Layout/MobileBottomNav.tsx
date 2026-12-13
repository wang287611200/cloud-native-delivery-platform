import {
  AuditOutlined,
  DashboardOutlined,
  FileSearchOutlined,
  RadarChartOutlined,
  RocketOutlined,
} from '@ant-design/icons';
import { history, useLocation, useModel } from '@umijs/max';
import { Badge } from 'antd';
import React from 'react';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';

interface MobileNavItem {
  key: string;
  label: string;
  path: string;
  matchPrefix: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

export const MobileBottomNav: React.FC = () => {
  const { state } = useModel('portalModel');
  const { isMobile } = useResponsiveViewport();
  const location = useLocation();
  const access = computeAccess(state.currentUser);

  if (!isMobile || access.isExternalGuest) {
    return null;
  }

  const pendingApprovals = state.approvals.filter((a) => a.status === 'pending').length;
  const openDrifts = state.drifts.filter((d) => d.status === 'drifted').length;

  const items: MobileNavItem[] = [
    {
      key: 'overview',
      label: '态势总览',
      path: '/workspace/overview',
      matchPrefix: '/workspace/overview',
      icon: <DashboardOutlined style={{ fontSize: 18 }} />,
    },
    access.canViewApprovals
      ? {
          key: 'approvals',
          label: '审批中心',
          path: '/governance/approvals',
          matchPrefix: '/governance/approvals',
          icon: <AuditOutlined style={{ fontSize: 18 }} />,
          badgeCount: pendingApprovals,
        }
      : {
          key: 'audit',
          label: '合规审计',
          path: '/governance/audit',
          matchPrefix: '/governance/audit',
          icon: <FileSearchOutlined style={{ fontSize: 18 }} />,
        },
    {
      key: 'app-delivery',
      label: '应用交付',
      path: '/delivery/apps',
      matchPrefix: '/delivery/apps',
      icon: <RocketOutlined style={{ fontSize: 18 }} />,
    },
    {
      key: 'drift',
      label: '漂移巡检',
      path: '/delivery/drift',
      matchPrefix: '/delivery/drift',
      icon: <RadarChartOutlined style={{ fontSize: 18 }} />,
      badgeCount: openDrifts,
    },
  ];

  return (
    <nav className="cndp-mobile-bottom-nav" aria-label="移动端快捷导航" data-testid="mobile-bottom-nav">
      {items.map((item) => {
        const isActive = location.pathname.startsWith(item.matchPrefix);
        return (
          <button
            key={item.key}
            type="button"
            className={`cndp-mobile-bottom-nav-item ${isActive ? 'cndp-mobile-bottom-nav-item-active' : ''}`}
            onClick={() => history.push(item.path)}
          >
            <Badge count={item.badgeCount} size="small" offset={[6, -2]}>
              <span style={{ color: 'inherit', display: 'inline-flex' }}>{item.icon}</span>
            </Badge>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
