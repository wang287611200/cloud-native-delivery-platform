import type {
  ApplicationRecord,
  ArtifactVersionLifecycleStatus,
  CurrentUserContext,
  DeliveryRecord,
  EnvironmentRecord,
  FreezeWindowRule,
  ManagedCluster,
  OpenSourceComponentRecord,
} from '@/types/domain';

export interface AccessPermissions {
  isPlatformAdmin: boolean;
  isAuditor: boolean;
  isExternalGuest: boolean;
  isReadOnlyGlobal: boolean;
  canViewOverview: boolean;
  canViewBuildCenter: boolean;
  canViewDeliveryCenter: boolean;
  canViewApps: boolean;
  canViewAppDelivery: boolean;
  canViewComponents: boolean;
  canViewComponentDelivery: boolean;
  canViewBuilds: boolean;
  canViewArtifacts: boolean;
  canViewBaselines: boolean;
  canViewDeliveries: boolean;
  canViewDrift: boolean;
  canViewInfra: boolean;
  canViewGovernance: boolean;
  canViewUsers: boolean;
  canViewTeam: boolean;
  canViewApprovals: boolean;
  canViewPolicies: boolean;
  canViewAudit: boolean;
  canManageUsers: boolean;
  canManageBaselines: boolean;
  canManageTeam: boolean;
  canManageInfra: boolean;
  canManageComponents: boolean;
  canManagePolicies: boolean;
  canRevokeArtifacts: boolean;
  canApproveRequests: boolean;
  canExportAudit: boolean;
  canCreateApp: boolean;
  canMutateApp: (appId: string) => boolean;
  canManageAppMembers: (appId: string) => boolean;
}

export function computeAccess(user?: CurrentUserContext): AccessPermissions {
  if (!user) {
    return {
      isPlatformAdmin: false,
      isAuditor: false,
      isExternalGuest: true,
      isReadOnlyGlobal: true,
      canViewOverview: false,
      canViewBuildCenter: false,
      canViewDeliveryCenter: false,
      canViewApps: false,
      canViewAppDelivery: false,
      canViewComponents: false,
      canViewComponentDelivery: false,
      canViewBuilds: false,
      canViewArtifacts: false,
      canViewBaselines: false,
      canViewDeliveries: false,
      canViewDrift: false,
      canViewInfra: false,
      canViewGovernance: false,
      canViewUsers: false,
      canViewTeam: false,
      canViewApprovals: false,
      canViewPolicies: false,
      canViewAudit: false,
      canManageUsers: false,
      canManageBaselines: false,
      canManageTeam: false,
      canManageInfra: false,
      canManageComponents: false,
      canManagePolicies: false,
      canRevokeArtifacts: false,
      canApproveRequests: false,
      canExportAudit: false,
      canCreateApp: false,
      canMutateApp: () => false,
      canManageAppMembers: () => false,
    };
  }

  const isPlatformAdmin = user.platformRole === 'platform_admin';
  const isAuditor = user.platformRole === 'auditor';
  const isExternalGuest = user.personaId === 'external_guest';
  const isTeamAdmin = user.teamRole === 'team_admin';
  const isReadOnlyGlobal = isAuditor || isExternalGuest;

  return {
    isPlatformAdmin,
    isAuditor,
    isExternalGuest,
    isReadOnlyGlobal,
    canViewOverview: !isExternalGuest,
    canViewBuildCenter: !isExternalGuest,
    canViewDeliveryCenter: true,
    canViewApps: !isExternalGuest,
    canViewAppDelivery: true,
    canViewComponents: !isExternalGuest,
    canViewComponentDelivery: !isExternalGuest,
    canViewBuilds: !isExternalGuest,
    canViewArtifacts: !isExternalGuest,
    canViewBaselines: !isExternalGuest,
    canViewDeliveries: !isExternalGuest,
    canViewDrift: !isExternalGuest,
    canViewInfra: !isExternalGuest,
    canViewGovernance: !isExternalGuest,
    canViewUsers: (isPlatformAdmin || isAuditor) && !isExternalGuest,
    canViewTeam: !isExternalGuest,
    canViewApprovals: !isExternalGuest && !isAuditor,
    canViewPolicies: (isPlatformAdmin || isAuditor || isTeamAdmin) && !isExternalGuest,
    canViewAudit: (isPlatformAdmin || isAuditor || isTeamAdmin) && !isExternalGuest,
    canManageUsers: isPlatformAdmin && !isReadOnlyGlobal,
    canManageBaselines: (isPlatformAdmin || isTeamAdmin) && !isReadOnlyGlobal,
    canManageTeam: (isPlatformAdmin || isTeamAdmin) && !isReadOnlyGlobal,
    canManageInfra: (isPlatformAdmin || isTeamAdmin) && !isReadOnlyGlobal,
    canManageComponents: !isReadOnlyGlobal,
    canManagePolicies: (isPlatformAdmin || isTeamAdmin) && !isReadOnlyGlobal,
    canRevokeArtifacts: (isPlatformAdmin || isTeamAdmin) && !isReadOnlyGlobal,
    canApproveRequests: (isPlatformAdmin || isTeamAdmin) && !isReadOnlyGlobal,
    canExportAudit: isPlatformAdmin || isAuditor,
    canCreateApp: !isReadOnlyGlobal,
    canMutateApp: (appId: string) => {
      if (isReadOnlyGlobal) return false;
      if (isPlatformAdmin || isTeamAdmin) return true;
      const role = user.appRoles[appId];
      return role === 'app_owner' || role === 'app_developer';
    },
    canManageAppMembers: (appId: string) => {
      if (isReadOnlyGlobal) return false;
      if (isPlatformAdmin || isTeamAdmin) return true;
      return user.appRoles[appId] === 'app_owner';
    },
  };
}

export interface BindingValidationResult {
  valid: boolean;
  error?: string;
  resultingMode: 'one_to_one' | 'many_to_one';
  sharedEnvCount: number;
}

const K8S_NAMESPACE_PATTERN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;

export function validateEnvClusterBinding(
  input: {
    envId?: string;
    identifier: string;
    clusterId: string;
    cpuLimitCores?: number;
    memoryLimitGiB?: number;
  },
  existingEnvs: EnvironmentRecord[],
  clusters: ManagedCluster[],
): BindingValidationResult {
  const normalizedNs = input.identifier.trim();
  if (!normalizedNs || normalizedNs.length > 63 || !K8S_NAMESPACE_PATTERN.test(normalizedNs)) {
    return {
      valid: false,
      error: '环境标识（Namespace）必须为小写字母、数字或连字符，且不超过 63 个字符',
      resultingMode: 'one_to_one',
      sharedEnvCount: 0,
    };
  }

  const targetCluster = clusters.find((c) => c.id === input.clusterId);
  if (!targetCluster) {
    return {
      valid: false,
      error: '目标集群不存在',
      resultingMode: 'one_to_one',
      sharedEnvCount: 0,
    };
  }

  if (targetCluster.onboardStatus !== 'managed') {
    return {
      valid: false,
      error: `集群 ${targetCluster.name} 当前尚未完成纳管握手，暂不可绑定环境`,
      resultingMode: 'one_to_one',
      sharedEnvCount: 0,
    };
  }

  const envsOnSameCluster = existingEnvs.filter(
    (env) => env.clusterId === input.clusterId && env.id !== input.envId,
  );
  const conflict = envsOnSameCluster.find((env) => env.identifier === normalizedNs);
  if (conflict) {
    return {
      valid: false,
      error: `集群 ${targetCluster.name} 中已存在同名 Namespace「${normalizedNs}」（绑定环境：${conflict.displayName}）`,
      resultingMode: envsOnSameCluster.length > 0 ? 'many_to_one' : 'one_to_one',
      sharedEnvCount: envsOnSameCluster.length,
    };
  }

  if (input.cpuLimitCores !== undefined && input.memoryLimitGiB !== undefined) {
    const usedCpu = envsOnSameCluster.reduce((sum, e) => sum + e.quota.cpuLimitCores, 0);
    const usedMem = envsOnSameCluster.reduce((sum, e) => sum + e.quota.memoryLimitGiB, 0);
    if (usedCpu + input.cpuLimitCores > targetCluster.totalCpuCores) {
      return {
        valid: false,
        error: `Namespace CPU 配额总和（${usedCpu + input.cpuLimitCores}C）超过集群 ${targetCluster.name} 总容量（${targetCluster.totalCpuCores}C）`,
        resultingMode: envsOnSameCluster.length > 0 ? 'many_to_one' : 'one_to_one',
        sharedEnvCount: envsOnSameCluster.length,
      };
    }
    if (usedMem + input.memoryLimitGiB > targetCluster.totalMemGiB) {
      return {
        valid: false,
        error: `Namespace 内存配额总和（${usedMem + input.memoryLimitGiB}GiB）超过集群 ${targetCluster.name} 总容量（${targetCluster.totalMemGiB}GiB）`,
        resultingMode: envsOnSameCluster.length > 0 ? 'many_to_one' : 'one_to_one',
        sharedEnvCount: envsOnSameCluster.length,
      };
    }
  }

  const totalAfterBind = envsOnSameCluster.length + 1;
  return {
    valid: true,
    resultingMode: totalAfterBind > 1 ? 'many_to_one' : 'one_to_one',
    sharedEnvCount: totalAfterBind,
  };
}

export function getClusterBindingMode(
  clusterId: string,
  environments: EnvironmentRecord[],
): { mode: 'unbound' | 'one_to_one' | 'many_to_one'; boundEnvs: EnvironmentRecord[] } {
  const boundEnvs = environments.filter((env) => env.clusterId === clusterId);
  if (boundEnvs.length === 0) {
    return { mode: 'unbound', boundEnvs };
  }
  return {
    mode: boundEnvs.length === 1 ? 'one_to_one' : 'many_to_one',
    boundEnvs,
  };
}

const VALID_SECRET_REF_PREFIXES = ['kms://', 'ext-secret://', 'vault://'];

export function validateRegionalSecretReference(uri: string): { valid: boolean; error?: string } {
  const trimmed = uri.trim();
  if (!trimmed) {
    return { valid: false, error: '密钥引用路径不能为空' };
  }
  const hasValidPrefix = VALID_SECRET_REF_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
  if (!hasValidPrefix) {
    return {
      valid: false,
      error:
        '跨境合规阻断：严禁明文录入密钥值，必须使用区域本地引用协议（kms://、ext-secret:// 或 vault://）',
    };
  }
  if (trimmed.length < 12 || /\s/.test(trimmed)) {
    return { valid: false, error: '密钥引用 URI 格式不合法，不可包含空格' };
  }
  return { valid: true };
}

export function evaluateAppDecommissionPreflight(
  app: ApplicationRecord,
  deliveries: DeliveryRecord[],
): {
  canDecommissionImmediately: boolean;
  activeDeployments: { envIdentifier: string; clusterName: string; readyPods: number }[];
  activeGuestCount: number;
} {
  const latestByEnv = new Map<string, DeliveryRecord>();
  for (const d of deliveries) {
    if (d.assetType === 'app' && d.assetId === app.id && !latestByEnv.has(d.envIdentifier)) {
      latestByEnv.set(d.envIdentifier, d);
    }
  }

  const activeDeployments: { envIdentifier: string; clusterName: string; readyPods: number }[] = [];
  latestByEnv.forEach((d) => {
    if (d.intentKind !== 'uninstall' && d.managedCluster.readyPods > 0) {
      activeDeployments.push({
        envIdentifier: d.envIdentifier,
        clusterName: d.clusterName,
        readyPods: d.managedCluster.readyPods,
      });
    }
  });

  const activeGuestCount = app.members.filter(
    (m) => m.role === 'external_guest' && !m.revoked,
  ).length;

  return {
    canDecommissionImmediately: activeDeployments.length === 0,
    activeDeployments,
    activeGuestCount,
  };
}

export function evaluateClusterOffboardPreflight(
  clusterId: string,
  environments: EnvironmentRecord[],
  components: OpenSourceComponentRecord[],
  deliveries: DeliveryRecord[],
): {
  canOffboard: boolean;
  boundEnvs: string[];
  runningApps: string[];
  installedComponents: string[];
} {
  const boundEnvs = environments
    .filter((e) => e.clusterId === clusterId)
    .map((e) => e.identifier);

  const latestByAppEnv = new Map<string, DeliveryRecord>();
  for (const d of deliveries) {
    if (d.assetType === 'app' && d.clusterId === clusterId) {
      const key = `${d.assetId}::${d.envIdentifier}`;
      if (!latestByAppEnv.has(key)) {
        latestByAppEnv.set(key, d);
      }
    }
  }
  const runningApps: string[] = [];
  latestByAppEnv.forEach((d) => {
    if (d.intentKind !== 'uninstall' && d.managedCluster.readyPods > 0) {
      runningApps.push(`${d.assetName} (${d.envIdentifier})`);
    }
  });

  const installedComponents = components
    .filter((comp) => comp.deployments.some((dep) => dep.clusterId === clusterId))
    .map((comp) => comp.displayName);

  return {
    canOffboard:
      boundEnvs.length === 0 && runningApps.length === 0 && installedComponents.length === 0,
    boundEnvs,
    runningApps,
    installedComponents,
  };
}

export function checkDeliveryComplianceBlock(params: {
  app?: ApplicationRecord;
  artifactStatus?: ArtifactVersionLifecycleStatus;
  envIdentifier: string;
  regionPlaneId: string;
  freezeWindows: FreezeWindowRule[];
  hasEmergencyExemption?: boolean;
}): { blocked: boolean; reason?: string; allowEmergencyExemption: boolean } {
  if (params.artifactStatus === 'revoked') {
    return {
      blocked: true,
      reason: '安全召回阻断：该制品版本因高危 CVE 已被安全召回，禁止发起任何新交付',
      allowEmergencyExemption: false,
    };
  }
  if (params.artifactStatus === 'eol') {
    return {
      blocked: true,
      reason: '生命周期阻断：该制品版本已进入 EOL 停止维护阶段，请升级至已签认证版本',
      allowEmergencyExemption: false,
    };
  }
  if (params.app?.lifecycleStatus === 'decommissioned') {
    return {
      blocked: true,
      reason: '应用已下线归档，禁止发起新交付',
      allowEmergencyExemption: false,
    };
  }
  if (params.app?.lifecycleStatus === 'draft' && params.envIdentifier.startsWith('prod')) {
    return {
      blocked: true,
      reason: '筹备草稿阶段应用禁止直接发布至生产环境，请先完成首次构建并进入开发迭代阶段',
      allowEmergencyExemption: false,
    };
  }
  if (params.app?.lifecycleStatus === 'frozen' && !params.hasEmergencyExemption) {
    return {
      blocked: true,
      reason: `应用处于变更冻结期（${params.app.freezeReason ?? '维护锁定'}），需勾选紧急热修豁免并经审批`,
      allowEmergencyExemption: true,
    };
  }

  const activeWindow = params.freezeWindows.find(
    (w) =>
      w.active &&
      (w.envIdentifiers.includes(params.envIdentifier) ||
        w.regionPlaneIds.includes(params.regionPlaneId)),
  );
  if (activeWindow && (!params.hasEmergencyExemption || !activeWindow.allowEmergencyHotfix)) {
    return {
      blocked: true,
      reason: activeWindow.allowEmergencyHotfix
        ? `命中封网冻结窗口「${activeWindow.name}」（${activeWindow.startAt} ~ ${activeWindow.endAt}）：${activeWindow.reason}`
        : `命中绝对封网冻结窗口「${activeWindow.name}」（禁止紧急热修豁免）：${activeWindow.reason}`,
      allowEmergencyExemption: activeWindow.allowEmergencyHotfix,
    };
  }

  return { blocked: false, allowEmergencyExemption: false };
}

export function isGuestExpired(expiresAt?: string, nowIsoDate = '2026-12-13'): boolean {
  if (!expiresAt) return false;
  return expiresAt < nowIsoDate;
}

export type DeliveryAction = 'approve' | 'advance_pull' | 'complete_rollout' | 'rollback';

export function transitionDeliveryRecord(
  record: DeliveryRecord,
  action: DeliveryAction,
  actorName: string,
  timestampLabel: string,
): DeliveryRecord {
  if (action === 'approve' && record.overallStatus === 'pending_approval') {
    return {
      ...record,
      overallStatus: 'pulling',
      controlPlane: {
        ...record.controlPlane,
        approver: actorName,
        approvalStatus: 'approved',
        signature: 'Ed25519 已签',
        issuedAt: timestampLabel,
      },
      complianceGate: {
        ...record.complianceGate,
        passed: true,
        policyDecision: 'allow',
        checkedAt: timestampLabel,
      },
      executionPlane: {
        ...record.executionPlane,
        status: 'pulling',
        progressPct: 45,
        pulledAt: timestampLabel,
      },
      auditTimeline: [
        {
          id: `tl-${Date.now()}`,
          time: timestampLabel,
          stage: 'execution_plane',
          summary: `${record.executionPlane.planeId} 已开始单向拉取已签名意图`,
          actor: record.executionPlane.planeId,
          status: 'active',
        },
        {
          id: `tl-${Date.now() - 1}`,
          time: timestampLabel,
          stage: 'control_plane',
          summary: `${actorName} 审批通过并签发跨境交付意图`,
          actor: actorName,
          status: 'done',
        },
        ...record.auditTimeline,
      ],
    };
  }

  if (
    action === 'advance_pull' &&
    (record.overallStatus === 'intent_issued' || record.overallStatus === 'pulling')
  ) {
    return {
      ...record,
      overallStatus: 'rolling_out',
      executionPlane: {
        ...record.executionPlane,
        status: 'applying',
        progressPct: 80,
        pulledAt: timestampLabel,
      },
      managedCluster: {
        ...record.managedCluster,
        readyPods:
          record.intentKind === 'uninstall'
            ? 0
            : Math.max(1, record.managedCluster.desiredPods - 1),
        reportedAt: timestampLabel,
      },
      auditTimeline: [
        {
          id: `tl-${Date.now()}`,
          time: timestampLabel,
          stage: 'managed_cluster',
          summary: `${record.managedCluster.clusterName} 正在执行集群变更`,
          actor: record.executionPlane.planeId,
          status: 'active',
        },
        ...record.auditTimeline,
      ],
    };
  }

  if (
    action === 'complete_rollout' &&
    (record.overallStatus === 'rolling_out' || record.overallStatus === 'pulling')
  ) {
    const finalReady = record.intentKind === 'uninstall' ? 0 : record.managedCluster.desiredPods;
    return {
      ...record,
      overallStatus: 'synced',
      executionPlane: {
        ...record.executionPlane,
        status: 'synced',
        progressPct: 100,
      },
      managedCluster: {
        ...record.managedCluster,
        readyPods: finalReady,
        driftStatus: 'none',
        reportedAt: timestampLabel,
      },
      resources: record.resources.map((res) => ({
        ...res,
        status: 'healthy',
        statusLabel: record.intentKind === 'uninstall' ? '已安全清理' : '运行正常',
        replicas:
          res.kind === 'Deployment' || res.kind === 'StatefulSet'
            ? `${finalReady}/${finalReady} Ready`
            : res.replicas,
      })),
      auditTimeline: [
        {
          id: `tl-${Date.now()}`,
          time: timestampLabel,
          stage: 'managed_cluster',
          summary:
            record.intentKind === 'uninstall'
              ? '纳管集群已确认清理全部工作负载（0/0 Ready）'
              : `纳管集群状态已一致 (${finalReady}/${finalReady} Ready · 无漂移)`,
          actor: record.executionPlane.planeId,
          status: 'done',
        },
        ...record.auditTimeline,
      ],
    };
  }

  if (action === 'rollback') {
    return {
      ...record,
      overallStatus: 'synced',
      version: record.previousVersion,
      controlPlane: {
        ...record.controlPlane,
        version: record.previousVersion,
        approver: actorName,
        approvalStatus: 'approved',
        issuedAt: timestampLabel,
      },
      executionPlane: {
        ...record.executionPlane,
        status: 'synced',
        progressPct: 100,
        pulledAt: timestampLabel,
      },
      managedCluster: {
        ...record.managedCluster,
        readyPods: record.managedCluster.desiredPods,
        driftStatus: 'none',
        reportedAt: timestampLabel,
      },
      auditTimeline: [
        {
          id: `tl-${Date.now()}`,
          time: timestampLabel,
          stage: 'managed_cluster',
          summary: `${actorName} 已触发安全回滚至基线版本 ${record.previousVersion}`,
          actor: actorName,
          status: 'done',
        },
        ...record.auditTimeline,
      ],
    };
  }

  return record;
}
