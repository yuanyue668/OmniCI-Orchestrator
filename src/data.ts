import { Component, TestTask, TaskGroup, BuildNode, JobRun, TaskRunDetail, LogLine } from './types';

export const INITIAL_COMPONENTS: Component[] = [
  { id: 'c-auth', name: 'Authentication Service', description: 'User authentication, JWT tokens, OAuth, and session management', createdAt: '2026-06-01T08:00:00Z' },
  { id: 'c-api', name: 'Core API Gateway', description: 'Main Express REST API endpoints, middleware routing, and controller logic', createdAt: '2026-06-01T08:15:00Z' },
  { id: 'c-db', name: 'Database Connector', description: 'Prisma/Drizzle ORM layers, PostgreSQL query execution, and migration utilities', createdAt: '2026-06-02T09:00:00Z' },
  { id: 'c-frontend', name: 'React Frontend Portal', description: 'Vite React application, Tailwind CSS layout, and state management', createdAt: '2026-06-03T10:00:00Z' },
  { id: 'c-billing', name: 'Billing & Payments Gateway', description: 'Stripe integration, subscription billing, and invoicing microservice', createdAt: '2026-06-04T11:00:00Z' }
];

export const INITIAL_TASKS: TestTask[] = [
  // Authentication Service
  { id: 't-auth-unit', name: 'Auth Module Unit Tests', componentId: 'c-auth', command: 'npm run test:unit --workspace=auth', timeout: 60, averageDuration: 8, description: 'Runs unit tests for auth endpoints and helpers with Jest', createdAt: '2026-06-01T08:30:00Z', dependencies: ['t-auth-lint'], allowedNodeIds: ['n-master', 'n-worker-01'] },
  { id: 't-auth-lint', name: 'Auth Code Linting', componentId: 'c-auth', command: 'npm run lint --workspace=auth', timeout: 30, averageDuration: 4, description: 'Verify code formatting and ESLint rules in auth service', createdAt: '2026-06-01T08:35:00Z', dependencies: [], allowedNodeIds: ['n-master', 'n-worker-01', 'n-worker-02'] },
  { id: 't-auth-audit', name: 'Auth Security Audit', componentId: 'c-auth', command: 'npm audit --audit-level=high --workspace=auth', timeout: 120, averageDuration: 12, description: 'Scans auth npm dependencies for vulnerabilities', createdAt: '2026-06-01T08:40:00Z', dependencies: ['t-auth-lint'], allowedNodeIds: ['n-worker-01'] },

  // Core API Gateway
  { id: 't-api-unit', name: 'API Core Integration Tests', componentId: 'c-api', command: 'npm run test:integration --workspace=api', timeout: 180, averageDuration: 15, description: 'Verifies API endpoint route handlers and database mocking', createdAt: '2026-06-01T09:00:00Z', dependencies: ['t-auth-unit'], allowedNodeIds: ['n-worker-01', 'n-worker-02'] },
  { id: 't-api-stress', name: 'API Performance Benchmarks', componentId: 'c-api', command: 'autocannon -c 100 -d 5 http://localhost:8080/api/health', timeout: 90, averageDuration: 10, description: 'Performs light load testing on API gateway endpoints', createdAt: '2026-06-01T09:10:00Z', dependencies: ['t-api-unit'], allowedNodeIds: ['n-worker-01'] },

  // Database Connector
  { id: 't-db-migration', name: 'DB Migration Verification', componentId: 'c-db', command: 'npm run db:migrate:verify', timeout: 90, averageDuration: 6, description: 'Applies database schema migrations on fresh Postgres instance', createdAt: '2026-06-02T09:15:00Z', dependencies: [], allowedNodeIds: ['n-master', 'n-worker-01'] },
  { id: 't-db-seed', name: 'DB Seeding Speed Test', componentId: 'c-db', command: 'npm run db:seed:benchmark', timeout: 60, averageDuration: 5, description: 'Measures seeding times for 10k mock user records', createdAt: '2026-06-02T09:20:00Z', dependencies: ['t-db-migration'], allowedNodeIds: ['n-worker-01'] },

  // React Frontend Portal
  { id: 't-fe-unit', name: 'React Component Unit Tests', componentId: 'c-frontend', command: 'vitest run', timeout: 120, averageDuration: 10, description: 'Executes component level tests using Vitest and React Testing Library', createdAt: '2026-06-03T10:15:00Z', dependencies: [], allowedNodeIds: ['n-master', 'n-worker-01', 'n-worker-02'] },
  { id: 't-fe-build', name: 'Vite Production Build Compiler', componentId: 'c-frontend', command: 'npm run build', timeout: 180, averageDuration: 14, description: 'Compiles react application into static dist files', createdAt: '2026-06-03T10:20:00Z', dependencies: ['t-fe-unit'], allowedNodeIds: ['n-master', 'n-worker-01', 'n-worker-02'] },
  { id: 't-fe-e2e', name: 'Playwright E2E Core Flow', componentId: 'c-frontend', command: 'npx playwright test --project=chromium', timeout: 300, averageDuration: 25, description: 'Simulates browser interaction with login and user profile creation', createdAt: '2026-06-03T10:30:00Z', dependencies: ['t-fe-build'], allowedNodeIds: ['n-worker-02'] },

  // Billing Microservice
  { id: 't-bill-stripe', name: 'Stripe Webhook Event Mocking', componentId: 'c-billing', command: 'npm run test:webhook', timeout: 90, averageDuration: 9, description: 'Tests subscription activation and invoice creation triggers', createdAt: '2026-06-04T11:15:00Z', dependencies: [], allowedNodeIds: ['n-worker-01', 'n-worker-02'] }
];

export const INITIAL_GROUPS: TaskGroup[] = [
  {
    id: 'g-smoke',
    name: 'Core Smoke Test Suite',
    description: 'Fast, critical checks across all services to verify basic environment health.',
    taskIds: ['t-auth-lint', 't-db-migration', 't-fe-build'],
    createdAt: '2026-06-05T12:00:00Z'
  },
  {
    id: 'g-nightly',
    name: 'Nightly Regression Suite',
    description: 'Full regression suit running deep integration tests, heavy load testing and browser E2E simulations.',
    taskIds: ['t-auth-unit', 't-auth-audit', 't-api-unit', 't-api-stress', 't-fe-unit', 't-fe-e2e', 't-bill-stripe'],
    createdAt: '2026-06-05T12:10:00Z'
  },
  {
    id: 'g-sec-compliance',
    name: 'Security & Compliance Scan',
    description: 'Scans for open CVEs, credentials in code, and validates SSL handshakes and API CORS constraints.',
    taskIds: ['t-auth-audit', 't-auth-lint'],
    createdAt: '2026-06-06T15:00:00Z'
  }
];

export const INITIAL_NODES: BuildNode[] = [
  {
    id: 'n-master',
    name: 'Master Node (Controller)',
    status: 'idle',
    executorCount: 2,
    currentTasks: [],
    ip: '10.128.0.5',
    labels: ['master', 'linux', 'amd64', 'high-mem'],
    os: 'linux',
    usageCpu: 5,
    usageMem: 18
  },
  {
    id: 'n-worker-01',
    name: 'Linux Runner-01',
    status: 'idle',
    executorCount: 4,
    currentTasks: [],
    ip: '10.128.1.12',
    labels: ['worker', 'linux', 'amd64', 'docker-ready'],
    os: 'linux',
    usageCpu: 2,
    usageMem: 12
  },
  {
    id: 'n-worker-02',
    name: 'macOS Apple Silicon Runner',
    status: 'idle',
    executorCount: 2,
    currentTasks: [],
    ip: '10.128.1.15',
    labels: ['worker', 'macos', 'arm64', 'ios-sim'],
    os: 'macos',
    usageCpu: 1,
    usageMem: 8
  },
  {
    id: 'n-worker-03',
    name: 'Windows Runner-03',
    status: 'offline',
    executorCount: 2,
    currentTasks: [],
    ip: '10.128.1.22',
    labels: ['worker', 'windows', 'amd64', 'msbuild'],
    os: 'windows',
    usageCpu: 0,
    usageMem: 0
  }
];

// Helper to generate dynamic timestamp relative to current date
function relativeTime(hoursAgo: number, minutesAgo: number = 0, secondsAgo: number = 0): string {
  const d = new Date();
  d.setHours(d.getHours() - hoursAgo);
  d.setMinutes(d.getMinutes() - minutesAgo);
  d.setSeconds(d.getSeconds() - secondsAgo);
  return d.toISOString();
}

// Generate rich log mock data based on task configuration
export function generateLogsForTask(taskName: string, status: 'success' | 'failed', durationSec: number): LogLine[] {
  const logs: LogLine[] = [];
  const baseTime = new Date();
  const step = (offsetSec: number) => new Date(baseTime.getTime() - (durationSec - offsetSec) * 1000).toISOString();

  logs.push({ timestamp: step(0), level: 'info', message: `Initializing runner instance...` });
  logs.push({ timestamp: step(0.5), level: 'info', message: `Checking out repository to build workspace` });
  logs.push({ timestamp: step(1), level: 'info', message: `Selected Node: Linux Runner-01 (10.128.1.12)` });
  logs.push({ timestamp: step(1.5), level: 'info', message: `Docker Engine v24.0.7 active` });
  logs.push({ timestamp: step(2), level: 'info', message: `Pulling node:18-alpine docker image...` });
  logs.push({ timestamp: step(3.5), level: 'info', message: `Configuring environment variables` });
  logs.push({ timestamp: step(4), level: 'info', message: `Workspace path: /var/lib/ci/workspace/${taskName.toLowerCase().replace(/ /g, '-')}` });
  logs.push({ timestamp: step(4.5), level: 'info', message: `Restoring cache: npm-cache-linux-v1 (hit 84.2 MB)` });
  logs.push({ timestamp: step(5), level: 'info', message: `Executing build step: running test suite` });
  
  if (taskName.includes('Lint')) {
    logs.push({ timestamp: step(6), level: 'info', message: `Running ESLint on files...` });
    if (status === 'success') {
      logs.push({ timestamp: step(durationSec - 1), level: 'info', message: `✔ 48 source files checked. Zero linting violations.` });
    } else {
      logs.push({ timestamp: step(6.5), level: 'warn', message: `[ESLint] Prefer using 'const' over 'let' - src/auth/jwt.ts:24:5` });
      logs.push({ timestamp: step(7), level: 'error', message: `[ESLint] Error: 'api_key' is defined but never used - src/auth/jwt.ts:108:14 (no-unused-vars)` });
      logs.push({ timestamp: step(durationSec - 1), level: 'error', message: `✖ 1 linting error found. Compilation terminated.` });
    }
  } else if (taskName.includes('Build')) {
    logs.push({ timestamp: step(6), level: 'info', message: `vite v6.2.3 building for production...` });
    logs.push({ timestamp: step(8), level: 'info', message: `transforming (124) modules...` });
    if (status === 'success') {
      logs.push({ timestamp: step(durationSec - 2), level: 'info', message: `✓ built in 4.2s` });
      logs.push({ timestamp: step(durationSec - 1), level: 'info', message: `dist/assets/index-38fd2f3b.js  142.12 kB │ gzip: 44.50 kB` });
      logs.push({ timestamp: step(durationSec - 0.5), level: 'info', message: `dist/assets/index-aa84f1a2.css  28.90 kB  │ gzip: 8.10 kB` });
    } else {
      logs.push({ timestamp: step(8.5), level: 'error', message: `Error: Could not resolve './components/UnknownComponent' from src/App.tsx` });
      logs.push({ timestamp: step(durationSec - 1), level: 'error', message: `✖ vite build failed.` });
    }
  } else if (taskName.includes('Audit')) {
    logs.push({ timestamp: step(6), level: 'info', message: `npm audit --audit-level=high` });
    logs.push({ timestamp: step(8), level: 'info', message: `Scanning dependencies...` });
    if (status === 'success') {
      logs.push({ timestamp: step(durationSec - 1), level: 'info', message: `✔ npm audit found 0 vulnerabilities (including devDependencies)` });
    } else {
      logs.push({ timestamp: step(7.2), level: 'warn', message: `Moderate vulnerability: axios < 1.6.0 (ReDoS)` });
      logs.push({ timestamp: step(8.1), level: 'error', message: `CRITICAL vulnerability: cookie-signature <= 1.0.6 (Prototype Pollution)` });
      logs.push({ timestamp: step(durationSec - 1), level: 'error', message: `✖ Security check failed: 1 Critical vulnerability detected.` });
    }
  } else {
    // Normal unit/integration/E2E test logs
    logs.push({ timestamp: step(6), level: 'info', message: `Running test runner (Vitest/Jest)` });
    logs.push({ timestamp: step(6.5), level: 'info', message: `PASS  src/service.test.ts (1.8s)` });
    logs.push({ timestamp: step(7.2), level: 'info', message: `PASS  src/routes.test.ts (2.4s)` });
    
    if (status === 'success') {
      logs.push({ timestamp: step(durationSec - 2), level: 'info', message: `PASS  src/integration.test.ts (3.2s)` });
      logs.push({ timestamp: step(durationSec - 1.5), level: 'info', message: `Test Suites: 3 passed, 3 total` });
      logs.push({ timestamp: step(durationSec - 1), level: 'info', message: `Tests:       45 passed, 45 total` });
    } else {
      logs.push({ timestamp: step(8.1), level: 'error', message: `FAIL  src/integration.test.ts (4.8s)` });
      logs.push({ timestamp: step(8.3), level: 'error', message: `  ● Integration Flow > should connect and fetch record` });
      logs.push({ timestamp: step(8.5), level: 'error', message: `    AssertionError: expected '404 Not Found' to be '200 OK'` });
      logs.push({ timestamp: step(8.7), level: 'error', message: `      at src/integration.test.ts:32:18` });
      logs.push({ timestamp: step(durationSec - 1.5), level: 'info', message: `Test Suites: 1 failed, 2 passed, 3 total` });
      logs.push({ timestamp: step(durationSec - 1), level: 'info', message: `Tests:       1 failed, 41 passed, 42 total` });
    }
  }

  if (status === 'success') {
    logs.push({ timestamp: step(durationSec), level: 'info', message: `Job finalized. Success. Code: 0` });
  } else {
    logs.push({ timestamp: step(durationSec), level: 'error', message: `Job terminated abnormally. Failure. Code: 1` });
  }

  return logs;
}

// Generate complete list of initial historical job runs
export const INITIAL_JOB_RUNS: JobRun[] = [
  {
    id: 'run-1001',
    runNumber: 1001,
    triggerType: 'cron',
    triggeredBy: 'Nightly Scheduler',
    status: 'success',
    targetType: 'group',
    targetId: 'g-nightly',
    targetName: 'Nightly Regression Suite',
    startTime: relativeTime(24, 0), // 24 hours ago
    endTime: relativeTime(23, 58),
    duration: 120,
    progress: 100,
    taskRuns: [
      {
        id: 'tr-1001-1',
        taskId: 't-auth-unit',
        taskName: 'Auth Module Unit Tests',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'success',
        startTime: relativeTime(24, 0),
        endTime: relativeTime(23, 59, 52),
        duration: 8,
        progress: 100,
        logs: generateLogsForTask('Auth Module Unit Tests', 'success', 8)
      },
      {
        id: 'tr-1001-2',
        taskId: 't-auth-audit',
        taskName: 'Auth Security Audit',
        nodeId: 'n-worker-02',
        nodeName: 'macOS Apple Silicon Runner',
        status: 'success',
        startTime: relativeTime(24, 0),
        endTime: relativeTime(23, 59, 48),
        duration: 12,
        progress: 100,
        logs: generateLogsForTask('Auth Security Audit', 'success', 12)
      },
      {
        id: 'tr-1001-3',
        taskId: 't-api-unit',
        taskName: 'API Core Integration Tests',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'success',
        startTime: relativeTime(23, 59, 52),
        endTime: relativeTime(23, 59, 37),
        duration: 15,
        progress: 100,
        logs: generateLogsForTask('API Core Integration Tests', 'success', 15)
      },
      {
        id: 'tr-1001-4',
        taskId: 't-api-stress',
        taskName: 'API Performance Benchmarks',
        nodeId: 'n-master',
        nodeName: 'Master Node (Controller)',
        status: 'success',
        startTime: relativeTime(24, 0),
        endTime: relativeTime(23, 59, 50),
        duration: 10,
        progress: 100,
        logs: generateLogsForTask('API Performance Benchmarks', 'success', 10)
      },
      {
        id: 'tr-1001-5',
        taskId: 't-fe-unit',
        taskName: 'React Component Unit Tests',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'success',
        startTime: relativeTime(23, 59, 37),
        endTime: relativeTime(23, 59, 27),
        duration: 10,
        progress: 100,
        logs: generateLogsForTask('React Component Unit Tests', 'success', 10)
      },
      {
        id: 'tr-1001-6',
        taskId: 't-fe-e2e',
        taskName: 'Playwright E2E Core Flow',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'success',
        startTime: relativeTime(23, 59, 27),
        endTime: relativeTime(23, 59, 2),
        duration: 25,
        progress: 100,
        logs: generateLogsForTask('Playwright E2E Core Flow', 'success', 25)
      },
      {
        id: 'tr-1001-7',
        taskId: 't-bill-stripe',
        taskName: 'Stripe Webhook Event Mocking',
        nodeId: 'n-worker-02',
        nodeName: 'macOS Apple Silicon Runner',
        status: 'success',
        startTime: relativeTime(23, 59, 48),
        endTime: relativeTime(23, 59, 39),
        duration: 9,
        progress: 100,
        logs: generateLogsForTask('Stripe Webhook Event Mocking', 'success', 9)
      }
    ]
  },
  {
    id: 'run-1002',
    runNumber: 1002,
    triggeredBy: 'yuanyue1168@gmail.com',
    triggerType: 'manual',
    status: 'failed',
    targetType: 'single',
    targetId: 't-fe-build',
    targetName: 'Vite Production Build Compiler',
    startTime: relativeTime(18, 30),
    endTime: relativeTime(18, 29, 46),
    duration: 14,
    progress: 100,
    taskRuns: [
      {
        id: 'tr-1002-1',
        taskId: 't-fe-build',
        taskName: 'Vite Production Build Compiler',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'failed',
        startTime: relativeTime(18, 30),
        endTime: relativeTime(18, 29, 46),
        duration: 14,
        progress: 100,
        logs: generateLogsForTask('Vite Production Build Compiler', 'failed', 14)
      }
    ]
  },
  {
    id: 'run-1003',
    runNumber: 1003,
    triggeredBy: 'Webhook: Github Push',
    triggerType: 'webhook',
    status: 'success',
    targetType: 'group',
    targetId: 'g-smoke',
    targetName: 'Core Smoke Test Suite',
    startTime: relativeTime(12, 0),
    endTime: relativeTime(11, 59, 42),
    duration: 18,
    progress: 100,
    taskRuns: [
      {
        id: 'tr-1003-1',
        taskId: 't-auth-lint',
        taskName: 'Auth Code Linting',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'success',
        startTime: relativeTime(12, 0),
        endTime: relativeTime(11, 59, 56),
        duration: 4,
        progress: 100,
        logs: generateLogsForTask('Auth Code Linting', 'success', 4)
      },
      {
        id: 'tr-1003-2',
        taskId: 't-db-migration',
        taskName: 'DB Migration Verification',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'success',
        startTime: relativeTime(11, 59, 56),
        endTime: relativeTime(11, 59, 50),
        duration: 6,
        progress: 100,
        logs: generateLogsForTask('DB Migration Verification', 'success', 6)
      },
      {
        id: 'tr-1003-3',
        taskId: 't-fe-build',
        taskName: 'Vite Production Build Compiler',
        nodeId: 'n-worker-02',
        nodeName: 'macOS Apple Silicon Runner',
        status: 'success',
        startTime: relativeTime(12, 0),
        endTime: relativeTime(11, 59, 46),
        duration: 14,
        progress: 100,
        logs: generateLogsForTask('Vite Production Build Compiler', 'success', 14)
      }
    ]
  },
  {
    id: 'run-1004',
    runNumber: 1004,
    triggeredBy: 'yuanyue1168@gmail.com',
    triggerType: 'manual',
    status: 'failed',
    targetType: 'group',
    targetId: 'g-sec-compliance',
    targetName: 'Security & Compliance Scan',
    startTime: relativeTime(4, 15),
    endTime: relativeTime(4, 14, 48),
    duration: 12,
    progress: 100,
    taskRuns: [
      {
        id: 'tr-1004-1',
        taskId: 't-auth-audit',
        taskName: 'Auth Security Audit',
        nodeId: 'n-worker-01',
        nodeName: 'Linux Runner-01',
        status: 'failed',
        startTime: relativeTime(4, 15),
        endTime: relativeTime(4, 14, 48),
        duration: 12,
        progress: 100,
        logs: generateLogsForTask('Auth Security Audit', 'failed', 12)
      },
      {
        id: 'tr-1004-2',
        taskId: 't-auth-lint',
        taskName: 'Auth Code Linting',
        nodeId: 'n-worker-02',
        nodeName: 'macOS Apple Silicon Runner',
        status: 'success',
        startTime: relativeTime(4, 15),
        endTime: relativeTime(4, 14, 56),
        duration: 4,
        progress: 100,
        logs: generateLogsForTask('Auth Code Linting', 'success', 4)
      }
    ]
  }
];
