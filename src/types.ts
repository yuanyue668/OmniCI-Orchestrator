export type UserRole = 'admin' | 'developer' | 'guest' | string;

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem?: boolean;
}

export interface User {
  username: string;
  role: UserRole;
  email: string;
}

export interface UserAccount {
  id: string;
  username: string;
  role: UserRole;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  lastLogin?: string;
  mustResetPassword?: boolean; // Forced to reset password on next login
  customPermissions?: string[]; // Direct fine-grained permission override items
}

export interface BuildNode {
  id: string;
  name: string;
  status: 'idle' | 'busy' | 'offline';
  executorCount: number;
  currentTasks: string[]; // task run IDs currently executing
  ip: string;
  labels: string[];
  os: 'linux' | 'macos' | 'windows';
  usageCpu: number;
  usageMem: number;
  authType?: 'password' | 'ssh';
  username?: string;
  password?: string;
  sshKey?: string;
  sshPassphrase?: string;
  arch?: 'amd64' | 'arm64';
  connectionTested?: boolean;
  isLocked?: boolean;
}

export interface Component {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface TestTask {
  id: string;
  name: string;
  componentId: string;
  command: string;
  timeout: number; // in seconds
  averageDuration: number; // in seconds (for realistic simulation)
  description: string;
  createdAt: string;
  allowedNodeIds?: string[]; // list of node IDs where this task is allowed to execute
  dependencies?: string[];   // list of task IDs that must complete before this task can execute
}

export interface TaskGroup {
  id: string;
  name: string;
  description: string;
  taskIds: string[];
  createdAt: string;
  explicitTaskIds?: string[];
}

export interface LogLine {
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
}

export interface TaskRunDetail {
  id: string; // unique execution ID for this specific task run
  taskId: string;
  taskName: string;
  nodeId?: string;
  nodeName?: string;
  status: 'pending' | 'running' | 'success' | 'failed' | 'aborted';
  startTime?: string;
  endTime?: string;
  duration?: number; // actual duration in seconds
  progress: number; // 0 to 100
  logs: LogLine[];
}

export interface JobRun {
  id: string;
  runNumber: number;
  triggerType: 'manual' | 'automatic' | 'cron' | 'webhook';
  triggeredBy: string; // username or system
  status: 'pending' | 'running' | 'success' | 'failed' | 'aborted';
  targetType: 'single' | 'group';
  targetId: string; // taskId or groupId
  targetName: string;
  startTime: string;
  endTime?: string;
  duration?: number;
  progress: number;
  taskRuns: TaskRunDetail[];
}

export interface TestReportStats {
  totalRuns: number;
  successRuns: number;
  failedRuns: number;
  abortedRuns: number;
  avgDuration: number; // in seconds
  nodeUtilization: { [nodeId: string]: number }; // percentage
  componentStats: {
    [componentId: string]: {
      name: string;
      total: number;
      success: number;
      failed: number;
    }
  };
}

export interface EnvPackage {
  id: string;
  name: string;
  version: string;
  type: 'system' | 'runtime' | 'library' | 'custom_git';
  description: string;
  buildTime?: string; // Date or timestamp of build
  repoUrl?: string;
  branchName?: string;
  compileCommand?: string;
  installedNodeIds: string[]; // Nodes where it is installed
}

