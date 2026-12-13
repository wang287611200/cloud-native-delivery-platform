export type PlatformRole = 'platform_admin' | 'auditor' | 'standard_user';

export type PersonaId =
  | 'platform_admin'
  | 'auditor'
  | 'team_admin'
  | 'team_member'
  | 'external_guest';

export type TeamMemberRole = 'team_admin' | 'team_member';

export type AppMemberRole = 'app_owner' | 'app_developer' | 'external_guest';

export type ApplicationLifecycleStatus =
  | 'draft'
  | 'developing'
  | 'active'
  | 'frozen'
  | 'decommissioned';

export type ComponentCatalogLifecycleStatus =
  | 'evaluating'
  | 'certified_available'
  | 'deprecated'
  | 'retired';

export type ArtifactVersionLifecycleStatus = 'candidate' | 'certified' | 'revoked' | 'eol';

export type DeliveryIntentKind = 'release' | 'routine_change' | 'uninstall' | 'reconcile';

export type DataProvenanceKind = 'control_plane_config' | 'workflow_generated' | 'plane_reported';

export interface PlatformUserRecord {
  id: string;
  name: string;
  email: string;
  department: string;
  platformRole: PlatformRole;
  authSource: 'SSO OIDC' | '本地创建';
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface BuildBaseImageRecord {
  id: string;
  name: string;
  registryRef: string;
  osFamily: string;
  highCveCount: number;
  status: 'approved' | 'deprecated';
  maintainedBy: string;
  updatedAt: string;
}

export interface SigningKeyRecord {
  id: string;
  alias: string;
  algorithm: 'Ed25519';
  fingerprint: string;
  status: 'active' | 'rotated';
  createdAt: string;
  expiresAt: string;
}

export interface CurrentUserContext {
  id: string;
  personaId: PersonaId;
  name: string;
  title: string;
  avatarText: string;
  platformRole: PlatformRole;
  teamRole: TeamMemberRole | null;
  appRoles: Record<string, AppMemberRole>;
  authorizedGuestAppIds: string[];
  activeTeamId: string;
  activeRegionId: string;
  themeMode: 'light' | 'dark';
}

export interface RegionPlane {
  id: string;
  name: string;
  locationLabel: string;
  isCrossBorder: boolean;
  status: 'online' | 'delayed' | 'offline' | 'pending_connect';
  heartbeatLatencySec: number;
  pullIntervalSec: number;
  queueDepth: number;
  managedClusterCount: number;
  lastHeartbeatAt: string;
  certExpiresInDays: number;
  certRotatedAt?: string;
  agentVersion: string;
  bootstrapTokenMask?: string;
}

export interface HandshakeStep {
  title: string;
  status: 'finish' | 'process' | 'wait' | 'error';
  timestamp?: string;
  detail: string;
}

export interface ManagedCluster {
  id: string;
  name: string;
  regionPlaneId: string;
  teamId: string;
  k8sVersion: string;
  providerLabel: string;
  apiServerEndpoint: string;
  onboardStatus: 'managed' | 'handshaking' | 'pending_approval' | 'failed';
  cpuUsagePct: number;
  memUsagePct: number;
  totalCpuCores: number;
  totalMemGiB: number;
  nodeCount: number;
  readyNodeCount: number;
  hasGrafanaLgtm: boolean;
  grafanaBaseUrl?: string;
  createdBy: string;
  createdAt: string;
  handshakeSteps: HandshakeStep[];
}

export type EnvironmentTier = 'dev' | 'staging' | 'prod';

export interface NamespaceQuotaSpec {
  cpuLimitCores: number;
  memoryLimitGiB: number;
  defaultContainerCpu: string;
  defaultContainerMemory: string;
}

export interface EnvironmentRecord {
  id: string;
  identifier: string;
  displayName: string;
  tier: EnvironmentTier;
  teamId: string;
  clusterId: string;
  regionPlaneId: string;
  isCrossBorder: boolean;
  description: string;
  quota: NamespaceQuotaSpec;
}

export type DeliveryStatus =
  | 'pending_approval'
  | 'intent_issued'
  | 'pulling'
  | 'rolling_out'
  | 'synced'
  | 'blocked'
  | 'drifted';

export interface K8sResourceItem {
  id: string;
  kind: 'Deployment' | 'StatefulSet' | 'Service' | 'ConfigMap' | 'Ingress';
  name: string;
  namespace: string;
  replicas: string;
  desiredReplicasCount?: number;
  version: string;
  status: 'healthy' | 'updating' | 'warning' | 'error';
  statusLabel: string;
  driftDiff?: string;
  events: string[];
}

export interface DeliveryTimelineStep {
  id: string;
  time: string;
  stage: 'control_plane' | 'compliance_gate' | 'execution_plane' | 'managed_cluster';
  summary: string;
  actor: string;
  status: 'done' | 'active' | 'warning' | 'error';
}

export interface RolloutBatchPlan {
  batchIndex: number;
  label: string;
  envIdentifier: string;
  canaryPct: number;
  observationMin: number;
  status: 'completed' | 'active' | 'pending' | 'paused';
}

export interface DeliveryRecord {
  id: string;
  intentKind: DeliveryIntentKind;
  assetType: 'app' | 'component';
  assetId: string;
  assetName: string;
  teamId: string;
  version: string;
  previousVersion: string;
  envIdentifier: string;
  clusterId: string;
  clusterName: string;
  regionPlaneId: string;
  isCrossBorder: boolean;
  overallStatus: DeliveryStatus;
  emergencyExemptionReason?: string;
  rolloutBatches?: RolloutBatchPlan[];
  controlPlane: {
    version: string;
    digest: string;
    approver: string;
    approvalStatus: 'approved' | 'pending' | 'rejected';
    signature: string;
    issuedAt: string;
  };
  complianceGate: {
    passed: boolean;
    sbomStatus: string;
    highCveCount: number;
    policyDecision: 'allow' | 'pending' | 'block';
    checkedAt: string;
  };
  executionPlane: {
    planeId: string;
    pullLatencySec: number;
    progressPct: number;
    status: 'waiting' | 'pulling' | 'applying' | 'synced' | 'failed';
    pulledAt: string;
  };
  managedCluster: {
    clusterName: string;
    namespace: string;
    readyPods: number;
    desiredPods: number;
    driftStatus: 'none' | 'drifted';
    reportedAt: string;
  };
  auditTimeline: DeliveryTimelineStep[];
  resources: K8sResourceItem[];
}

export interface BuildRunRecord {
  id: string;
  assetType: 'app' | 'component';
  assetId: string;
  assetName: string;
  version: string;
  commitSha: string;
  branch: string;
  baseImageRef?: string;
  signingKeyAlias?: string;
  triggeredBy: string;
  startedAt: string;
  durationSec: number;
  status: 'success' | 'running' | 'failed';
  sbomPassed: boolean;
  highCveCount: number;
  stages: {
    name: string;
    status: 'finish' | 'process' | 'wait' | 'error';
    duration: string;
  }[];
  logs: string[];
}

export interface SignedArtifactRecord {
  id: string;
  assetType: 'app' | 'component';
  assetId: string;
  assetName: string;
  version: string;
  upstreamBaseline?: string;
  digest: string;
  signature: string;
  sbomPassed: boolean;
  highCveCount: number;
  lifecycleStatus: ArtifactVersionLifecycleStatus;
  revokeReason?: string;
  signedAt: string;
  signedBy: string;
}

export interface EnvConfigOverride {
  envIdentifier: string;
  replicas: number;
  configValuesYaml: string;
  secretRefs: {
    key: string;
    referenceUri: string;
    description: string;
  }[];
  updatedAt: string;
  updatedBy: string;
}

export interface DeploymentTargetRecord {
  id: string;
  appId: string;
  envIdentifier: string;
  clusterId: string;
  regionPlaneId: string;
  isCrossBorder: boolean;
  config: EnvConfigOverride;
}

export interface AppMemberRecord {
  id: string;
  userName: string;
  department: string;
  role: AppMemberRole;
  joinedVia: 'creator' | 'invited' | 'applied' | 'guest_invite';
  expiresAt?: string;
  revoked?: boolean;
}

export interface ApplicationRecord {
  id: string;
  name: string;
  description: string;
  teamId: string;
  ownerName: string;
  repoUrl: string;
  language: string;
  baseImageId?: string;
  latestVersion: string;
  lifecycleStatus: ApplicationLifecycleStatus;
  freezeReason?: string;
  members: AppMemberRecord[];
  builds: BuildRunRecord[];
  envIdentifiers: string[];
  envConfigs: Record<string, EnvConfigOverride>;
}

export interface ComponentClusterDeployment {
  clusterId: string;
  clusterName: string;
  regionPlaneId: string;
  namespace: string;
  version: string;
  status: DeliveryStatus;
  updatedAt: string;
}

export interface OpenSourceComponentRecord {
  id: string;
  name: string;
  displayName: string;
  category: '可观测性' | '安全治理' | '流量网关' | '存储引擎';
  catalogStatus: ComponentCatalogLifecycleStatus;
  replacementHint?: string;
  upstreamRepo: string;
  upstreamVersion: string;
  internalVersion: string;
  baseImageId?: string;
  description: string;
  sbomPassed: boolean;
  highCveCount: number;
  patchNotes: string[];
  builds: BuildRunRecord[];
  versions: {
    version: string;
    upstreamBaseline: string;
    digest: string;
    signedAt: string;
    cveSummary: string;
    status: ArtifactVersionLifecycleStatus;
    revokeReason?: string;
  }[];
  deployments: ComponentClusterDeployment[];
}

export interface DriftRecord {
  id: string;
  assetType: 'app' | 'component';
  assetId: string;
  assetName: string;
  clusterId: string;
  clusterName: string;
  regionPlaneId: string;
  namespace: string;
  resourceKind: string;
  resourceName: string;
  detectedAt: string;
  severity: 'high' | 'medium';
  status: 'drifted' | 'reconciling' | 'resolved';
  summary: string;
  expectedYaml: string;
  actualYaml: string;
}

export interface CompliancePolicyRule {
  id: string;
  name: string;
  regionScope: 'domestic' | 'cross_border' | 'all';
  envTier: EnvironmentTier | 'all';
  requireSbom: boolean;
  maxHighCve: number;
  requireEd25519Signature: boolean;
  requiredApprovals: number;
  enabled: boolean;
}

export interface FreezeWindowRule {
  id: string;
  name: string;
  regionPlaneIds: string[];
  envIdentifiers: string[];
  startAt: string;
  endAt: string;
  allowEmergencyHotfix: boolean;
  active: boolean;
  reason: string;
}

export interface NotificationSubscription {
  id: string;
  name: string;
  channel: '飞书机器人' | '企业微信' | '钉钉机器人' | 'Webhook';
  endpointMask: string;
  events: string[];
  enabled: boolean;
}

export interface TeamMemberItem {
  id: string;
  name: string;
  email: string;
  role: TeamMemberRole;
  joinedVia: '创建人' | '指派' | '受邀加入' | '申请加入';
  appsSummary: string;
  joinedAt: string;
}

export interface TeamJoinRequest {
  id: string;
  teamId: string;
  applicantName: string;
  department: string;
  reason: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface TeamRecord {
  id: string;
  name: string;
  code: string;
  description: string;
  createdBy: string;
  members: TeamMemberItem[];
  joinRequests: TeamJoinRequest[];
}

export interface ApprovalRecord {
  id: string;
  type:
    | 'cross_border_delivery'
    | 'cluster_onboard'
    | 'team_join'
    | 'app_decommission'
    | 'emergency_hotfix';
  title: string;
  teamId: string;
  applicant: string;
  submittedAt: string;
  targetSummary: string;
  complianceSummary: string;
  relatedId: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  regionBoundary: '国内控制面' | '跨境 · 国内 -> ap-sg-plane' | '跨境 · 国内 -> eu-fra-plane';
  isCrossBorder: boolean;
  teamId: string;
  actorName: string;
  actorRoleLabel: string;
  eventType:
    | '应用交付'
    | '组件交付'
    | '日常变更'
    | '漂移纠偏'
    | '安全召回'
    | '生命周期'
    | '集群纳管'
    | '环境绑定'
    | '基线变更'
    | '权限变更';
  assetSummary: string;
  evidenceStatus: 'verified' | 'awaiting_receipt' | 'blocked';
  evidenceChain: {
    approvalRecord: string;
    intentHash: string;
    pullReceipt: string;
    clusterDiffSummary: string;
  };
}

export interface PortalStateSnapshot {
  isBlankOnboardingMode: boolean;
  currentUser: CurrentUserContext;
  platformUsers: PlatformUserRecord[];
  baseImages: BuildBaseImageRecord[];
  signingKeys: SigningKeyRecord[];
  deploymentTargets: DeploymentTargetRecord[];
  regionPlanes: RegionPlane[];
  clusters: ManagedCluster[];
  environments: EnvironmentRecord[];
  deliveries: DeliveryRecord[];
  applications: ApplicationRecord[];
  components: OpenSourceComponentRecord[];
  artifacts: SignedArtifactRecord[];
  drifts: DriftRecord[];
  policies: CompliancePolicyRule[];
  freezeWindows: FreezeWindowRule[];
  notifications: NotificationSubscription[];
  teams: TeamRecord[];
  approvals: ApprovalRecord[];
  auditLogs: AuditLogEntry[];
}
