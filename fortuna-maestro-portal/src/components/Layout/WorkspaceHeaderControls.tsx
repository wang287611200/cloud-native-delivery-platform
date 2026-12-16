import {
  BellOutlined,
  CheckCircleFilled,
  LoginOutlined,
  MoonOutlined,
  SearchOutlined,
  SunOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { history, useModel } from '@umijs/max';
import {
  Avatar,
  Badge,
  Button,
  Dropdown,
  Input,
  List,
  Modal,
  Popover,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import React, { useMemo, useState } from 'react';
import { SemanticStatusPill } from '@/components/Domain/SemanticStatusPill';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import { PERSONA_PRESETS } from '@/services/mockSeedData';
import type { PersonaId } from '@/types/domain';

const { Text } = Typography;

export const WorkspaceHeaderLeft: React.FC = () => {
  const { state, setActiveTeam, setActiveRegion } = useModel('portalModel');
  const { isMobile, isDesktop } = useResponsiveViewport();
  const isCompactHeader = !isDesktop;
  const [searchOpen, setSearchOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const access = computeAccess(state.currentUser);

  const searchResults = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const items: { title: string; subtitle: string; type: string; path: string }[] = [];

    state.applications.forEach((app) => {
      if (access.isExternalGuest && !state.currentUser.authorizedGuestAppIds.includes(app.id)) {
        return;
      }
      if (!q || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q)) {
        items.push({
          title: app.name,
          subtitle: `${app.latestVersion} · 负责人 ${app.ownerName}`,
          type: '应用交付',
          path: `/delivery/apps/${app.id}`,
        });
      }
    });

    if (!access.isExternalGuest) {
      state.components.forEach((comp) => {
        if (!q || comp.displayName.toLowerCase().includes(q) || comp.name.includes(q)) {
          items.push({
            title: comp.displayName,
            subtitle: `二次构建版 ${comp.internalVersion}`,
            type: '组件管理',
            path: `/build/components/${comp.id}`,
          });
        }
      });

      state.clusters.forEach((cls) => {
        if (!q || cls.name.toLowerCase().includes(q) || cls.regionPlaneId.includes(q)) {
          items.push({
            title: cls.name,
            subtitle: `${cls.regionPlaneId} · ${cls.k8sVersion}`,
            type: '纳管集群',
            path: `/infra/clusters/${cls.id}`,
          });
        }
      });

      state.environments.forEach((env) => {
        if (!q || env.identifier.toLowerCase().includes(q) || env.displayName.includes(q)) {
          items.push({
            title: `Namespace: ${env.identifier}`,
            subtitle: env.displayName,
            type: '环境映射',
            path: '/infra/environments',
          });
        }
      });
    }

    return items.slice(0, 8);
  }, [access.isExternalGuest, keyword, state]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: isCompactHeader ? 6 : 12, flex: 1 }}>
      {!isCompactHeader &&
        (!access.isExternalGuest ? (
          <>
            <Select
              size="middle"
              value={state.currentUser.activeTeamId}
              onChange={setActiveTeam}
              style={{ width: 176 }}
              options={state.teams.map((t) => ({
                value: t.id,
                label: `团队: ${t.name}`,
              }))}
            />
            <Select
              size="middle"
              value={state.currentUser.activeRegionId}
              onChange={setActiveRegion}
              style={{ width: 160 }}
              options={[
                { value: 'all', label: `区域: 全部区域 (${state.regionPlanes.length})` },
                ...state.regionPlanes.map((p) => ({
                  value: p.id,
                  label: p.isCrossBorder ? `${p.name} (跨境)` : `${p.name} (国内)`,
                })),
              ]}
            />
          </>
        ) : (
          <Tag color="gold">受邀游客 · order-service 只读</Tag>
        ))}

      {isCompactHeader ? (
        <div style={{ marginLeft: 'auto' }}>
          <Button
            type="text"
            icon={<SearchOutlined />}
            aria-label="全局快捷检索"
            onClick={() => setSearchOpen(true)}
          />
        </div>
      ) : (
        <div style={{ flex: 1, maxWidth: 320, marginLeft: 'auto', marginRight: 16 }}>
          <Button
            block
            icon={<SearchOutlined />}
            onClick={() => setSearchOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              color: 'var(--cndp-text-muted)',
              background: 'var(--cndp-bg-subtle)',
              borderColor: 'var(--cndp-border)',
            }}
          >
            <span>搜索应用、组件或集群...</span>
            <span className="cndp-mono" style={{ fontSize: 11 }}>
              ⌘K
            </span>
          </Button>
        </div>
      )}

      <Modal
        title="全局快捷检索（应用 / 开源组件 / 纳管集群 / Namespace）"
        open={searchOpen}
        onCancel={() => setSearchOpen(false)}
        footer={null}
        width={isMobile ? 'calc(100vw - 24px)' : 560}
      >
        <Input
          autoFocus
          allowClear
          prefix={<SearchOutlined />}
          placeholder="输入 order-service、grafana-lgtm、prod-sg、k8s-sg-prod-01..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <List
          size="small"
          bordered
          dataSource={searchResults}
          renderItem={(item) => (
            <List.Item
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setSearchOpen(false);
                history.push(item.path);
              }}
            >
              <List.Item.Meta
                title={
                  <Space size={8}>
                    <Tag>{item.type}</Tag>
                    <span className="cndp-mono">{item.title}</span>
                  </Space>
                }
                description={item.subtitle}
              />
            </List.Item>
          )}
        />
      </Modal>
    </div>
  );
};

export const WorkspaceHeaderRight: React.FC = () => {
  const { state, switchPersona, toggleThemeMode } = useModel('portalModel');
  const { setInitialState } = useModel('@@initialState');
  const { isMobile, isDesktop } = useResponsiveViewport();
  const isCompactHeader = !isDesktop;
  const access = computeAccess(state.currentUser);

  const onlinePlanes = state.regionPlanes.filter(
    (p) => p.status !== 'offline' && p.status !== 'pending_connect',
  ).length;
  const pendingApprovalCount = state.approvals.filter((a) => a.status === 'pending').length;

  const handleToggleTheme = () => {
    const nextMode = state.currentUser.themeMode === 'light' ? 'dark' : 'light';
    toggleThemeMode();
    setInitialState((prev) => ({
      ...prev,
      currentUser: {
        ...(prev?.currentUser ?? state.currentUser),
        themeMode: nextMode,
      },
    }));
  };

  const handlePersonaChange = (personaId: PersonaId) => {
    switchPersona(personaId);
    const nextUser = {
      ...PERSONA_PRESETS[personaId],
      themeMode: state.currentUser.themeMode,
    };
    setInitialState((prev) => ({ ...prev, currentUser: nextUser }));
    if (personaId === 'external_guest') {
      history.push('/delivery/apps');
    } else if (personaId === 'auditor') {
      history.push('/governance/audit');
    }
  };

  const planePopoverContent = (
    <div style={{ width: isMobile ? 'min(300px, calc(100vw - 32px))' : 320 }}>
      <Text strong style={{ display: 'block', marginBottom: 10 }}>
        区域执行面单向 Pull 心跳监控
      </Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {state.regionPlanes.map((plane) => (
          <div
            key={plane.id}
            style={{
              padding: '8px 10px',
              border: '1px solid var(--cndp-border)',
              borderRadius: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div className="cndp-mono" style={{ fontSize: 13, fontWeight: 600 }}>
                {plane.name}
              </div>
              <div style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                {plane.locationLabel} · 延迟 {plane.heartbeatLatencySec}s
              </div>
            </div>
            <SemanticStatusPill
              tone={
                plane.status === 'online'
                  ? 'success'
                  : plane.status === 'pending_connect'
                    ? 'neutral'
                    : 'warning'
              }
              label={
                plane.status === 'online'
                  ? '在线'
                  : plane.status === 'pending_connect'
                    ? '待接入'
                    : '轻微延迟'
              }
              compact
            />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Space size={isCompactHeader ? 4 : 12}>
      {!access.isExternalGuest && !isCompactHeader && (
        <Popover content={planePopoverContent} trigger="click" placement="bottomRight">
          <button
            type="button"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              lineHeight: '18px',
              height: 28,
              whiteSpace: 'nowrap',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 500,
              color: 'var(--cndp-success)',
              background: 'var(--cndp-success-bg)',
              border: '1px solid var(--cndp-success-border)',
            }}
          >
            <CheckCircleFilled />
            <span>
              执行面 {onlinePlanes}/{state.regionPlanes.length} 正常
            </span>
          </button>
        </Popover>
      )}

      {access.canViewApprovals && (
        <Badge count={pendingApprovalCount} size="small">
          <Button
            type="text"
            icon={<BellOutlined />}
            aria-label="审批中心"
            onClick={() => history.push('/governance/approvals')}
          />
        </Badge>
      )}

      <Button
        type="text"
        aria-label="切换浅色与暗色主题"
        icon={state.currentUser.themeMode === 'light' ? <MoonOutlined /> : <SunOutlined />}
        onClick={handleToggleTheme}
      />

      <Dropdown
        menu={{
          selectedKeys: [state.currentUser.personaId],
          onClick: ({ key }) => {
            if (key === '__open_login__') {
              history.push('/login');
              return;
            }
            handlePersonaChange(key as PersonaId);
          },
          items: [
            {
              type: 'group',
              label: '切换角色视角（多角色演示）',
              children: (Object.keys(PERSONA_PRESETS) as PersonaId[]).map((pid) => ({
                key: pid,
                icon: <SwapOutlined />,
                label: `${PERSONA_PRESETS[pid].name} · ${PERSONA_PRESETS[pid].title}`,
              })),
            },
            {
              type: 'divider',
            },
            {
              key: '__open_login__',
              icon: <LoginOutlined />,
              label: '进入双主题登录页',
            },
          ],
        }}
        trigger={['click']}
      >
        <Space style={{ cursor: 'pointer', padding: '0 4px' }}>
          <Avatar size={28} style={{ backgroundColor: 'var(--cndp-primary)', fontSize: 12 }}>
            {state.currentUser.avatarText}
          </Avatar>
          {!isCompactHeader && (
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--cndp-text-primary)' }}>
              {state.currentUser.name}
            </span>
          )}
        </Space>
      </Dropdown>
    </Space>
  );
};

export const MobileContextStrip: React.FC = () => {
  const { state, setActiveTeam, setActiveRegion } = useModel('portalModel');
  const { isDesktop } = useResponsiveViewport();
  const access = computeAccess(state.currentUser);

  if (isDesktop) return null;

  if (access.isExternalGuest) {
    return (
      <div className="cndp-mobile-context-bar">
        <Tag color="gold" style={{ marginInlineEnd: 0 }}>
          受邀游客 · order-service 只读视角
        </Tag>
      </div>
    );
  }

  const onlinePlanes = state.regionPlanes.filter(
    (p) => p.status !== 'offline' && p.status !== 'pending_connect',
  ).length;

  const planePopoverContent = (
    <div style={{ width: 'min(300px, calc(100vw - 32px))' }}>
      <Text strong style={{ display: 'block', marginBottom: 10 }}>
        区域执行面单向 Pull 心跳监控
      </Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {state.regionPlanes.map((plane) => (
          <div
            key={plane.id}
            style={{
              padding: '8px 10px',
              border: '1px solid var(--cndp-border)',
              borderRadius: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div className="cndp-mono" style={{ fontSize: 12, fontWeight: 600 }}>
                {plane.name}
              </div>
              <div style={{ fontSize: 11, color: 'var(--cndp-text-secondary)' }}>
                {plane.locationLabel} · 延迟 {plane.heartbeatLatencySec}s
              </div>
            </div>
            <SemanticStatusPill
              tone={
                plane.status === 'online'
                  ? 'success'
                  : plane.status === 'pending_connect'
                    ? 'neutral'
                    : 'warning'
              }
              label={
                plane.status === 'online'
                  ? '在线'
                  : plane.status === 'pending_connect'
                    ? '待接入'
                    : '轻微延迟'
              }
              compact
            />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="cndp-mobile-context-bar" data-testid="mobile-context-strip">
      <Select
        size="small"
        value={state.currentUser.activeTeamId}
        onChange={setActiveTeam}
        style={{ flex: 1, minWidth: 118 }}
        options={state.teams.map((t) => ({
          value: t.id,
          label: t.name,
        }))}
      />
      <Select
        size="small"
        value={state.currentUser.activeRegionId}
        onChange={setActiveRegion}
        style={{ flex: 1, minWidth: 114 }}
        options={[
          { value: 'all', label: `全部区域 (${state.regionPlanes.length})` },
          ...state.regionPlanes.map((p) => ({
            value: p.id,
            label: p.isCrossBorder ? `${p.name} (跨境)` : `${p.name} (国内)`,
          })),
        ]}
      />
      <Popover content={planePopoverContent} trigger="click" placement="bottomRight">
        <button
          type="button"
          style={{
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 8px',
            height: 24,
            flexShrink: 0,
            whiteSpace: 'nowrap',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 500,
            color: 'var(--cndp-success)',
            background: 'var(--cndp-success-bg)',
            border: '1px solid var(--cndp-success-border)',
          }}
        >
          <CheckCircleFilled />
          <span>
            {onlinePlanes}/{state.regionPlanes.length}
          </span>
        </button>
      </Popover>
    </div>
  );
};
