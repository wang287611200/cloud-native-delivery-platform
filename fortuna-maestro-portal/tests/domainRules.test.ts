import { describe, expect, it } from 'vitest';
import routes from '../config/routes';
import {
  checkDeliveryComplianceBlock,
  computeAccess,
  evaluateAppDecommissionPreflight,
  evaluateClusterOffboardPreflight,
  getClusterBindingMode,
  isGuestExpired,
  transitionDeliveryRecord,
  validateEnvClusterBinding,
  validateRegionalSecretReference,
} from '@/services/domainRules';
import {
  createBlankOnboardingState,
  INITIAL_APPLICATIONS,
  INITIAL_CLUSTERS,
  INITIAL_COMPONENTS,
  INITIAL_DELIVERIES,
  INITIAL_ENVIRONMENTS,
  INITIAL_FREEZE_WINDOWS,
  PERSONA_PRESETS,
} from '@/services/mockSeedData';

describe('RBAC & Multi-Role Access Boundaries', () => {
  it('locks auditor into strict read-only global audit mode', () => {
    const perms = computeAccess(PERSONA_PRESETS.auditor);
    expect(perms.isAuditor).toBe(true);
    expect(perms.isReadOnlyGlobal).toBe(true);
    expect(perms.canViewAudit).toBe(true);
    expect(perms.canViewPolicies).toBe(true);
    expect(perms.canExportAudit).toBe(true);
    expect(perms.canManageTeam).toBe(false);
    expect(perms.canManageInfra).toBe(false);
    expect(perms.canManageComponents).toBe(false);
    expect(perms.canManagePolicies).toBe(false);
    expect(perms.canRevokeArtifacts).toBe(false);
    expect(perms.canApproveRequests).toBe(false);
    expect(perms.canViewUsers).toBe(true);
    expect(perms.canManageUsers).toBe(false);
    expect(perms.canViewBaselines).toBe(true);
    expect(perms.canManageBaselines).toBe(false);
    expect(perms.canMutateApp('app-order')).toBe(false);
  });

  it('isolates external guest strictly to Delivery Center AppDelivery without write access', () => {
    const perms = computeAccess(PERSONA_PRESETS.external_guest);
    expect(perms.isExternalGuest).toBe(true);
    expect(perms.canViewDeliveryCenter).toBe(true);
    expect(perms.canViewAppDelivery).toBe(true);
    expect(perms.canViewBuildCenter).toBe(false);
    expect(perms.canViewOverview).toBe(false);
    expect(perms.canViewComponents).toBe(false);
    expect(perms.canViewInfra).toBe(false);
    expect(perms.canViewGovernance).toBe(false);
    expect(perms.canViewAudit).toBe(false);
    expect(perms.canMutateApp('app-order')).toBe(false);
    expect(perms.canManageAppMembers('app-order')).toBe(false);
  });

  it('grants team admin infrastructure, policy, and team autonomy management rights', () => {
    const perms = computeAccess(PERSONA_PRESETS.team_admin);
    expect(perms.canManageTeam).toBe(true);
    expect(perms.canManageInfra).toBe(true);
    expect(perms.canManagePolicies).toBe(true);
    expect(perms.canApproveRequests).toBe(true);
    expect(perms.canMutateApp('app-order')).toBe(true);
    expect(perms.canManageAppMembers('app-order')).toBe(true);
    expect(perms.canViewUsers).toBe(false);
    expect(perms.canManageUsers).toBe(false);
    expect(perms.canViewBaselines).toBe(true);
    expect(perms.canManageBaselines).toBe(true);
  });

  it('prevents regular team members from managing platform users or build baselines', () => {
    const perms = computeAccess(PERSONA_PRESETS.team_member);
    expect(perms.canViewUsers).toBe(false);
    expect(perms.canManageUsers).toBe(false);
    expect(perms.canViewBaselines).toBe(true);
    expect(perms.canManageBaselines).toBe(false);
  });

  it('grants platform admin exclusive user management and build baseline management rights', () => {
    const perms = computeAccess(PERSONA_PRESETS.platform_admin);
    expect(perms.canViewUsers).toBe(true);
    expect(perms.canManageUsers).toBe(true);
    expect(perms.canViewBaselines).toBe(true);
    expect(perms.canManageBaselines).toBe(true);
  });

  it('produces an empty 0->1 cold-start workspace while preserving platform users and active team', () => {
    const blank = createBlankOnboardingState(PERSONA_PRESETS.platform_admin);
    expect(blank.isBlankOnboardingMode).toBe(true);
    expect(blank.regionPlanes).toHaveLength(0);
    expect(blank.clusters).toHaveLength(0);
    expect(blank.environments).toHaveLength(0);
    expect(blank.applications).toHaveLength(0);
    expect(blank.components).toHaveLength(0);
    expect(blank.deliveries).toHaveLength(0);
    expect(blank.deploymentTargets).toHaveLength(0);
    expect(blank.baseImages).toHaveLength(0);
    expect(blank.signingKeys).toHaveLength(0);
    expect(blank.platformUsers.length).toBeGreaterThan(0);
  });
});

describe('Environment-to-Cluster 1:1 / N:1 Namespace Binding & Quota Validation', () => {
  it('identifies 1:1 exclusive vs N:1 shared clusters accurately', () => {
    const exclusive = getClusterBindingMode('cls-sg-prod-01', INITIAL_ENVIRONMENTS);
    expect(exclusive.mode).toBe('one_to_one');
    expect(exclusive.boundEnvs).toHaveLength(1);

    const shared = getClusterBindingMode('cls-cn-shared-01', INITIAL_ENVIRONMENTS);
    expect(shared.mode).toBe('many_to_one');
    expect(shared.boundEnvs.map((e) => e.identifier)).toEqual(['dev-cn', 'staging-cn', 'qa-cn']);
  });

  it('rejects duplicate Namespace binding on the same cluster', () => {
    const result = validateEnvClusterBinding(
      { identifier: 'dev-cn', clusterId: 'cls-cn-shared-01' },
      INITIAL_ENVIRONMENTS,
      INITIAL_CLUSTERS,
    );
    expect(result.valid).toBe(false);
    expect(result.error).toContain('同名 Namespace');
  });

  it('rejects N:1 Namespace quota exceeding cluster total CPU/Memory capacity', () => {
    const result = validateEnvClusterBinding(
      {
        identifier: 'perf-cn',
        clusterId: 'cls-cn-shared-01',
        cpuLimitCores: 32, // existing 16+20+12 = 48C, total cluster = 64C -> 80C > 64C
        memoryLimitGiB: 64,
      },
      INITIAL_ENVIRONMENTS,
      INITIAL_CLUSTERS,
    );
    expect(result.valid).toBe(false);
    expect(result.error).toContain('超过集群');
  });

  it('rejects binding to a cluster that has not finished onboarding handshake', () => {
    const result = validateEnvClusterBinding(
      { identifier: 'uat-eu', clusterId: 'cls-eu-fra-02' },
      INITIAL_ENVIRONMENTS,
      INITIAL_CLUSTERS,
    );
    expect(result.valid).toBe(false);
    expect(result.error).toContain('尚未完成纳管握手');
  });

  it('allows N:1 shared binding with distinct valid DNS-1123 Namespace within quota', () => {
    const result = validateEnvClusterBinding(
      {
        identifier: 'uat-sg',
        clusterId: 'cls-sg-shared',
        cpuLimitCores: 12,
        memoryLimitGiB: 48,
      },
      INITIAL_ENVIRONMENTS,
      INITIAL_CLUSTERS,
    );
    expect(result.valid).toBe(true);
    expect(result.resultingMode).toBe('many_to_one');
    expect(result.sharedEnvCount).toBe(2);
  });
});

describe('v2 Cross-Border Secret Ref, Lifecycle Preflight & Compliance Blocks', () => {
  it('blocks plaintext secrets and accepts regional kms:// / ext-secret:// / vault:// URIs', () => {
    expect(validateRegionalSecretReference('MyPlaintextPassword123!').valid).toBe(false);
    expect(validateRegionalSecretReference('kms://ap-southeast-1/trade/db-pass').valid).toBe(true);
    expect(validateRegionalSecretReference('ext-secret://prod-sg/tls-cert').valid).toBe(true);
  });

  it('blocks application decommission while cross-region workloads are still running', () => {
    const orderApp = INITIAL_APPLICATIONS[0];
    const preflight = evaluateAppDecommissionPreflight(orderApp, INITIAL_DELIVERIES);
    expect(preflight.canDecommissionImmediately).toBe(false);
    expect(preflight.activeDeployments.length).toBeGreaterThan(0);
    expect(preflight.activeGuestCount).toBe(2);
  });

  it('blocks cluster offboarding when environments, apps, or components are still attached', () => {
    const check = evaluateClusterOffboardPreflight(
      'cls-sg-prod-01',
      INITIAL_ENVIRONMENTS,
      INITIAL_COMPONENTS,
      INITIAL_DELIVERIES,
    );
    expect(check.canOffboard).toBe(false);
    expect(check.boundEnvs).toContain('prod-sg');
    expect(check.installedComponents.length).toBeGreaterThan(0);
  });

  it('blocks revoked CVE artifacts unconditionally and enforces freeze window / emergency exemption', () => {
    const revokedBlock = checkDeliveryComplianceBlock({
      artifactStatus: 'revoked',
      envIdentifier: 'prod-sg',
      regionPlaneId: 'ap-sg-plane',
      freezeWindows: INITIAL_FREEZE_WINDOWS,
      hasEmergencyExemption: true,
    });
    expect(revokedBlock.blocked).toBe(true);
    expect(revokedBlock.allowEmergencyExemption).toBe(false);

    const activeWindows = INITIAL_FREEZE_WINDOWS.map((w) =>
      w.id === 'FRZ-01' ? { ...w, active: true } : w,
    );
    const freezeBlock = checkDeliveryComplianceBlock({
      artifactStatus: 'certified',
      envIdentifier: 'prod-eu',
      regionPlaneId: 'eu-fra-plane',
      freezeWindows: activeWindows,
      hasEmergencyExemption: false,
    });
    expect(freezeBlock.blocked).toBe(true);
    expect(freezeBlock.allowEmergencyExemption).toBe(true);

    const exempted = checkDeliveryComplianceBlock({
      artifactStatus: 'certified',
      envIdentifier: 'prod-eu',
      regionPlaneId: 'eu-fra-plane',
      freezeWindows: activeWindows,
      hasEmergencyExemption: true,
    });
    expect(exempted.blocked).toBe(false);

    const strictNoHotfixWindows = INITIAL_FREEZE_WINDOWS.map((w) =>
      w.id === 'FRZ-01' ? { ...w, active: true, allowEmergencyHotfix: false } : w,
    );
    const strictBlocked = checkDeliveryComplianceBlock({
      artifactStatus: 'certified',
      envIdentifier: 'prod-eu',
      regionPlaneId: 'eu-fra-plane',
      freezeWindows: strictNoHotfixWindows,
      hasEmergencyExemption: true,
    });
    expect(strictBlocked.blocked).toBe(true);
    expect(strictBlocked.allowEmergencyExemption).toBe(false);
  });

  it('detects expired external guest access accurately', () => {
    expect(isGuestExpired('2026-12-01', '2026-12-13')).toBe(true);
    expect(isGuestExpired('2027-01-15', '2026-12-13')).toBe(false);
  });
});

describe('Three-Tier Cross-Border Delivery State Machine', () => {
  it('transitions pending cross-border delivery through approve -> complete_rollout -> rollback', () => {
    const pending = INITIAL_DELIVERIES.find((d) => d.id === 'DEL-9041');
    expect(pending).toBeDefined();
    if (!pending) return;

    const approved = transitionDeliveryRecord(pending, 'approve', '林总工', '02:40:00');
    expect(approved.overallStatus).toBe('pulling');
    expect(approved.controlPlane.approvalStatus).toBe('approved');
    expect(approved.complianceGate.policyDecision).toBe('allow');

    const synced = transitionDeliveryRecord(approved, 'complete_rollout', '林总工', '02:41:00');
    expect(synced.overallStatus).toBe('synced');
    expect(synced.managedCluster.readyPods).toBe(synced.managedCluster.desiredPods);
    expect(synced.managedCluster.driftStatus).toBe('none');

    const rolledBack = transitionDeliveryRecord(synced, 'rollback', '王工', '02:45:00');
    expect(rolledBack.version).toBe(pending.previousVersion);
    expect(rolledBack.overallStatus).toBe('synced');
  });
});

describe('Sidebar Menu 4-Character Chinese Naming Invariant (v3: 5 Groups + 18 Items)', () => {
  it('enforces strictly 4 Chinese characters on every sidebar group and menu item', () => {
    const fourCharZh = /^[\u4e00-\u9fa5]{4}$/;
    const namedEntries: string[] = [];

    for (const route of routes) {
      if ('name' in route && typeof route.name === 'string') {
        namedEntries.push(route.name);
      }
      if ('routes' in route && Array.isArray(route.routes)) {
        for (const child of route.routes) {
          if ('name' in child && typeof child.name === 'string') {
            namedEntries.push(child.name);
          }
        }
      }
    }

    expect(namedEntries.length).toBe(23); // 5 groups + 18 menu items (detail :id routes are hidden)
    for (const label of namedEntries) {
      expect(label).toMatch(fourCharZh);
    }
  });
});
