// Shapes of the /internal API answers the console reads. Only the fields the
// console uses are listed; the server may send more.

export interface DeviceSummary {
  total: number;
  states: Record<string, number>;
}

export interface Device {
  device_id: string;
  hostname: string;
  os_family: string;
  os_build?: string;
  agent_version?: string;
  state: string;
  connected: boolean;
  last_seen_at?: string;
  first_seen_at?: string;
}

export interface DeviceDetail extends Device {
  agent_enrolled_at?: string;
  certificate_expires_at?: string;
  patch?: {
    pending_reboot?: boolean;
    pending_reboot_kbs?: string[] | null;
    last_patch_scan_at?: string;
    last_patch_scan_status?: string;
    last_cab_scan_reason?: string;
  };
  antivirus?: { name: string; enabled: boolean; up_to_date: boolean }[];
  third_party_software?: { name: string; installed_version: string; target_version: string; state: string }[];
}

export interface ComplianceDevice {
  device_id: string;
  installed_count: number;
  missing_count: number;
  missing_critical: number;
  missing_kev: number;
}

export interface MissingPatch {
  kb: string;
  title: string;
  classification?: string;
  severity: string;
  has_kev: boolean;
  state: string;
  missing_since?: string;
  sla_due_at?: string;
  deployable: boolean;
  not_deployable_reason?: string;
}

export interface MissingPatches {
  last_scan_at?: string;
  missing: MissingPatch[] | null;
}

export interface LinuxDevice {
  device_id: string;
  hostname: string;
  os: string;
  updates_reported_at?: string;
  pending: number;
  security: number;
  reboot_pending: boolean;
  state: string;
  active_deployment: boolean;
}

export interface LinuxUpdate {
  package: string;
  installed_version?: string;
  available_version: string;
  source?: string;
  security: boolean;
}

export interface LinuxUpdates {
  device: LinuxDevice;
  updates: LinuxUpdate[] | null;
}

export interface Finding {
  cve: string;
  source: string;
  severity: string;
  cvss?: number | null;
  kev: boolean;
  affected_product?: string;
  status: string;
  risk_score?: number;
  remediation_kb?: string;
}

export interface DeviceVulns {
  open: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  unrated: number;
  kev: number;
  accepted: number;
  computed_at?: string;
  findings: Finding[] | null;
}

// A DEX row is a table row without its NULL columns: any field may be absent.
export type DexRow = Record<string, number | string | boolean | undefined>;

export interface DexDevice {
  latest: DexRow | null;
  health: DexRow | null;
  app_faults?: DexRow[];
  metrics?: DexRow[];
}

export interface SoftwarePackage {
  package_id: string;
  name: string;
  version: string;
  installer_type: string;
  platform: string;
  catalog_id?: string;
}

export interface Simulation {
  passed?: boolean;
  summary?: string;
  would_run?: string;
  checks?: { name: string; detail: string; passed: boolean }[];
}

export interface CommandResult {
  command_id: string;
  device_id: string;
  type: string;
  status: string;
  payload?: Record<string, unknown> | null;
  result?: { reason?: string; detail?: string; exit_code?: number; reboot_required?: boolean; simulation?: Simulation | null } | null;
  issued_at?: string;
  completed_at?: string;
}

// One row of GET /internal/actions (no command_id): the recent commands.
export interface RecentCommand {
  command_id: string;
  device_id: string;
  hostname: string;
  type: string;
  status: string;
  reason?: string;
  issued_by?: string;
  issued_at: string;
  completed_at?: string;
}

// What every "send a command" call answers.
export interface Dispatched {
  results?: { device_id: string; command_id?: string; status: string; error?: string }[];
}
