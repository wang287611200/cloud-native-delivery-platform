import { useCallback, useState } from 'react';
import {
  checkDeliveryComplianceBlock,
  evaluateAppDecommissionPreflight,
  evaluateClusterOffboardPreflight,
  transitionDeliveryRecord,
  validateEnvClusterBinding,
  validateRegionalSecretReference,
  type DeliveryAction,
} from '@/services/domainRules';
import {
  createBlankOnboardingState,
  createInitialPortalState,
  PERSONA_PRESETS,
} from '@/services/mockSeedData';
import type {
  ApplicationLifecycleStatus,
  AppMemberRole,
  ComponentCatalogLifecycleStatus,
  DeliveryIntentKind,
  DeliveryRecord,
  EnvironmentTier,
  NamespaceQuotaSpec,
  NotificationSubscription,
  OpenSourceComponentRecord,
  PersonaId,
  PlatformRole,
  PortalStateSnapshot,
  RolloutBatchPlan,
  TeamMemberRole,
} from '@/types/domain';

function nowTimeLabel(): string {
  return new Date().toTimeString().slice(0, 8);
}

export default function usePortalModel() {
  const [state, setState] = useState<PortalStateSnapshot>(() => createInitialPortalState());

  const switchPersona = useCallback((personaId: PersonaId) => {
    const preset = PERSONA_PRESETS[personaId];
    setState((prev) => ({
      ...prev,
      currentUser: {
        ...preset,
        themeMode: prev.currentUser.themeMode,
        activeTeamId:
          personaId === 'external_guest' ? 'team-trade' : prev.currentUser.activeTeamId,
      },
    }));
  }, []);

  const setActiveTeam = useCallback((teamId: string) => {
    setState((prev) => ({
      ...prev,
      currentUser: { ...prev.currentUser, activeTeamId: teamId },
    }));
  }, []);

  const setActiveRegion = useCallback((regionId: string) => {
    setState((prev) => ({
      ...prev,
      currentUser: { ...prev.currentUser, activeRegionId: regionId },
    }));
  }, []);

  const toggleThemeMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentUser: {
        ...prev.currentUser,
        themeMode: prev.currentUser.themeMode === 'light' ? 'dark' : 'light',
      },
    }));
  }, []);

  const runDeliveryAction = useCallback((deliveryId: string, action: DeliveryAction) => {
    setState((prev) => {
      const actor = prev.currentUser.name;
      const ts = nowTimeLabel();
      const updatedDeliveries = prev.deliveries.map((item) =>
        item.id === deliveryId ? transitionDeliveryRecord(item, action, actor, ts) : item,
      );
      const target = updatedDeliveries.find((d) => d.id === deliveryId);
      const updatedApprovals =
        action === 'approve'
          ? prev.approvals.map((apr) =>
              apr.relatedId === deliveryId ? { ...apr, status: 'approved' as const } : apr,
            )
          : prev.approvals;

      const updatedApps =
        target &&
        target.assetType === 'app' &&
        target.overallStatus === 'synced' &&
        target.envIdentifier.startsWith('prod') &&
        target.intentKind === 'release'
          ? prev.applications.map((app) =>
              app.id === target.assetId && app.lifecycleStatus === 'developing'
                ? { ...app, lifecycleStatus: 'active' as const }
                : app,
            )
          : prev.applications;

      const auditEntry = target
        ? [
            {
              id: `AUD-${Date.now().toString().slice(-4)}`,
              timestamp: `2026-12-13 ${ts}`,
              regionBoundary: target.isCrossBorder
                ? (`跨境 · 国内 -> ${target.regionPlaneId}` as
                    | '跨境 · 国内 -> ap-sg-plane'
                    | '跨境 · 国内 -> eu-fra-plane')
                : ('国内控制面' as const),
              isCrossBorder: target.isCrossBorder,
              teamId: target.teamId,
              actorName: actor,
              actorRoleLabel: prev.currentUser.title,
              eventType:
                target.intentKind === 'routine_change'
                  ? ('日常变更' as const)
                  : target.intentKind === 'reconcile'
                    ? ('漂移纠偏' as const)
                    : target.assetType === 'app'
                      ? ('应用交付' as const)
                      : ('组件交付' as const),
              assetSummary: `${target.assetName} ${target.version} -> ${target.clusterName} (NS: ${target.envIdentifier}) [${action}]`,
              evidenceStatus: 'verified' as const,
              evidenceChain: {
                approvalRecord: `${actor} 于 ${ts} 执行交付动作 ${action}`,
                intentHash: `ed25519:${target.controlPlane.digest.replace('sha256:', '')}`,
                pullReceipt: `${target.regionPlaneId} 状态: ${target.executionPlane.status}`,
                clusterDiffSummary: `${target.managedCluster.clusterName}/${target.managedCluster.namespace} (${target.managedCluster.readyPods}/${target.managedCluster.desiredPods} Ready)`,
              },
            },
          ]
        : [];

      return {
        ...prev,
        applications: updatedApps,
        deliveries: updatedDeliveries,
        approvals: updatedApprovals,
        auditLogs: [...auditEntry, ...prev.auditLogs],
      };
    });
  }, []);

  const createCrossBorderDelivery = useCallback(
    (payload: {
      intentKind?: DeliveryIntentKind;
      assetType: 'app' | 'component';
      assetId: string;
      assetName: string;
      version: string;
      envIdentifier: string;
      clusterId: string;
      hasEmergencyExemption?: boolean;
      emergencyExemptionReason?: string;
      rolloutBatches?: RolloutBatchPlan[];
      routineSummary?: string;
    }): { ok: boolean; error?: string } => {
      let result: { ok: boolean; error?: string } = { ok: true };
      setState((prev) => {
        const cluster = prev.clusters.find((c) => c.id === payload.clusterId);
        const plane = prev.regionPlanes.find((p) => p.id === cluster?.regionPlaneId);
        if (!cluster || !plane) {
          result = { ok: false, error: '目标集群或区域执行面不存在' };
          return prev;
        }

        const intentKind: DeliveryIntentKind = payload.intentKind ?? 'release';
        if (intentKind === 'release') {
          const app = prev.applications.find((a) => a.id === payload.assetId);
          const artifact = prev.artifacts.find(
            (art) => art.assetId === payload.assetId && art.version === payload.version,
          );
          const check = checkDeliveryComplianceBlock({
            app,
            artifactStatus: artifact?.lifecycleStatus,
            envIdentifier: payload.envIdentifier,
            regionPlaneId: plane.id,
            freezeWindows: prev.freezeWindows,
            hasEmergencyExemption: payload.hasEmergencyExemption,
          });
          if (check.blocked) {
            result = { ok: false, error: check.reason };
            return prev;
          }
        }

        const ts = nowTimeLabel();
        const isCrossBorder = plane.isCrossBorder;
        const newId = `DEL-${9046 + prev.deliveries.length}`;
        const existingForEnv = prev.deliveries.find(
          (d) => d.assetId === payload.assetId && d.envIdentifier === payload.envIdentifier,
        );
        const needsApproval =
          isCrossBorder && (intentKind === 'release' || Boolean(payload.hasEmergencyExemption));

        const newRecord: DeliveryRecord = {
          id: newId,
          intentKind,
          assetType: payload.assetType,
          assetId: payload.assetId,
          assetName: payload.assetName,
          teamId: prev.currentUser.activeTeamId,
          version: payload.version,
          previousVersion: existingForEnv?.version ?? 'v1.0.0',
          envIdentifier: payload.envIdentifier,
          clusterId: cluster.id,
          clusterName: cluster.name,
          regionPlaneId: plane.id,
          isCrossBorder,
          overallStatus: needsApproval ? 'pending_approval' : 'rolling_out',
          emergencyExemptionReason: payload.emergencyExemptionReason,
          rolloutBatches: payload.rolloutBatches,
          controlPlane: {
            version: payload.version,
            digest: 'sha256:b41d0f92a31c',
            approver: needsApproval ? '待合规审批' : `${prev.currentUser.name} · 自动放行`,
            approvalStatus: needsApproval ? 'pending' : 'approved',
            signature: needsApproval ? '待签发' : 'Ed25519 已签',
            issuedAt: ts,
          },
          complianceGate: {
            passed: true,
            sbomStatus: 'SBOM 完整通过',
            highCveCount: 0,
            policyDecision: needsApproval ? 'pending' : 'allow',
            checkedAt: ts,
          },
          executionPlane: {
            planeId: plane.id,
            pullLatencySec: plane.heartbeatLatencySec,
            progressPct: needsApproval ? 0 : 75,
            status: needsApproval ? 'waiting' : 'applying',
            pulledAt: needsApproval ? '等待意图签发' : ts,
          },
          managedCluster: {
            clusterName: cluster.name,
            namespace: payload.envIdentifier,
            readyPods: intentKind === 'uninstall' ? 0 : isCrossBorder ? 4 : 3,
            desiredPods: intentKind === 'uninstall' ? 0 : 4,
            driftStatus: 'none',
            reportedAt: '刚刚',
          },
          auditTimeline: [
            {
              id: `tl-${Date.now()}`,
              time: ts,
              stage: needsApproval ? 'compliance_gate' : 'execution_plane',
              summary:
                payload.routineSummary ??
                (needsApproval
                  ? `${prev.currentUser.name} 发起跨境交付，SBOM 通过，等待合规门禁审批`
                  : `${plane.id} 已完成单向拉取并执行 ${intentKind} 意图`),
              actor: prev.currentUser.name,
              status: needsApproval ? 'warning' : 'active',
            },
          ],
          resources: [
            {
              id: `res-${Date.now()}`,
              kind: 'Deployment',
              name: `${payload.assetName}-workload`,
              namespace: payload.envIdentifier,
              replicas: intentKind === 'uninstall' ? '0/0 卸载中' : '3/4 Ready',
              desiredReplicasCount: intentKind === 'uninstall' ? 0 : 4,
              version: payload.version,
              status: needsApproval ? 'healthy' : 'updating',
              statusLabel:
                intentKind === 'uninstall'
                  ? '安全卸载中'
                  : needsApproval
                    ? '等待变更'
                    : '滚动更新中',
              events: [`Intent ${newId} (${intentKind}) initialized at ${ts}`],
            },
          ],
        };

        const newApproval = needsApproval
          ? [
              {
                id: `APR-${204 + prev.approvals.length}`,
                type: payload.hasEmergencyExemption
                  ? ('emergency_hotfix' as const)
                  : ('cross_border_delivery' as const),
                title: `${payload.assetName} ${payload.version} -> ${payload.envIdentifier} ${payload.hasEmergencyExemption ? '紧急热修豁免审批' : '跨境发布审批'}`,
                teamId: prev.currentUser.activeTeamId,
                applicant: prev.currentUser.name,
                submittedAt: ts,
                targetSummary: `${plane.id} / ${cluster.name} (NS: ${payload.envIdentifier})`,
                complianceSummary: payload.hasEmergencyExemption
                  ? `豁免原因：${payload.emergencyExemptionReason ?? '紧急生产热修'}`
                  : 'SBOM 完整通过 · 0 高危 CVE · 等待签发',
                relatedId: newId,
                status: 'pending' as const,
              },
            ]
          : [];

        const nextComponents =
          payload.assetType === 'component'
            ? prev.components.map((comp) => {
                if (comp.id !== payload.assetId) return comp;
                if (intentKind === 'uninstall') {
                  return {
                    ...comp,
                    deployments: comp.deployments.filter((d) => d.clusterId !== cluster.id),
                  };
                }
                const exists = comp.deployments.some((d) => d.clusterId === cluster.id);
                const updatedDep = {
                  clusterId: cluster.id,
                  clusterName: cluster.name,
                  regionPlaneId: plane.id,
                  namespace: payload.envIdentifier,
                  version: payload.version,
                  status: needsApproval ? ('pending_approval' as const) : ('rolling_out' as const),
                  updatedAt: ts,
                };
                return {
                  ...comp,
                  deployments: exists
                    ? comp.deployments.map((d) => (d.clusterId === cluster.id ? updatedDep : d))
                    : [...comp.deployments, updatedDep],
                };
              })
            : prev.components;

        return {
          ...prev,
          components: nextComponents,
          deliveries: [newRecord, ...prev.deliveries],
          approvals: [...newApproval, ...prev.approvals],
        };
      });
      return result;
    },
    [],
  );

  const triggerBuild = useCallback(
    (assetType: 'app' | 'component', assetId: string, newVersion: string) => {
      setState((prev) => {
        const ts = nowTimeLabel();
        const appName = prev.applications.find((a) => a.id === assetId)?.name;
        const compName = prev.components.find((c) => c.id === assetId)?.name;
        const assetName = appName ?? compName ?? assetId;
        const sha = Math.random().toString(16).slice(2, 9);
        const digest = `sha256:${sha}88e21a`;

        const newBuild = {
          id: `${assetType === 'app' ? 'BLD' : 'CBLD'}-${Date.now().toString().slice(-4)}`,
          assetType,
          assetId,
          assetName,
          version: newVersion,
          commitSha: sha,
          branch: assetType === 'app' ? 'main' : 'cn-compliance/latest',
          triggeredBy: prev.currentUser.name,
          startedAt: ts,
          durationSec: 95,
          status: 'success' as const,
          sbomPassed: true,
          highCveCount: 0,
          stages: [
            { name: '拉取源码', status: 'finish' as const, duration: '9s' },
            {
              name: assetType === 'app' ? '测试与构建' : '注入国内合规补丁',
              status: 'finish' as const,
              duration: '42s',
            },
            { name: 'SBOM & CVE 扫描', status: 'finish' as const, duration: '31s' },
            { name: '控制面制品签名', status: 'finish' as const, duration: '13s' },
          ],
          logs: [
            `[${ts}] INFO  Triggered by ${prev.currentUser.name}`,
            `[${ts}] INFO  SBOM & CVE compliance scan passed (0 CRITICAL, 0 HIGH)`,
            `[${ts}] INFO  Signed version ${newVersion} (${digest}) into global artifact registry`,
          ],
        };

        const newArtifact = {
          id: `ART-${106 + prev.artifacts.length}`,
          assetType,
          assetId,
          assetName,
          version: newVersion,
          upstreamBaseline:
            assetType === 'component'
              ? prev.components.find((c) => c.id === assetId)?.upstreamVersion
              : undefined,
          digest,
          signature: 'Ed25519 已签',
          sbomPassed: true,
          highCveCount: 0,
          lifecycleStatus: 'certified' as const,
          signedAt: `2026-12-13 ${ts}`,
          signedBy: '控制面签名服务',
        };

        if (assetType === 'app') {
          return {
            ...prev,
            artifacts: [newArtifact, ...prev.artifacts],
            applications: prev.applications.map((app) =>
              app.id === assetId
                ? {
                    ...app,
                    latestVersion: newVersion,
                    lifecycleStatus:
                      app.lifecycleStatus === 'draft' ? 'developing' : app.lifecycleStatus,
                    builds: [newBuild, ...app.builds],
                  }
                : app,
            ),
          };
        }

        return {
          ...prev,
          artifacts: [newArtifact, ...prev.artifacts],
          components: prev.components.map((comp) =>
            comp.id === assetId
              ? {
                  ...comp,
                  internalVersion: newVersion,
                  builds: [newBuild, ...comp.builds],
                  versions: [
                    {
                      version: newVersion,
                      upstreamBaseline: comp.upstreamVersion,
                      digest,
                      signedAt: `2026-12-13 ${ts}`,
                      cveSummary: '0 高危 · SBOM 已签',
                      status: 'certified' as const,
                    },
                    ...comp.versions,
                  ],
                }
              : comp,
          ),
        };
      });
    },
    [],
  );

  const updateAppLifecycle = useCallback(
    (
      appId: string,
      nextStatus: ApplicationLifecycleStatus,
      reason?: string,
    ): { ok: boolean; error?: string } => {
      let result: { ok: boolean; error?: string } = { ok: true };
      setState((prev) => {
        const app = prev.applications.find((a) => a.id === appId);
        if (!app) {
          result = { ok: false, error: '应用不存在' };
          return prev;
        }
        if (nextStatus === 'decommissioned') {
          const preflight = evaluateAppDecommissionPreflight(app, prev.deliveries);
          if (!preflight.canDecommissionImmediately) {
            result = {
              ok: false,
              error: `下线门禁拦截：仍有 ${preflight.activeDeployments.length} 个环境存在运行中实例，请先下发跨区域卸载意图`,
            };
            return prev;
          }
        }
        const ts = nowTimeLabel();
        return {
          ...prev,
          applications: prev.applications.map((item) =>
            item.id === appId
              ? {
                  ...item,
                  lifecycleStatus: nextStatus,
                  freezeReason: nextStatus === 'frozen' ? reason : undefined,
                  members:
                    nextStatus === 'decommissioned'
                      ? item.members.map((m) =>
                          m.role === 'external_guest' ? { ...m, revoked: true } : m,
                        )
                      : item.members,
                }
              : item,
          ),
          auditLogs: [
            {
              id: `AUD-${Date.now().toString().slice(-4)}`,
              timestamp: `2026-12-13 ${ts}`,
              regionBoundary: '国内控制面',
              isCrossBorder: false,
              teamId: app.teamId,
              actorName: prev.currentUser.name,
              actorRoleLabel: prev.currentUser.title,
              eventType: '生命周期',
              assetSummary: `应用 ${app.name} 生命周期变更为 ${nextStatus}${reason ? ` (${reason})` : ''}`,
              evidenceStatus: 'verified',
              evidenceChain: {
                approvalRecord: `${prev.currentUser.name} 操作应用生命周期状态机`,
                intentHash: `lifecycle:${app.id}:${nextStatus}`,
                pullReceipt:
                  nextStatus === 'decommissioned'
                    ? '已完成跨区实例清零校验并自动回收全部外部游客权限'
                    : '控制面状态生效',
                clusterDiffSummary: '已同步至合规门禁引擎',
              },
            },
            ...prev.auditLogs,
          ],
        };
      });
      return result;
    },
    [],
  );

  const issueAppUninstallAllEnvs = useCallback((appId: string) => {
    setState((prev) => {
      const app = prev.applications.find((a) => a.id === appId);
      if (!app) return prev;
      const ts = nowTimeLabel();
      const updatedDeliveries = prev.deliveries.map((d) =>
        d.assetType === 'app' && d.assetId === appId
          ? {
              ...d,
              intentKind: 'uninstall' as const,
              overallStatus: 'synced' as const,
              managedCluster: { ...d.managedCluster, readyPods: 0, desiredPods: 0, reportedAt: ts },
              auditTimeline: [
                {
                  id: `tl-${Date.now()}`,
                  time: ts,
                  stage: 'managed_cluster' as const,
                  summary: `区域执行面 ${d.regionPlaneId} 已确认清理 ${d.envIdentifier} 全部实例`,
                  actor: d.regionPlaneId,
                  status: 'done' as const,
                },
                ...d.auditTimeline,
              ],
            }
          : d,
      );
      return {
        ...prev,
        deliveries: updatedDeliveries,
      };
    });
  }, []);

  const updateComponentCatalogStatus = useCallback(
    (compId: string, catalogStatus: ComponentCatalogLifecycleStatus, replacementHint?: string) => {
      setState((prev) => ({
        ...prev,
        components: prev.components.map((c) =>
          c.id === compId ? { ...c, catalogStatus, replacementHint } : c,
        ),
      }));
    },
    [],
  );

  const revokeArtifactVersion = useCallback(
    (assetId: string, version: string, revokeReason: string) => {
      setState((prev) => {
        const ts = nowTimeLabel();
        const targetArt = prev.artifacts.find((a) => a.assetId === assetId && a.version === version);
        return {
          ...prev,
          artifacts: prev.artifacts.map((art) =>
            art.assetId === assetId && art.version === version
              ? { ...art, lifecycleStatus: 'revoked', revokeReason }
              : art,
          ),
          components: prev.components.map((comp) =>
            comp.id === assetId
              ? {
                  ...comp,
                  versions: comp.versions.map((v) =>
                    v.version === version
                      ? { ...v, status: 'revoked', revokeReason, cveSummary: `已召回: ${revokeReason}` }
                      : v,
                  ),
                  deployments: comp.deployments.map((dep) =>
                    dep.version === version ? { ...dep, status: 'drifted' } : dep,
                  ),
                }
              : comp,
          ),
          auditLogs: [
            {
              id: `AUD-${Date.now().toString().slice(-4)}`,
              timestamp: `2026-12-13 ${ts}`,
              regionBoundary: '国内控制面',
              isCrossBorder: false,
              teamId: prev.currentUser.activeTeamId,
              actorName: prev.currentUser.name,
              actorRoleLabel: prev.currentUser.title,
              eventType: '安全召回',
              assetSummary: `安全召回制品 ${targetArt?.assetName ?? assetId} ${version}（${revokeReason}）`,
              evidenceStatus: 'verified',
              evidenceChain: {
                approvalRecord: `${prev.currentUser.name} 触发高危 CVE 安全召回`,
                intentHash: `revoke:${assetId}:${version}`,
                pullReceipt: '已即时阻断交付中心新分发，并标红受影响集群',
                clusterDiffSummary: '受影响集群待批量升级',
              },
            },
            ...prev.auditLogs,
          ],
        };
      });
    },
    [],
  );

  const saveEnvConfigOverride = useCallback(
    (
      appId: string,
      envIdentifier: string,
      payload: {
        replicas: number;
        configValuesYaml: string;
        secretRefs: { key: string; referenceUri: string; description: string }[];
      },
    ): { ok: boolean; error?: string } => {
      for (const ref of payload.secretRefs) {
        const check = validateRegionalSecretReference(ref.referenceUri);
        if (!check.valid) {
          return { ok: false, error: `${ref.key}: ${check.error}` };
        }
      }
      const ts = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        applications: prev.applications.map((app) =>
          app.id === appId
            ? {
                ...app,
                envConfigs: {
                  ...app.envConfigs,
                  [envIdentifier]: {
                    envIdentifier,
                    replicas: payload.replicas,
                    configValuesYaml: payload.configValuesYaml,
                    secretRefs: payload.secretRefs,
                    updatedAt: ts,
                    updatedBy: prev.currentUser.name,
                  },
                },
              }
            : app,
        ),
      }));
      return { ok: true };
    },
    [],
  );

  const reconcileDrift = useCallback((driftId: string) => {
    setState((prev) => {
      const target = prev.drifts.find((d) => d.id === driftId);
      if (!target) return prev;
      const ts = nowTimeLabel();
      return {
        ...prev,
        drifts: prev.drifts.map((d) =>
          d.id === driftId ? { ...d, status: 'resolved' } : d,
        ),
        auditLogs: [
          {
            id: `AUD-${Date.now().toString().slice(-4)}`,
            timestamp: `2026-12-13 ${ts}`,
            regionBoundary:
              target.regionPlaneId === 'cn-east-plane'
                ? '国内控制面'
                : (`跨境 · 国内 -> ${target.regionPlaneId}` as
                    | '跨境 · 国内 -> ap-sg-plane'
                    | '跨境 · 国内 -> eu-fra-plane'),
            isCrossBorder: target.regionPlaneId !== 'cn-east-plane',
            teamId: prev.currentUser.activeTeamId,
            actorName: prev.currentUser.name,
            actorRoleLabel: prev.currentUser.title,
            eventType: '漂移纠偏',
            assetSummary: `下发纠偏意图修复 ${target.clusterName}/${target.namespace} ${target.resourceKind}/${target.resourceName}`,
            evidenceStatus: 'verified',
            evidenceChain: {
              approvalRecord: `${prev.currentUser.name} 触发一键对账纠偏`,
              intentHash: `reconcile:${target.id}`,
              pullReceipt: `${target.regionPlaneId} 已单向拉取纠偏意图并恢复期望态`,
              clusterDiffSummary: target.summary,
            },
          },
          ...prev.auditLogs,
        ],
      };
    });
  }, []);

  const togglePolicyRule = useCallback((policyId: string) => {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) => (p.id === policyId ? { ...p, enabled: !p.enabled } : p)),
    }));
  }, []);

  const toggleFreezeWindow = useCallback((windowId: string) => {
    setState((prev) => ({
      ...prev,
      freezeWindows: prev.freezeWindows.map((w) =>
        w.id === windowId ? { ...w, active: !w.active } : w,
      ),
    }));
  }, []);

  const toggleNotificationSub = useCallback((subId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === subId ? { ...n, enabled: !n.enabled } : n,
      ),
    }));
  }, []);

  const rotateExecutionPlaneCert = useCallback((planeId: string) => {
    setState((prev) => ({
      ...prev,
      regionPlanes: prev.regionPlanes.map((p) =>
        p.id === planeId ? { ...p, certExpiresInDays: 180, certRotatedAt: '2026-12-13' } : p,
      ),
    }));
  }, []);

  const revokeExternalGuest = useCallback((appId: string, memberId: string) => {
    setState((prev) => ({
      ...prev,
      applications: prev.applications.map((app) =>
        app.id === appId
          ? {
              ...app,
              members: app.members.map((m) => (m.id === memberId ? { ...m, revoked: true } : m)),
            }
          : app,
      ),
    }));
  }, []);

  const createOrUpdateEnvironmentBinding = useCallback(
    (payload: {
      envId?: string;
      identifier: string;
      displayName: string;
      tier: EnvironmentTier;
      clusterId: string;
      description: string;
      quota?: NamespaceQuotaSpec;
    }): { ok: boolean; error?: string } => {
      let result: { ok: boolean; error?: string } = { ok: true };
      setState((prev) => {
        const quota: NamespaceQuotaSpec = payload.quota ?? {
          cpuLimitCores: 16,
          memoryLimitGiB: 64,
          defaultContainerCpu: '500m',
          defaultContainerMemory: '1Gi',
        };
        const validation = validateEnvClusterBinding(
          {
            envId: payload.envId,
            identifier: payload.identifier,
            clusterId: payload.clusterId,
            cpuLimitCores: quota.cpuLimitCores,
            memoryLimitGiB: quota.memoryLimitGiB,
          },
          prev.environments,
          prev.clusters,
        );
        if (!validation.valid) {
          result = { ok: false, error: validation.error };
          return prev;
        }
        const cluster = prev.clusters.find((c) => c.id === payload.clusterId);
        const plane = prev.regionPlanes.find((p) => p.id === cluster?.regionPlaneId);
        if (!cluster || !plane) {
          result = { ok: false, error: '集群关联区域执行面异常' };
          return prev;
        }

        const nextEnv = {
          id: payload.envId ?? `env-${cluster.id}-${payload.identifier.trim()}`,
          identifier: payload.identifier.trim(),
          displayName: payload.displayName.trim(),
          tier: payload.tier,
          teamId: prev.currentUser.activeTeamId,
          clusterId: cluster.id,
          regionPlaneId: plane.id,
          isCrossBorder: plane.isCrossBorder,
          description: payload.description.trim(),
          quota,
        };

        const exists = prev.environments.some((e) => e.id === nextEnv.id);
        const environments = exists
          ? prev.environments.map((e) => (e.id === nextEnv.id ? nextEnv : e))
          : [...prev.environments, nextEnv];

        return {
          ...prev,
          environments,
          auditLogs: [
            {
              id: `AUD-${Date.now().toString().slice(-4)}`,
              timestamp: `2026-12-13 ${nowTimeLabel()}`,
              regionBoundary: '国内控制面',
              isCrossBorder: false,
              teamId: prev.currentUser.activeTeamId,
              actorName: prev.currentUser.name,
              actorRoleLabel: prev.currentUser.title,
              eventType: '环境绑定',
              assetSummary: `绑定环境 ${nextEnv.identifier} (NS, ${quota.cpuLimitCores}C/${quota.memoryLimitGiB}GiB) -> ${cluster.name}`,
              evidenceStatus: 'verified',
              evidenceChain: {
                approvalRecord: '团队管理员自主配置',
                intentHash: `env-bind:${nextEnv.identifier}@${cluster.name}`,
                pullReceipt: `将在下次 ${plane.id} Pull 时同步 Namespace ResourceQuota`,
                clusterDiffSummary: `Namespace ${nextEnv.identifier} -> ${cluster.name}`,
              },
            },
            ...prev.auditLogs,
          ],
        };
      });
      return result;
    },
    [],
  );

  const unbindEnvironment = useCallback((envId: string): { ok: boolean; error?: string } => {
    let result: { ok: boolean; error?: string } = { ok: true };
    setState((prev) => {
      const env = prev.environments.find((e) => e.id === envId);
      if (!env) {
        result = { ok: false, error: '环境不存在' };
        return prev;
      }
      const running = prev.deliveries.filter(
        (d) =>
          d.envIdentifier === env.identifier &&
          d.intentKind !== 'uninstall' &&
          d.managedCluster.readyPods > 0,
      );
      if (running.length > 0) {
        result = {
          ok: false,
          error: `解绑防呆拦截：Namespace「${env.identifier}」仍有 ${running.length} 个运行中应用实例，请先卸载`,
        };
        return prev;
      }
      return {
        ...prev,
        environments: prev.environments.filter((e) => e.id !== envId),
      };
    });
    return result;
  }, []);

  const requestClusterOnboarding = useCallback(
    (payload: {
      name: string;
      regionPlaneId: string;
      k8sVersion: string;
      providerLabel: string;
      apiServerEndpoint: string;
      nodeCount: number;
    }) => {
      setState((prev) => {
        const ts = nowTimeLabel();
        const newClusterId = `cls-${Date.now().toString().slice(-5)}`;
        const newCluster = {
          id: newClusterId,
          name: payload.name.trim(),
          regionPlaneId: payload.regionPlaneId,
          teamId: prev.currentUser.activeTeamId,
          k8sVersion: payload.k8sVersion,
          providerLabel: payload.providerLabel,
          apiServerEndpoint: payload.apiServerEndpoint,
          onboardStatus: 'handshaking' as const,
          cpuUsagePct: 0,
          memUsagePct: 0,
          totalCpuCores: payload.nodeCount * 4,
          totalMemGiB: payload.nodeCount * 16,
          nodeCount: payload.nodeCount,
          readyNodeCount: 0,
          hasGrafanaLgtm: false,
          createdBy: prev.currentUser.name,
          createdAt: '2026-12-13',
          handshakeSteps: [
            { title: '元数据登记', status: 'finish' as const, timestamp: ts, detail: '集群元数据与只读凭据已登记' },
            { title: '安全审批通过', status: 'finish' as const, timestamp: ts, detail: '自动基线校验通过' },
            {
              title: '执行面拉取配置',
              status: 'process' as const,
              timestamp: ts,
              detail: `${payload.regionPlaneId} 正在单向拉取纳管凭据`,
            },
            { title: '集群连通就绪', status: 'wait' as const, detail: '等待节点首次上报' },
          ],
        };

        return {
          ...prev,
          clusters: [newCluster, ...prev.clusters],
          approvals: [
            {
              id: `APR-${205 + prev.approvals.length}`,
              type: 'cluster_onboard',
              title: `${newCluster.name} 集群纳管握手确认`,
              teamId: prev.currentUser.activeTeamId,
              applicant: prev.currentUser.name,
              submittedAt: ts,
              targetSummary: `${payload.regionPlaneId} / ${payload.providerLabel}`,
              complianceSummary: '等待区域执行面连通性回执确认',
              relatedId: newClusterId,
              status: 'pending',
            },
            ...prev.approvals,
          ],
        };
      });
    },
    [],
  );

  const offboardCluster = useCallback((clusterId: string): { ok: boolean; error?: string } => {
    let result: { ok: boolean; error?: string } = { ok: true };
    setState((prev) => {
      const check = evaluateClusterOffboardPreflight(
        clusterId,
        prev.environments,
        prev.components,
        prev.deliveries,
      );
      if (!check.canOffboard) {
        result = {
          ok: false,
          error: `退管防呆拦截：集群仍关联 ${check.boundEnvs.length} 个环境、${check.runningApps.length} 个应用实例及 ${check.installedComponents.length} 个组件`,
        };
        return prev;
      }
      return {
        ...prev,
        clusters: prev.clusters.filter((c) => c.id !== clusterId),
      };
    });
    return result;
  }, []);

  const completeClusterOnboarding = useCallback((clusterId: string) => {
    setState((prev) => {
      const ts = nowTimeLabel();
      return {
        ...prev,
        clusters: prev.clusters.map((cls) =>
          cls.id === clusterId
            ? {
                ...cls,
                onboardStatus: 'managed',
                readyNodeCount: cls.nodeCount,
                cpuUsagePct: 22,
                memUsagePct: 31,
                handshakeSteps: cls.handshakeSteps.map((s) => ({
                  ...s,
                  status: 'finish',
                  timestamp: s.timestamp ?? ts,
                })),
              }
            : cls,
        ),
        approvals: prev.approvals.map((apr) =>
          apr.relatedId === clusterId ? { ...apr, status: 'approved' } : apr,
        ),
      };
    });
  }, []);

  const createTeam = useCallback((payload: { name: string; code: string; description: string }) => {
    setState((prev) => {
      const newTeamId = `team-${payload.code.trim()}`;
      return {
        ...prev,
        teams: [
          ...prev.teams,
          {
            id: newTeamId,
            name: payload.name.trim(),
            code: payload.code.trim(),
            description: payload.description.trim(),
            createdBy: prev.currentUser.name,
            members: [
              {
                id: `tm-${Date.now()}`,
                name: prev.currentUser.name,
                email: `${prev.currentUser.id}@corp.internal`,
                role: 'team_admin',
                joinedVia: '创建人',
                appsSummary: '新建自治团队',
                joinedAt: '2026-12-13',
              },
            ],
            joinRequests: [],
          },
        ],
        currentUser: {
          ...prev.currentUser,
          activeTeamId: newTeamId,
          teamRole: 'team_admin',
        },
      };
    });
  }, []);

  const inviteTeamMember = useCallback(
    (teamId: string, payload: { name: string; email: string; role: TeamMemberRole }) => {
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((team) =>
          team.id === teamId
            ? {
                ...team,
                members: [
                  ...team.members,
                  {
                    id: `tm-${Date.now()}`,
                    name: payload.name.trim(),
                    email: payload.email.trim(),
                    role: payload.role,
                    joinedVia: '受邀加入',
                    appsSummary: '待分配应用',
                    joinedAt: '2026-12-13',
                  },
                ],
              }
            : team,
        ),
      }));
    },
    [],
  );

  const toggleTeamAdminRole = useCallback((teamId: string, memberId: string) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((team) =>
        team.id === teamId
          ? {
              ...team,
              members: team.members.map((m) =>
                m.id === memberId
                  ? { ...m, role: m.role === 'team_admin' ? 'team_member' : 'team_admin' }
                  : m,
              ),
            }
          : team,
      ),
    }));
  }, []);

  const handleJoinRequest = useCallback(
    (teamId: string, requestId: string, decision: 'approved' | 'rejected') => {
      setState((prev) => {
        const targetTeam = prev.teams.find((t) => t.id === teamId);
        const req = targetTeam?.joinRequests.find((r) => r.id === requestId);
        return {
          ...prev,
          teams: prev.teams.map((team) => {
            if (team.id !== teamId) return team;
            const nextRequests = team.joinRequests.map((r) =>
              r.id === requestId ? { ...r, status: decision } : r,
            );
            const addedMember =
              decision === 'approved' && req
                ? [
                    {
                      id: `tm-${Date.now()}`,
                      name: req.applicantName,
                      email: `${req.applicantName}@corp.internal`,
                      role: 'team_member' as const,
                      joinedVia: '申请加入' as const,
                      appsSummary: '待分配应用',
                      joinedAt: '2026-12-13',
                    },
                  ]
                : [];
            return {
              ...team,
              members: [...team.members, ...addedMember],
              joinRequests: nextRequests,
            };
          }),
          approvals: prev.approvals.map((apr) =>
            apr.relatedId === requestId ? { ...apr, status: decision } : apr,
          ),
        };
      });
    },
    [],
  );

  const addAppMemberOrGuest = useCallback(
    (
      appId: string,
      payload: {
        userName: string;
        department: string;
        role: AppMemberRole;
        expiresAt?: string;
      },
    ) => {
      setState((prev) => ({
        ...prev,
        applications: prev.applications.map((app) =>
          app.id === appId
            ? {
                ...app,
                members: [
                  ...app.members,
                  {
                    id: `am-${Date.now()}`,
                    userName: payload.userName.trim(),
                    department: payload.department.trim(),
                    role: payload.role,
                    joinedVia: payload.role === 'external_guest' ? 'guest_invite' : 'invited',
                    expiresAt: payload.expiresAt,
                  },
                ],
              }
            : app,
        ),
        auditLogs: [
          {
            id: `AUD-${Date.now().toString().slice(-4)}`,
            timestamp: `2026-12-13 ${nowTimeLabel()}`,
            regionBoundary: '国内控制面',
            isCrossBorder: false,
            teamId: prev.currentUser.activeTeamId,
            actorName: prev.currentUser.name,
            actorRoleLabel: prev.currentUser.title,
            eventType: '权限变更',
            assetSummary: `添加 ${payload.userName} 为应用成员 (${payload.role === 'external_guest' ? '团队外只读游客' : payload.role})`,
            evidenceStatus: 'verified',
            evidenceChain: {
              approvalRecord: '应用负责人授权',
              intentHash: `rbac-app:${appId}`,
              pullReceipt: '仅作用于全局控制面',
              clusterDiffSummary: '无集群变更',
            },
          },
          ...prev.auditLogs,
        ],
      }));
    },
    [],
  );

  const createApplication = useCallback(
    (payload: { name: string; description: string; language: string; repoUrl: string }) => {
      setState((prev) => {
        const newAppId = `app-${payload.name.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
        const teamEnvs = prev.environments
          .filter((e) => e.teamId === prev.currentUser.activeTeamId)
          .slice(0, 2)
          .map((e) => e.identifier);
        return {
          ...prev,
          applications: [
            {
              id: newAppId,
              name: payload.name.trim(),
              description: payload.description.trim(),
              teamId: prev.currentUser.activeTeamId,
              ownerName: prev.currentUser.name,
              repoUrl: payload.repoUrl.trim(),
              language: payload.language,
              latestVersion: 'v0.1.0',
              lifecycleStatus: 'draft',
              envIdentifiers: teamEnvs.length > 0 ? teamEnvs : ['dev-cn'],
              envConfigs: {},
              members: [
                {
                  id: `am-${Date.now()}`,
                  userName: prev.currentUser.name,
                  department: '本团队',
                  role: 'app_owner',
                  joinedVia: 'creator',
                },
              ],
              builds: [],
            },
            ...prev.applications,
          ],
          currentUser: {
            ...prev.currentUser,
            appRoles: {
              ...prev.currentUser.appRoles,
              [newAppId]: 'app_owner',
            },
          },
        };
      });
    },
    [],
  );

  const resetToBlankOnboarding = useCallback(() => {
    setState((prev) => createBlankOnboardingState(prev.currentUser));
  }, []);

  const restoreDemoWorkspace = useCallback(() => {
    setState((prev) => ({
      ...createInitialPortalState(),
      currentUser: prev.currentUser,
    }));
  }, []);

  const createPlatformUser = useCallback(
    (payload: { name: string; email: string; department: string; platformRole: PlatformRole }) => {
      setState((prev) => ({
        ...prev,
        platformUsers: [
          {
            id: `user-${Date.now().toString().slice(-4)}`,
            name: payload.name.trim(),
            email: payload.email.trim(),
            department: payload.department.trim(),
            platformRole: payload.platformRole,
            authSource: '本地创建',
            status: 'active',
            createdAt: '2026-12-13',
          },
          ...prev.platformUsers,
        ],
      }));
    },
    [],
  );

  const updatePlatformUserRole = useCallback((userId: string, platformRole: PlatformRole) => {
    setState((prev) => ({
      ...prev,
      platformUsers: prev.platformUsers.map((u) =>
        u.id === userId ? { ...u, platformRole } : u,
      ),
    }));
  }, []);

  const togglePlatformUserStatus = useCallback((userId: string) => {
    setState((prev) => ({
      ...prev,
      platformUsers: prev.platformUsers.map((u) =>
        u.id === userId ? { ...u, status: u.status === 'active' ? 'disabled' : 'active' } : u,
      ),
    }));
  }, []);

  const addBaseImage = useCallback(
    (payload: { name: string; registryRef: string; osFamily: string }) => {
      setState((prev) => ({
        ...prev,
        baseImages: [
          {
            id: `img-${Date.now().toString().slice(-4)}`,
            name: payload.name.trim(),
            registryRef: payload.registryRef.trim(),
            osFamily: payload.osFamily.trim(),
            highCveCount: 0,
            status: 'approved',
            maintainedBy: prev.currentUser.name,
            updatedAt: '2026-12-13',
          },
          ...prev.baseImages,
        ],
      }));
    },
    [],
  );

  const toggleBaseImageStatus = useCallback((imageId: string) => {
    setState((prev) => ({
      ...prev,
      baseImages: prev.baseImages.map((img) =>
        img.id === imageId
          ? { ...img, status: img.status === 'approved' ? 'deprecated' : 'approved' }
          : img,
      ),
    }));
  }, []);

  const createSigningKey = useCallback((alias: string) => {
    setState((prev) => ({
      ...prev,
      signingKeys: [
        {
          id: `key-${Date.now().toString().slice(-4)}`,
          alias: alias.trim(),
          algorithm: 'Ed25519',
          fingerprint: `SHA256:${Math.random().toString(16).slice(2, 18)}a91e4c20`,
          status: 'active',
          createdAt: '2026-12-13',
          expiresAt: '2027-06-13',
        },
        ...prev.signingKeys.map((k) => ({ ...k, status: 'rotated' as const })),
      ],
    }));
  }, []);

  const registerRegionPlane = useCallback(
    (payload: {
      name: string;
      locationLabel: string;
      isCrossBorder: boolean;
      pullIntervalSec: number;
    }) => {
      setState((prev) => ({
        ...prev,
        regionPlanes: [
          ...prev.regionPlanes,
          {
            id: payload.name.trim(),
            name: payload.name.trim(),
            locationLabel: payload.locationLabel.trim(),
            isCrossBorder: payload.isCrossBorder,
            status: 'pending_connect',
            heartbeatLatencySec: 0,
            pullIntervalSec: payload.pullIntervalSec,
            queueDepth: 0,
            managedClusterCount: 0,
            lastHeartbeatAt: '等待首次心跳',
            certExpiresInDays: 180,
            agentVersion: 'v2.6.4',
            bootstrapTokenMask: `cndp_pull_${Math.random().toString(36).slice(2, 10)}****`,
          },
        ],
      }));
    },
    [],
  );

  const simulatePlaneHeartbeatOnline = useCallback((planeId: string) => {
    setState((prev) => ({
      ...prev,
      regionPlanes: prev.regionPlanes.map((p) =>
        p.id === planeId
          ? {
              ...p,
              status: 'online',
              heartbeatLatencySec: p.isCrossBorder ? 1.6 : 0.4,
              lastHeartbeatAt: '刚刚',
            }
          : p,
      ),
    }));
  }, []);

  const onboardOpenSourceComponent = useCallback(
    (payload: {
      name: string;
      displayName: string;
      category: OpenSourceComponentRecord['category'];
      upstreamRepo: string;
      upstreamVersion: string;
      baseImageId?: string;
      description: string;
      patchNotes: string[];
    }) => {
      setState((prev) => {
        const compId = `comp-${payload.name.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
        const newComp: OpenSourceComponentRecord = {
          id: compId,
          name: payload.name.trim(),
          displayName: payload.displayName.trim(),
          category: payload.category,
          catalogStatus: 'evaluating',
          upstreamRepo: payload.upstreamRepo.trim(),
          upstreamVersion: payload.upstreamVersion.trim(),
          internalVersion: `${payload.upstreamVersion.trim()}-cn1`,
          baseImageId: payload.baseImageId,
          description: payload.description.trim(),
          sbomPassed: true,
          highCveCount: 0,
          patchNotes: payload.patchNotes.filter((n) => n.trim().length > 0),
          builds: [],
          versions: [],
          deployments: [],
        };
        return {
          ...prev,
          components: [newComp, ...prev.components],
        };
      });
    },
    [],
  );

  const attachDeploymentTarget = useCallback(
    (appId: string, envIdentifier: string): { ok: boolean; error?: string } => {
      let res: { ok: boolean; error?: string } = { ok: true };
      setState((prev) => {
        const env = prev.environments.find((e) => e.identifier === envIdentifier);
        if (!env) {
          res = { ok: false, error: '目标环境不存在' };
          return prev;
        }
        const exists = prev.deploymentTargets.some(
          (dt) => dt.appId === appId && dt.envIdentifier === envIdentifier,
        );
        if (exists) {
          res = { ok: false, error: `应用已挂载环境 ${envIdentifier}` };
          return prev;
        }
        const ts = nowTimeLabel();
        const newTarget = {
          id: `dt-${appId}-${envIdentifier}`,
          appId,
          envIdentifier,
          clusterId: env.clusterId,
          regionPlaneId: env.regionPlaneId,
          isCrossBorder: env.isCrossBorder,
          config: {
            envIdentifier,
            replicas: env.tier === 'prod' ? 4 : 2,
            configValuesYaml: `logLevel: ${env.tier === 'prod' ? 'info' : 'debug'}\nenv: ${envIdentifier}`,
            secretRefs: [],
            updatedAt: ts,
            updatedBy: prev.currentUser.name,
          },
        };
        return {
          ...prev,
          deploymentTargets: [...prev.deploymentTargets, newTarget],
          applications: prev.applications.map((a) =>
            a.id === appId && !a.envIdentifiers.includes(envIdentifier)
              ? { ...a, envIdentifiers: [...a.envIdentifiers, envIdentifier] }
              : a,
          ),
        };
      });
      return res;
    },
    [],
  );

  const createPolicyRule = useCallback(
    (payload: {
      name: string;
      regionScope: 'domestic' | 'cross_border' | 'all';
      envTier: EnvironmentTier | 'all';
      requireSbom: boolean;
      maxHighCve: number;
      requireEd25519Signature: boolean;
      requiredApprovals: number;
    }) => {
      setState((prev) => ({
        ...prev,
        policies: [
          {
            id: `POL-${Date.now().toString().slice(-3)}`,
            ...payload,
            enabled: true,
          },
          ...prev.policies,
        ],
      }));
    },
    [],
  );

  const deletePolicyRule = useCallback((policyId: string) => {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.filter((p) => p.id !== policyId),
    }));
  }, []);

  const createFreezeWindow = useCallback(
    (payload: {
      name: string;
      envIdentifiers: string[];
      startAt: string;
      endAt: string;
      allowEmergencyHotfix: boolean;
      reason: string;
    }) => {
      setState((prev) => ({
        ...prev,
        freezeWindows: [
          {
            id: `FRZ-${Date.now().toString().slice(-3)}`,
            name: payload.name.trim(),
            regionPlaneIds: [],
            envIdentifiers: payload.envIdentifiers,
            startAt: payload.startAt,
            endAt: payload.endAt,
            allowEmergencyHotfix: payload.allowEmergencyHotfix,
            active: true,
            reason: payload.reason.trim(),
          },
          ...prev.freezeWindows,
        ],
      }));
    },
    [],
  );

  const deleteFreezeWindow = useCallback((windowId: string) => {
    setState((prev) => ({
      ...prev,
      freezeWindows: prev.freezeWindows.filter((w) => w.id !== windowId),
    }));
  }, []);

  const createNotificationSub = useCallback(
    (payload: {
      name: string;
      channel: NotificationSubscription['channel'];
      endpointMask: string;
      events: string[];
    }) => {
      setState((prev) => ({
        ...prev,
        notifications: [
          {
            id: `NTF-${Date.now().toString().slice(-3)}`,
            ...payload,
            enabled: true,
          },
          ...prev.notifications,
        ],
      }));
    },
    [],
  );

  const deleteNotificationSub = useCallback((subId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== subId),
    }));
  }, []);

  return {
    state,
    switchPersona,
    setActiveTeam,
    setActiveRegion,
    toggleThemeMode,
    resetToBlankOnboarding,
    restoreDemoWorkspace,
    createPlatformUser,
    updatePlatformUserRole,
    togglePlatformUserStatus,
    addBaseImage,
    toggleBaseImageStatus,
    createSigningKey,
    registerRegionPlane,
    simulatePlaneHeartbeatOnline,
    onboardOpenSourceComponent,
    attachDeploymentTarget,
    createPolicyRule,
    deletePolicyRule,
    createFreezeWindow,
    deleteFreezeWindow,
    createNotificationSub,
    deleteNotificationSub,
    runDeliveryAction,
    createCrossBorderDelivery,
    triggerBuild,
    updateAppLifecycle,
    issueAppUninstallAllEnvs,
    updateComponentCatalogStatus,
    revokeArtifactVersion,
    saveEnvConfigOverride,
    reconcileDrift,
    togglePolicyRule,
    toggleFreezeWindow,
    toggleNotificationSub,
    rotateExecutionPlaneCert,
    revokeExternalGuest,
    createOrUpdateEnvironmentBinding,
    unbindEnvironment,
    requestClusterOnboarding,
    offboardCluster,
    completeClusterOnboarding,
    createTeam,
    inviteTeamMember,
    toggleTeamAdminRole,
    handleJoinRequest,
    addAppMemberOrGuest,
    createApplication,
  };
}
