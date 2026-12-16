import {
  DeploymentUnitOutlined,
  LockOutlined,
  MoonOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SunOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Checkbox, Input, message, Select, Space, Tooltip, Typography } from 'antd';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StarRingChronometer,
  type StarRingPhase,
} from '@/components/Login/StarRingChronometer';
import { PERSONA_PRESETS } from '@/services/mockSeedData';
import type { ThemeMode } from '@/services/themeConfig';
import type { PersonaId } from '@/types/domain';

const { Title, Text } = Typography;

const PERSONA_EMAILS: Record<PersonaId, string> = {
  team_admin: 'wang.cheng@fortuna.io',
  platform_admin: 'lin.architect@fortuna.io',
  auditor: 'zhou.audit@fortuna.io',
  team_member: 'zhao.dev@fortuna.io',
  external_guest: 'guest.partner@external.io',
};

const PHASE_COPY: Record<StarRingPhase, { pill: string; status: string }> = {
  standby: {
    pill: '点击星盘 · 启动「拉取意图 ⇄ 上报状态」双向闭环',
    status: '控制面待机 · 1Hz 实时授时中',
  },
  igniting: {
    pill: '① 中心晶核点火蓄势 · 准备签发交付意图…',
    status: '控制面晶核点火 · 签发交付意图…',
  },
  outbound: {
    pill: '② 第一段 · 区域中枢拉取意图 → 6 颗集群落地…',
    status: '第一段 · 区域执行面拉取并落地交付意图…',
  },
  inbound: {
    pill: '③ 第二段 · 纳管集群状态回传 → 汇聚中心晶核…',
    status: '第二段 · 集群状态经区域中枢上报控制面…',
  },
  closed: {
    pill: '拉取意图 ⇄ 上报状态闭环就绪（再次点击熄灯）',
    status: '双向闭环已就绪 · 实时拉取与状态上报中',
  },
};

export interface LoginPageViewProps {
  themeMode: ThemeMode;
  initialPersonaId?: PersonaId;
  onToggleTheme: () => void;
  onSignIn: (personaId: PersonaId) => void;
}

export const LoginPageView: React.FC<LoginPageViewProps> = ({
  themeMode,
  initialPersonaId = 'team_admin',
  onToggleTheme,
  onSignIn,
}) => {
  const [personaId, setPersonaId] = useState<PersonaId>(initialPersonaId);
  const [account, setAccount] = useState<string>(PERSONA_EMAILS[initialPersonaId]);
  const [secret, setSecret] = useState<string>('fortuna-sso-token');
  const [rememberSession, setRememberSession] = useState<boolean>(true);
  const [isLit, setIsLit] = useState<boolean>(false);
  const [phase, setPhase] = useState<StarRingPhase>('standby');
  const [runKey, setRunKey] = useState<number>(1);
  const [clockLabel, setClockLabel] = useState<string>('--:--:--');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startClosedLoop = useCallback(
    (forceRestart = false) => {
      clearTimers();
      if (forceRestart) {
        setRunKey((k) => k + 1);
      }
      setIsLit(true);
      setPhase('igniting');

      timersRef.current.push(
        setTimeout(() => setPhase('outbound'), 260),
        setTimeout(() => setPhase('inbound'), 1160),
        setTimeout(() => setPhase('closed'), 1940),
      );
    },
    [clearTimers],
  );

  const stopClosedLoop = useCallback(() => {
    clearTimers();
    setIsLit(false);
    setPhase('standby');
  }, [clearTimers]);

  const handleToggleStarRing = useCallback(() => {
    if (isLit) {
      stopClosedLoop();
    } else {
      startClosedLoop(true);
    }
  }, [isLit, startClosedLoop, stopClosedLoop]);

  const handleReplay = useCallback(() => {
    startClosedLoop(true);
  }, [startClosedLoop]);

  const handlePersonaChange = useCallback((nextPersona: PersonaId) => {
    setPersonaId(nextPersona);
    setAccount(PERSONA_EMAILS[nextPersona]);
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!account.trim()) {
        message.warning('请输入企业账号或邮箱');
        return;
      }
      if (!secret.trim()) {
        message.warning('请输入密码或 SSO 凭据');
        return;
      }

      setSubmitting(true);
      if (phase !== 'closed') {
        startClosedLoop(true);
      }
      const enterDelay = phase === 'closed' ? 240 : 650;
      timersRef.current.push(
        setTimeout(() => {
          setSubmitting(false);
          onSignIn(personaId);
        }, enterDelay),
      );
    },
    [account, onSignIn, personaId, phase, secret, startClosedLoop],
  );

  const isClosedLoop = phase === 'closed';
  const copy = PHASE_COPY[phase];

  return (
    <div
      className={`cndp-login-shell${isClosedLoop ? ' is-closed-loop' : ''}`}
      data-testid="login-shell"
      data-login-theme={themeMode}
    >
      {/* Top-Right Floating Theme & Clock Control Pill */}
      <div className="cndp-login-floating-bar">
        <span
          className="cndp-mono"
          style={{
            fontSize: 12,
            color: 'var(--cndp-text-secondary)',
            padding: '0 6px',
          }}
          data-testid="login-clock-readout"
        >
          {clockLabel}
        </span>
        <Tooltip title="重播双向闭环动效">
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined />}
            aria-label="重播双向闭环动效"
            onClick={handleReplay}
          />
        </Tooltip>
        <Button
          type="text"
          size="small"
          icon={themeMode === 'light' ? <MoonOutlined /> : <SunOutlined />}
          onClick={onToggleTheme}
          aria-label={themeMode === 'light' ? '切换为暗色模式登录页' : '切换为浅色模式登录页'}
          data-testid="login-theme-toggle"
        >
          {themeMode === 'light' ? '暗色模式' : '浅色模式'}
        </Button>
      </div>

      <main className="cndp-login-grid">
        {/* Left Stage: Locked-in Option D Bidirectional Horology Star-Ring */}
        <section className="cndp-login-hero-stage" aria-label="星环交付拓扑动态展示">
          <div className="cndp-login-hero-mask">
            <StarRingChronometer
              themeMode={themeMode}
              isLit={isLit}
              runKey={runKey}
              onToggle={handleToggleStarRing}
              onClockTick={setClockLabel}
            />
          </div>
          <div className="cndp-login-hint-pill" data-testid="login-phase-pill">
            {copy.pill}
          </div>
        </section>

        {/* Right Stage: Mode 2 Frosted Glass Login Sanctuary (1px Left-Bevel Catch-Light) */}
        <section className="cndp-login-card-col" aria-label="安全登录表单">
          <div className="cndp-login-card" data-testid="login-glass-card">
            <div style={{ marginBottom: 22 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <Space size={10}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      background: 'var(--cndp-primary)',
                      color: '#F8FAFC',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 12px rgba(29, 78, 216, 0.25)',
                    }}
                  >
                    <DeploymentUnitOutlined style={{ fontSize: 18 }} />
                  </div>
                  <div>
                    <div
                      className="cndp-mono"
                      style={{
                        fontSize: 11,
                        letterSpacing: '0.06em',
                        color: 'var(--cndp-text-muted)',
                      }}
                    >
                      FORTUNA MAESTRO
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: 'var(--cndp-text-secondary)',
                      }}
                    >
                      {themeMode === 'light' ? '浅色冷雾毛玻璃' : '暗夜深空毛玻璃'}
                    </div>
                  </div>
                </Space>

                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '3px 10px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 500,
                    background: isClosedLoop
                      ? 'var(--cndp-success-bg)'
                      : 'var(--cndp-warning-bg)',
                    border: `1px solid ${
                      isClosedLoop ? 'var(--cndp-success-border)' : 'var(--cndp-warning-border)'
                    }`,
                    color: isClosedLoop ? 'var(--cndp-success)' : 'var(--cndp-warning)',
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: isClosedLoop ? 'var(--cndp-success)' : 'var(--cndp-warning)',
                    }}
                  />
                  <span>{isClosedLoop ? '双向闭环' : '待机走时'}</span>
                </span>
              </div>

              <Title
                level={3}
                style={{
                  margin: '0 0 6px',
                  fontSize: 22,
                  fontWeight: 600,
                  color: 'var(--cndp-text-primary)',
                }}
              >
                云原生统一交付平台
              </Title>
              <Text style={{ fontSize: 12, color: 'var(--cndp-text-secondary)', lineHeight: 1.6 }}>
                全局控制面签名下发 · 区域执行面单向 Pull · 纳管集群一致落地
              </Text>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <div>
                <label
                  htmlFor="cndp-login-persona"
                  style={{
                    display: 'block',
                    marginBottom: 6,
                    fontSize: 12,
                    fontWeight: 500,
                    color: 'var(--cndp-text-secondary)',
                  }}
                >
                  身份视角（多角色演示）
                </label>
                <Select
                  id="cndp-login-persona"
                  value={personaId}
                  onChange={handlePersonaChange}
                  style={{ width: '100%' }}
                  size="large"
                  options={(Object.keys(PERSONA_PRESETS) as PersonaId[]).map((pid) => ({
                    value: pid,
                    label: `${PERSONA_PRESETS[pid].name} · ${PERSONA_PRESETS[pid].title}`,
                  }))}
                />
              </div>

              <div>
                <label
                  htmlFor="cndp-login-account"
                  style={{
                    display: 'block',
                    marginBottom: 6,
                    fontSize: 12,
                    fontWeight: 500,
                    color: 'var(--cndp-text-secondary)',
                  }}
                >
                  企业账号 / 邮箱
                </label>
                <Input
                  id="cndp-login-account"
                  size="large"
                  prefix={<UserOutlined style={{ color: 'var(--cndp-text-muted)' }} />}
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder="请输入企业邮箱或工号"
                  autoComplete="username"
                />
              </div>

              <div>
                <label
                  htmlFor="cndp-login-secret"
                  style={{
                    display: 'block',
                    marginBottom: 6,
                    fontSize: 12,
                    fontWeight: 500,
                    color: 'var(--cndp-text-secondary)',
                  }}
                >
                  密码 / SSO 凭据
                </label>
                <Input.Password
                  id="cndp-login-secret"
                  size="large"
                  prefix={<LockOutlined style={{ color: 'var(--cndp-text-muted)' }} />}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="请输入密码或企业 SSO Token"
                  autoComplete="current-password"
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 2,
                }}
              >
                <Checkbox
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                >
                  <span style={{ fontSize: 12, color: 'var(--cndp-text-secondary)' }}>
                    保持安全会话 7 天
                  </span>
                </Checkbox>
                <span style={{ fontSize: 12, color: 'var(--cndp-text-muted)' }}>
                  支持企业 OIDC / 飞书 SSO
                </span>
              </div>

              <Button
                type="primary"
                htmlType="submit"
                block
                loading={submitting}
                className="cndp-login-cta"
                style={{ marginTop: 4 }}
              >
                安全接入控制面
              </Button>
            </form>

            <div
              style={{
                marginTop: 20,
                paddingTop: 14,
                borderTop: '1px solid var(--cndp-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: 11,
                color: 'var(--cndp-text-muted)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <SafetyCertificateOutlined style={{ color: 'var(--cndp-cross-border)' }} />
                <span>{copy.status}</span>
              </span>
              <span className="cndp-mono">mTLS · Pull-Only</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
