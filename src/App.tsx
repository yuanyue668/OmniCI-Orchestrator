import { useState, useEffect, useRef } from 'react';
import { UserRole, Role, Component, TestTask, TaskGroup, BuildNode, JobRun, TaskRunDetail, LogLine, UserAccount } from './types';
import {
  INITIAL_COMPONENTS,
  INITIAL_TASKS,
  INITIAL_GROUPS,
  INITIAL_NODES,
  INITIAL_JOB_RUNS,
  generateLogsForTask
} from './data';
import { Dashboard } from './components/Dashboard';
import { TaskManagement } from './components/TaskManagement';
import { NodeManagement } from './components/NodeManagement';
import { PipelineRunner } from './components/PipelineRunner';
import { AnalyticsReports } from './components/AnalyticsReports';
import { AccessControl } from './components/AccessControl';
import { EnvironmentManagement } from './components/EnvironmentManagement';
import { UserManagement } from './components/UserManagement';
import { Login } from './components/Login';
import { ForcePasswordReset } from './components/ForcePasswordReset';
import { hashPassword, generateSalt } from './lib/crypto';
import { LayoutDashboard, ListTodo, Server, Terminal, BarChart3, Lock, ShieldAlert, Zap, Layers, Boxes, Users, LogOut } from 'lucide-react';

export default function App() {
  // --- Persistent State Initialization ---
  const [components, setComponents] = useState<Component[]>(() => {
    const local = localStorage.getItem('omnici_components');
    return local ? JSON.parse(local) : INITIAL_COMPONENTS;
  });

  const [tasks, setTasks] = useState<TestTask[]>(() => {
    const local = localStorage.getItem('omnici_tasks');
    return local ? JSON.parse(local) : INITIAL_TASKS;
  });

  const [groups, setGroups] = useState<TaskGroup[]>(() => {
    const local = localStorage.getItem('omnici_groups');
    return local ? JSON.parse(local) : INITIAL_GROUPS;
  });

  const [nodes, setNodes] = useState<BuildNode[]>(() => {
    const local = localStorage.getItem('omnici_nodes');
    return local ? JSON.parse(local) : INITIAL_NODES;
  });

  const [jobRuns, setJobRuns] = useState<JobRun[]>(() => {
    const local = localStorage.getItem('omnici_job_runs');
    return local ? JSON.parse(local) : INITIAL_JOB_RUNS;
  });

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [isUsersLoaded, setIsUsersLoaded] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState<UserAccount | null>(null);

  const [currentRole, setCurrentRole] = useState<UserRole>('guest');

  const [roles, setRoles] = useState<Role[]>(() => {
    const local = localStorage.getItem('omnici_roles');
    if (local) return JSON.parse(local);
    return [
      {
        id: 'admin',
        name: '系统管理员',
        description: '系统级完全读写与配置权限。可自由配置测试流水线、管理用户、配置角色权限和全局设置。',
        permissions: ['*'],
        isSystem: true
      },
      {
        id: 'developer',
        name: '开发测试员',
        description: '标准工作区读写权限。可执行单点测试、运行任务组测试以及查看实时日志。',
        permissions: ['task:run:*'],
        isSystem: true
      },
      {
        id: 'guest',
        name: '访客审计员',
        description: '纯只读的审计访问权限。只能访问系统主页仪表盘，浏览测试统计报告并查看日志。',
        permissions: [],
        isSystem: true
      }
    ];
  });

  useEffect(() => {
    localStorage.setItem('omnici_roles', JSON.stringify(roles));
  }, [roles]);

  const hasPermission = (permission: string, user: UserAccount | null = loggedInUser): boolean => {
    if (!user) return false;
    // admin role has full access
    if (user.role === 'admin') return true;

    const roleObj = roles.find((r) => r.id === user.role);
    const rolePermissions = roleObj ? roleObj.permissions : [];
    const customPerms = user.customPermissions || [];
    const allPermissions = [...rolePermissions, ...customPerms];

    const match = (pattern: string, perm: string) => {
      if (pattern === '*' || pattern === perm) return true;
      const patternParts = pattern.split(':');
      const permParts = perm.split(':');
      if (patternParts.length !== permParts.length) return false;
      return patternParts.every((part, idx) => part === '*' || part === permParts[idx]);
    };

    return allPermissions.some((pat) => match(pat, permission));
  };

  const [activeTab, setActiveTab] = useState<'dashboard' | 'tasks' | 'nodes' | 'pipelines' | 'analytics' | 'rbac' | 'environment' | 'users'>('dashboard');
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  // --- Persistent Users & Session Initialization ---
  useEffect(() => {
    const initializeUsers = async () => {
      const storedUsers = localStorage.getItem('omnici_users');
      let currentUsersList = [];
      if (storedUsers) {
        currentUsersList = JSON.parse(storedUsers);
        setUsers(currentUsersList);
        setIsUsersLoaded(true);
      } else {
        // Seed default accounts
        const adminSalt = generateSalt();
        const devSalt = generateSalt();
        const guestSalt = generateSalt();

        const adminHash = await hashPassword('admin123', adminSalt);
        const devHash = await hashPassword('dev123', devSalt);
        const guestHash = await hashPassword('guest123', guestSalt);

        currentUsersList = [
          {
            id: 'user-admin',
            username: 'admin',
            email: 'admin@omnici.com',
            role: 'admin',
            passwordHash: adminHash,
            passwordSalt: adminSalt,
            createdAt: new Date().toISOString()
          },
          {
            id: 'user-dev',
            username: 'developer',
            email: 'developer@omnici.com',
            role: 'developer',
            passwordHash: devHash,
            passwordSalt: devSalt,
            createdAt: new Date().toISOString()
          },
          {
            id: 'user-guest',
            username: 'guest',
            email: 'guest@omnici.com',
            role: 'guest',
            passwordHash: guestHash,
            passwordSalt: guestSalt,
            createdAt: new Date().toISOString()
          }
        ];

        setUsers(currentUsersList);
        localStorage.setItem('omnici_users', JSON.stringify(currentUsersList));
        setIsUsersLoaded(true);
      }

      // Restore session if exists
      const storedSession = localStorage.getItem('omnici_logged_in_user');
      if (storedSession) {
        const sessionUser = JSON.parse(storedSession);
        const latestUser = currentUsersList.find((u: UserAccount) => u.id === sessionUser.id);
        if (latestUser) {
          setLoggedInUser(latestUser);
          setCurrentRole(latestUser.role);
        }
      }
    };

    initializeUsers();
  }, []);

  // Sync users to localstorage
  useEffect(() => {
    if (isUsersLoaded) {
      localStorage.setItem('omnici_users', JSON.stringify(users));
    }
  }, [users, isUsersLoaded]);

  // Sync session to localstorage and keep role aligned with user account role
  useEffect(() => {
    if (loggedInUser) {
      localStorage.setItem('omnici_logged_in_user', JSON.stringify(loggedInUser));
      setCurrentRole(loggedInUser.role);
    } else {
      localStorage.removeItem('omnici_logged_in_user');
    }
  }, [loggedInUser]);

  // Sync state to localstorage
  useEffect(() => {
    localStorage.setItem('omnici_components', JSON.stringify(components));
  }, [components]);

  useEffect(() => {
    localStorage.setItem('omnici_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('omnici_groups', JSON.stringify(groups));
  }, [groups]);

  useEffect(() => {
    localStorage.setItem('omnici_nodes', JSON.stringify(nodes));
  }, [nodes]);

  useEffect(() => {
    localStorage.setItem('omnici_job_runs', JSON.stringify(jobRuns));
  }, [jobRuns]);

  useEffect(() => {
    localStorage.setItem('omnici_role', currentRole);
  }, [currentRole]);

  // --- Dynamic Node Specs Fluctuation Simulation ---
  useEffect(() => {
    const interval = setInterval(() => {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (node.status === 'offline') {
            return { ...node, usageCpu: 0, usageMem: 0 };
          }
          const isBusy = node.currentTasks.length > 0;
          const baseCpu = isBusy ? 45 : 3;
          const baseMem = isBusy ? 55 : 12;

          return {
            ...node,
            usageCpu: Math.max(0, Math.min(100, Math.round(baseCpu + Math.random() * 20 - 10))),
            usageMem: Math.max(0, Math.min(100, Math.round(baseMem + Math.random() * 10 - 5)))
          };
        })
      );
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  // --- Pipeline Execution Simulation Core Engine (Parallel & Multi-Node) ---
  useEffect(() => {
    const interval = setInterval(() => {
      const activeJob = jobRuns.find((j) => j.status === 'running');
      if (!activeJob) {
        if (activeJobId) setActiveJobId(null);
        return;
      }

      setJobRuns((prevRuns) => {
        return prevRuns.map((job) => {
          if (job.id !== activeJob.id) return job;

          // Process and advance each task run inside this job
          let updatedTaskRuns = [...job.taskRuns];
          let updatedNodes = [...nodes];
          let jobFinished = true;
          let jobFailed = false;
          let jobAborted = false;

          updatedTaskRuns = updatedTaskRuns.map((tr) => {
            // If task is completed, it stays in its final state
            if (tr.status === 'success') return tr;
            if (tr.status === 'failed') {
              jobFailed = true;
              return tr;
            }
            if (tr.status === 'aborted') {
              jobAborted = true;
              return tr;
            }

            jobFinished = false; // There is still work to do

            // 1. If Pending -> Attempt scheduling on an active, available node
            if (tr.status === 'pending') {
              const taskObj = tasks.find((t) => t.id === tr.taskId);
              if (!taskObj) return tr;

              const estDuration = taskObj.averageDuration;

              // --- Dependency Resolution Check ---
              // Check if any of this task's dependencies exist in the same Job Run and are not successful
              const taskDeps = taskObj.dependencies || [];
              const relativeTaskRuns = job.taskRuns.filter((otherTr) => taskDeps.includes(otherTr.taskId));
              
              // If any prerequisite task failed or was aborted, abort this task as well
              const hasFailedOrAbortedDep = relativeTaskRuns.some((otherTr) => otherTr.status === 'failed' || otherTr.status === 'aborted');
              if (hasFailedOrAbortedDep) {
                return {
                  ...tr,
                  status: 'aborted',
                  startTime: new Date().toISOString(),
                  endTime: new Date().toISOString(),
                  progress: 100,
                  logs: [
                    { timestamp: new Date().toISOString(), level: 'error', message: `Dependency verification failed: A prerequisite task failed or was aborted.` },
                    { timestamp: new Date().toISOString(), level: 'error', message: `Aborting execution of dependent task: "${tr.taskName}"` }
                  ]
                };
              }

              // If some dependencies are still pending or running, keep this task pending (do not execute yet)
              const allDepsSucceeded = relativeTaskRuns.every((otherTr) => otherTr.status === 'success');
              if (!allDepsSucceeded) {
                // Return task as pending (waiting for prerequisite tasks to finish)
                return tr;
              }

              // --- Environment/Node Compatibility Check ---
              // Filter nodes based on taskObj.allowedNodeIds, cleaning any empty/falsy values
              const allowedIds = (taskObj.allowedNodeIds || []).filter((id) => id && typeof id === 'string' && id.trim() !== '');
              const assignedNodeIndex = updatedNodes.findIndex(
                (n) => n.status !== 'offline' && 
                       !n.isLocked &&
                       n.currentTasks.length < n.executorCount &&
                       (allowedIds.length === 0 || allowedIds.includes(n.id))
              );

              if (assignedNodeIndex !== -1) {
                const targetNode = updatedNodes[assignedNodeIndex];
                
                // Allocate slot on node
                updatedNodes[assignedNodeIndex] = {
                  ...targetNode,
                  status: 'busy',
                  currentTasks: [...targetNode.currentTasks, tr.taskName]
                };

                // Sync nodes state hook
                setNodes(updatedNodes);

                // Initialize logs for this task run
                const initialLogs: LogLine[] = [
                  { timestamp: new Date().toISOString(), level: 'info', message: `Initializing scheduler pipeline for task: "${tr.taskName}"` },
                  { timestamp: new Date().toISOString(), level: 'info', message: `Successfully allocated executor slot on runner: ${targetNode.name} (${targetNode.ip})` },
                  { timestamp: new Date().toISOString(), level: 'info', message: `Environment labels matched: [${targetNode.labels.join(', ')}]` },
                  { timestamp: new Date().toISOString(), level: 'info', message: `Mounting container volume for code workspace...` },
                  { timestamp: new Date().toISOString(), level: 'info', message: `Pulling latest source repository branch 'main'...` }
                ];

                return {
                  ...tr,
                  status: 'running',
                  nodeId: targetNode.id,
                  nodeName: targetNode.name,
                  startTime: new Date().toISOString(),
                  progress: 5,
                  logs: initialLogs
                };
              } else {
                // Cannot find any compatible available node right now!
                const logTimestamp = new Date().toISOString();
                
                // Compile the precise reasons why each environment in the pool is unavailable
                const nodeReasons = updatedNodes.map((n) => {
                  let reason = "";
                  if (n.status === 'offline') {
                    reason = "节点处于离线状态 (Offline)";
                  } else if (n.isLocked) {
                    reason = "环境已被管理员锁定锁定，无法下发任务 (Locked by Administrator)";
                  } else if (allowedIds.length > 0 && !allowedIds.includes(n.id)) {
                    reason = `该节点不在该测试任务的允许执行节点白名单中 (Allowed node restriction. Allowed list: [${allowedIds.join(', ')}])`;
                  } else if (n.currentTasks.length >= n.executorCount) {
                    reason = `节点并发执行槽位已满 (All executor slots are full: ${n.currentTasks.length}/${n.executorCount})`;
                  } else {
                    reason = "环境当前不可用";
                  }
                  return `  [环境] “${n.name}” (${n.ip}): ${reason}`;
                });

                const errorLogs: LogLine[] = [
                  { timestamp: logTimestamp, level: 'error', message: `[SCHEDULER ERROR] 无法为任务 "${tr.taskName}" 分配可用的运行节点环境！` },
                  { timestamp: logTimestamp, level: 'error', message: `调度器遍历当前所有基础设施环境后，未发现任何可用的匹配节点。各环境状态及不可用原因详细诊断如下：` },
                  ...nodeReasons.map(msg => ({ timestamp: logTimestamp, level: 'error' as const, message: msg })),
                  { timestamp: logTimestamp, level: 'error', message: `[FATAL] 任务下发失败。任务无法进入运行阶段。` }
                ];

                jobFailed = true;

                return {
                  ...tr,
                  status: 'failed',
                  endTime: logTimestamp,
                  progress: 100,
                  logs: errorLogs
                };
              }
            }

            // 2. If Running -> Advance progress & append live logs (3x Speed Multiplier for smooth UI)
            if (tr.status === 'running') {
              const taskObj = tasks.find((t) => t.id === tr.taskId);
              const totalEst = taskObj ? taskObj.averageDuration : 10;
              const currentElapsed = (tr.duration || 0) + 2; // Advance 2s every tick

              const currentProgress = Math.min(95, Math.round((currentElapsed / totalEst) * 100));
              
              // Generate dynamic intermediate logs based on current progress
              const dynamicLogs = [...tr.logs];
              const timestamp = new Date().toISOString();

              if (currentProgress >= 20 && tr.progress < 20) {
                dynamicLogs.push(
                  { timestamp, level: 'info', message: `Running task trigger: "${taskObj?.command || 'npm test'}"` },
                  { timestamp, level: 'debug', message: `Loading NPM workspace dependencies...` }
                );
              }
              if (currentProgress >= 45 && tr.progress < 45) {
                dynamicLogs.push(
                  { timestamp, level: 'info', message: `Scanning file tree modules...` },
                  { timestamp, level: 'warn', message: `found 1 deprecation notice: use of legacy TLS module. Resolved via fallback.` }
                );
              }
              if (currentProgress >= 70 && tr.progress < 70) {
                dynamicLogs.push(
                  { timestamp, level: 'info', message: `Executing automated test suite... compiling test blocks.` },
                  { timestamp, level: 'info', message: `✔ PASS  test/main.spec.ts (1.4s)` },
                  { timestamp, level: 'info', message: `✔ PASS  test/controllers.spec.ts (2.1s)` }
                );
              }

              // Check if task is ready to finalize
              if (currentElapsed >= totalEst) {
                // Determine Success or Failure (15% random failure probability for realistic dashboards)
                // Let's make "Lint" or "Audit" tasks fail more explicitly, or keep it random.
                const isSuccess = Math.random() > 0.15;
                const finalStatus = isSuccess ? 'success' : 'failed';

                if (finalStatus === 'failed') jobFailed = true;

                // Release slot on node
                if (tr.nodeId) {
                  const nodeIdx = updatedNodes.findIndex((n) => n.id === tr.nodeId);
                  if (nodeIdx !== -1) {
                    const node = updatedNodes[nodeIdx];
                    const activeTasks = node.currentTasks.filter((tName) => tName !== tr.taskName);
                    updatedNodes[nodeIdx] = {
                      ...node,
                      currentTasks: activeTasks,
                      status: activeTasks.length > 0 ? 'busy' : 'idle'
                    };
                    setNodes(updatedNodes);
                  }
                }

                // Compile final log outputs
                const finalLogs = generateLogsForTask(tr.taskName, finalStatus, totalEst);
                const allLogs = [...dynamicLogs, ...finalLogs.slice(finalLogs.length - 4)];

                return {
                  ...tr,
                  status: finalStatus,
                  endTime: new Date().toISOString(),
                  duration: totalEst,
                  progress: 100,
                  logs: allLogs
                };
              }

              return {
                ...tr,
                duration: currentElapsed,
                progress: currentProgress,
                logs: dynamicLogs
              };
            }

            return tr;
          });

          // Calculate overall job level stats
          const totalTasks = updatedTaskRuns.length;
          const totalProgress = Math.round(
            updatedTaskRuns.reduce((sum, tr) => sum + tr.progress, 0) / totalTasks
          );

          let jobStatus = job.status;
          let jobEndTime = job.endTime;
          let jobTotalDuration = job.duration;

          if (jobFinished) {
            jobStatus = jobFailed ? 'failed' : jobAborted ? 'aborted' : 'success';
            jobEndTime = new Date().toISOString();
            jobTotalDuration = Math.round(
              (new Date(jobEndTime).getTime() - new Date(job.startTime).getTime()) / 1000
            );

            // Clean nodes just in case
            updatedNodes = updatedNodes.map((n) => ({
              ...n,
              currentTasks: [],
              status: n.status === 'offline' ? 'offline' : 'idle'
            }));
            setNodes(updatedNodes);
            setActiveJobId(null);
          }

          return {
            ...job,
            status: jobStatus,
            endTime: jobEndTime,
            duration: jobTotalDuration,
            progress: totalProgress,
            taskRuns: updatedTaskRuns
          };
        });
      });
    }, 1200);

    return () => clearInterval(interval);
  }, [nodes, tasks, jobRuns, activeJobId]);

  // Helper to recursively find all dependencies for a task
  const getTransitiveDependencies = (taskId: string, allTasks: TestTask[]): TestTask[] => {
    const deps: TestTask[] = [];
    const visited = new Set<string>();

    const dfs = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);

      const task = allTasks.find(t => t.id === id);
      if (!task) return;

      const taskDeps = task.dependencies || [];
      for (const depId of taskDeps) {
        const depTask = allTasks.find(t => t.id === depId);
        if (depTask) {
          // Traverse dependencies of this dependency first
          dfs(depId);
          // Then add it to the execution list
          if (!deps.some(d => d.id === depTask.id)) {
            deps.push(depTask);
          }
        }
      }
    };

    dfs(taskId);
    return deps;
  };

  // --- Handlers: Trigger Testing Suites ---
  const handleTriggerExecution = (
    type: 'single' | 'group',
    targetId: string,
    customTriggerByOrIncludeDeps?: string | boolean,
    includeDeps?: boolean
  ) => {
    if (type === 'single') {
      const tObj = tasks.find(t => t.id === targetId);
      if (tObj) {
        if (!hasPermission(`task:run:${tObj.componentId}`)) {
          alert('权限不足：您的账户没有运行该组件下测试任务的权限。');
          return;
        }
      }
    } else if (type === 'group') {
      const gObj = groups.find(g => g.id === targetId);
      if (gObj) {
        const groupTasks = tasks.filter(t => gObj.taskIds.includes(t.id));
        const missing = groupTasks.filter(t => !hasPermission(`task:run:${t.componentId}`));
        if (missing.length > 0) {
          const names = Array.from(new Set(missing.map(t => {
            const comp = components.find(c => c.id === t.componentId);
            return comp ? comp.name : t.componentId;
          })));
          alert(`权限不足：您的账户没有运行以下服务组件下测试任务的权限：\n${names.join(', ')}`);
          return;
        }
      }
    }

    // Determine actual values for customTriggerBy and includeDeps based on type
    let actualTriggerBy: string | undefined = undefined;
    let actualIncludeDeps = includeDeps;

    if (typeof customTriggerByOrIncludeDeps === 'boolean') {
      actualIncludeDeps = customTriggerByOrIncludeDeps;
    } else if (typeof customTriggerByOrIncludeDeps === 'string') {
      actualTriggerBy = customTriggerByOrIncludeDeps;
    }

    // Verify there's no active running job first
    const active = jobRuns.find((j) => j.status === 'running');
    if (active) {
      alert('Another pipeline job is already compiling! Please wait for completion or abort the active build.');
      return;
    }

    // Identify target execution info
    let targetName = '';
    let tasksToRun: TestTask[] = [];

    if (type === 'single') {
      const task = tasks.find((t) => t.id === targetId);
      if (!task) return;
      
      if (actualIncludeDeps) {
        targetName = `${task.name} (含依赖项)`;
        const depTasks = getTransitiveDependencies(targetId, tasks);
        // Deduplicate and assemble
        const uniqueDeps = depTasks.filter(d => d.id !== task.id);
        tasksToRun = [...uniqueDeps, task];
      } else {
        targetName = task.name;
        tasksToRun = [task];
      }
    } else {
      const group = groups.find((g) => g.id === targetId);
      if (!group) return;
      targetName = group.name;
      tasksToRun = tasks.filter((t) => group.taskIds.includes(t.id));
    }

    if (tasksToRun.length === 0) {
      alert('The chosen suite contains no registered test tasks.');
      return;
    }

    const newJobId = `run-${Date.now()}`;
    const nextRunNumber = jobRuns.length > 0 ? Math.max(...jobRuns.map((r) => r.runNumber)) + 1 : 1001;

    // Build task run details
    const taskRunsDetails: TaskRunDetail[] = tasksToRun.map((t) => ({
      id: `tr-${newJobId}-${t.id}`,
      taskId: t.id,
      taskName: t.name,
      status: 'pending',
      progress: 0,
      logs: []
    }));

    const newJob: JobRun = {
      id: newJobId,
      runNumber: nextRunNumber,
      triggerType: actualTriggerBy ? 'webhook' : 'manual',
      triggeredBy: actualTriggerBy || 'yuanyue1168@gmail.com',
      status: 'running',
      targetType: type,
      targetId,
      targetName,
      startTime: new Date().toISOString(),
      progress: 0,
      taskRuns: taskRunsDetails
    };

    setJobRuns((prev) => [newJob, ...prev]);
    setActiveJobId(newJobId);
    setActiveTab('pipelines'); // Switch tab to show progress
  };

  const handleSimulateWebhook = (
    trigger: 'webhook' | 'cron',
    targetType: 'single' | 'group',
    targetId: string,
    triggeredBy: string
  ) => {
    handleTriggerExecution(targetType, targetId, triggeredBy);
  };

  const handleAbortJob = (jobId: string) => {
    const targetJob = jobRuns.find(j => j.id === jobId);
    if (targetJob) {
      const jobTasks = tasks.filter(t => targetJob.taskRuns.some(tr => tr.taskId === t.id));
      const missing = jobTasks.filter(t => !hasPermission(`task:run:${t.componentId}`));
      if (missing.length > 0) {
        alert('权限不足：您无权中止包含此组件下任务的流水线运行。');
        return;
      }
    }

    setJobRuns((prevRuns) =>
      prevRuns.map((job) => {
        if (job.id !== jobId || job.status !== 'running') return job;

        // Release associated nodes
        setNodes((prevNodes) =>
          prevNodes.map((n) => ({
            ...n,
            currentTasks: [],
            status: n.status === 'offline' ? 'offline' : 'idle'
          }))
        );

        const updatedTaskRuns = job.taskRuns.map((tr) => {
          if (tr.status === 'running' || tr.status === 'pending') {
            return {
              ...tr,
              status: 'aborted' as const,
              endTime: new Date().toISOString(),
              logs: [
                ...tr.logs,
                { timestamp: new Date().toISOString(), level: 'warn' as const, message: `Pipeline manual termination signal received. Terminating JVM process.` },
                { timestamp: new Date().toISOString(), level: 'error' as const, message: `Process aborted.` }
              ]
            };
          }
          return tr;
        });

        return {
          ...job,
          status: 'aborted' as const,
          endTime: new Date().toISOString(),
          taskRuns: updatedTaskRuns
        };
      })
    );

    setActiveJobId(null);
  };

  // --- Handlers: Components state managers ---
  const handleAddComponent = (comp: Component) => {
    if (!hasPermission('component:manage')) return;
    setComponents((prev) => [...prev, comp]);
  };

  const handleImportConfig = (importedTasks: TestTask[], importedGroups: TaskGroup[], importedComponents?: Component[]) => {
    if (currentRole !== 'admin') return;
    
    if (importedComponents && importedComponents.length > 0) {
      setComponents((prev) => {
        const next = [...prev];
        importedComponents.forEach((item) => {
          const idx = next.findIndex((c) => c.id === item.id);
          if (idx !== -1) next[idx] = item;
          else next.push(item);
        });
        return next;
      });
    }

    if (importedTasks && importedTasks.length > 0) {
      setTasks((prev) => {
        const next = [...prev];
        importedTasks.forEach((item) => {
          const idx = next.findIndex((t) => t.id === item.id);
          if (idx !== -1) next[idx] = item;
          else next.push(item);
        });
        return next;
      });
    }

    if (importedGroups && importedGroups.length > 0) {
      setGroups((prev) => {
        const next = [...prev];
        importedGroups.forEach((item) => {
          const idx = next.findIndex((g) => g.id === item.id);
          if (idx !== -1) next[idx] = item;
          else next.push(item);
        });
        return next;
      });
    }
  };

  const handleDeleteComponent = (id: string) => {
    if (!hasPermission('component:manage')) return;
    // Delete component
    setComponents((prev) => prev.filter((c) => c.id !== id));
    // Cascade delete tasks
    setTasks((prev) => prev.filter((t) => t.componentId !== id));
  };

  const handleAddTask = (task: TestTask) => {
    if (!hasPermission(`task:create:${task.componentId}`)) return;
    setTasks((prev) => [...prev, task]);
  };

  const handleUpdateTask = (updatedTask: TestTask) => {
    if (!hasPermission(`task:edit:${updatedTask.componentId}`)) return;
    setTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
  };

  const handleBatchUpdateTasks = (updatedTasks: TestTask[]) => {
    const isAllowed = updatedTasks.every(t => hasPermission(`task:edit:${t.componentId}`));
    if (!isAllowed) return;
    
    setTasks((prev) => {
      const next = [...prev];
      updatedTasks.forEach((ut) => {
        const idx = next.findIndex((t) => t.id === ut.id);
        if (idx !== -1) {
          next[idx] = ut;
        }
      });
      return next;
    });
  };

  const handleDeleteTask = (id: string) => {
    const task = tasks.find(t => t.id === id);
    if (!task || !hasPermission(`task:delete:${task.componentId}`)) return;
    
    setTasks((prev) => prev.filter((t) => t.id !== id));
    // Remove task from any task groups too
    setGroups((prevGroups) =>
      prevGroups.map((g) => ({
        ...g,
        taskIds: g.taskIds.filter((tId) => tId !== id)
      }))
    );
  };

  const handleAddGroup = (group: TaskGroup) => {
    if (currentRole !== 'admin' && !hasPermission('component:manage')) return;
    setGroups((prev) => [...prev, group]);
  };

  const handleUpdateGroup = (updatedGroup: TaskGroup) => {
    if (currentRole !== 'admin' && !hasPermission('component:manage')) return;
    setGroups((prev) => prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g)));
  };

  const handleDeleteGroup = (id: string) => {
    if (currentRole !== 'admin' && !hasPermission('component:manage')) return;
    setGroups((prev) => prev.filter((g) => g.id !== id));
  };

  // --- Handlers: Nodes Pool Managers ---
  const handleAddNode = (newNode: BuildNode) => {
    if (!hasPermission('node:manage')) return;
    setNodes((prev) => [...prev, newNode]);
  };

  const handleEditNode = (updatedNode: BuildNode) => {
    if (!hasPermission('node:manage')) return;
    setNodes((prev) => prev.map((n) => (n.id === updatedNode.id ? updatedNode : n)));
  };

  const handleDeleteNode = (id: string) => {
    if (!hasPermission('node:manage')) return;
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setTasks((prevTasks) =>
      prevTasks.map((t) => {
        if (t.allowedNodeIds && t.allowedNodeIds.includes(id)) {
          return {
            ...t,
            allowedNodeIds: t.allowedNodeIds.filter((nodeId) => nodeId !== id),
          };
        }
        return t;
      })
    );
  };

  const handleToggleNodeStatus = (id: string) => {
    if (!hasPermission('node:manage')) return;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const targetStatus = n.status === 'offline' ? 'idle' : 'offline';
        return {
          ...n,
          status: targetStatus,
          currentTasks: [],
          usageCpu: 0,
          usageMem: 0
        };
      })
    );
  };

  const handleToggleNodeLock = (id: string) => {
    if (!hasPermission('node:manage')) return;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const nextLock = !n.isLocked;
        return {
          ...n,
          isLocked: nextLock,
          // Release executing tasks if locked to clear slots immediately
          currentTasks: nextLock ? [] : n.currentTasks
        };
      })
    );
  };

  // --- Handlers: User Management Pool ---
  const handleAddUser = (newUser: UserAccount) => {
    setUsers((prev) => [...prev, newUser]);
  };

  const handleUpdateUser = (updatedUser: UserAccount) => {
    setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    // If updating currently logged-in user, sync state
    if (loggedInUser && loggedInUser.id === updatedUser.id) {
      setLoggedInUser(updatedUser);
    }
  };

  const handleDeleteUser = (userId: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  const handleBatchAddUsers = (newUsersList: UserAccount[]) => {
    setUsers((prev) => [...prev, ...newUsersList]);
  };

  const handleSelfResetPasswordRequest = async (username: string, newPass: string): Promise<boolean> => {
    const userIdx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
    if (userIdx === -1) return false;
    
    try {
      const user = users[userIdx];
      const salt = user.passwordSalt;
      const newHash = await hashPassword(newPass, salt);
      
      const updatedUser: UserAccount = {
        ...user,
        passwordHash: newHash,
        mustResetPassword: false // self-reset directly sets it clean
      };

      const updatedUsers = [...users];
      updatedUsers[userIdx] = updatedUser;
      setUsers(updatedUsers);
      
      if (loggedInUser && loggedInUser.id === updatedUser.id) {
        setLoggedInUser(updatedUser);
      }
      return true;
    } catch (err) {
      return false;
    }
  };

  const isAdmin = currentRole === 'admin';

  if (!loggedInUser) {
    return (
      <Login
        users={users}
        onLoginSuccess={(user) => setLoggedInUser(user)}
        onResetPasswordRequest={handleSelfResetPasswordRequest}
      />
    );
  }

  if (loggedInUser.mustResetPassword) {
    return (
      <ForcePasswordReset
        user={loggedInUser}
        onPasswordResetComplete={(updatedUser) => {
          handleUpdateUser(updatedUser);
          setLoggedInUser(updatedUser);
        }}
      />
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden" id="applet-container">
      
      {/* 1. Left Navigation Drawer / Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0 text-slate-400">
        <div className="flex-1 flex flex-col min-h-0">
          
          {/* Header Title */}
          <div className="px-6 py-5 border-b border-slate-800 flex items-center gap-2.5">
            <div className="p-1.5 bg-indigo-600 rounded-lg text-white">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-white font-bold text-sm leading-tight">OmniCI Orchestrator</h1>
              <span className="text-[10px] text-indigo-400 font-medium">Distributed Task Scheduler</span>
            </div>
          </div>

          {/* Active User Credentials Card */}
          <div className="px-4 py-3 mx-4 my-4 bg-slate-800/40 border border-slate-800 rounded-xl flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-200 truncate">
                @{loggedInUser?.username || 'admin'}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${
                  currentRole === 'admin' ? 'bg-red-500' :
                  currentRole === 'developer' ? 'bg-blue-500' : 'bg-slate-400'
                }`} />
                <span className="capitalize">{currentRole === 'admin' ? '管理员' : currentRole === 'developer' ? '测试员' : '访客'} 权限</span>
              </div>
            </div>
            <div className="flex gap-1 shrink-0">
              <button
                onClick={() => setActiveTab('rbac')}
                className="p-1.5 bg-slate-800 text-slate-300 hover:text-white rounded-md border border-slate-700 hover:border-slate-600 cursor-pointer"
                title="模拟角色切换"
              >
                <Lock className="w-3 h-3" />
              </button>
              <button
                onClick={() => setLoggedInUser(null)}
                className="p-1.5 bg-slate-800 text-slate-400 hover:text-red-400 rounded-md border border-slate-700 hover:border-slate-600 cursor-pointer transition-colors"
                title="退出登录"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Nav Items List */}
          <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
            
            {/* Dashboard tab */}
            <button
              id="tab-btn-dashboard"
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'dashboard'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              概览面板
            </button>

            {/* Components & Tasks tab */}
            <button
              id="tab-btn-tasks"
              onClick={() => setActiveTab('tasks')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'tasks'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <ListTodo className="w-4 h-4 shrink-0" />
                流水线任务设置
              </div>
              <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded-sm">
                {tasks.length}
              </span>
            </button>

            {/* Runner Node Pool tab */}
            <button
              id="tab-btn-nodes"
              onClick={() => setActiveTab('nodes')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'nodes'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <Server className="w-4 h-4 shrink-0" />
                执行节点池
              </div>
              <span className={`w-2 h-2 rounded-full ${
                nodes.some((n) => n.status === 'busy') ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'
              }`} />
            </button>

            {/* Environmental Packages tab */}
            <button
              id="tab-btn-environment"
              onClick={() => setActiveTab('environment')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'environment'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <Boxes className="w-4 h-4 shrink-0" />
              环境管理
            </button>

            {/* Console & Pipelines tab */}
            <button
              id="tab-btn-pipelines"
              onClick={() => setActiveTab('pipelines')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'pipelines'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-4 h-4 shrink-0" />
              控制台与流水线
            </button>

            {/* Analytics Reports tab */}
            <button
              id="tab-btn-analytics"
              onClick={() => setActiveTab('analytics')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'analytics'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              数据分析与统计
            </button>

            {/* Permissions (RBAC) tab */}
            {currentRole === 'admin' && (
              <button
                id="tab-btn-rbac"
                onClick={() => setActiveTab('rbac')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'rbac'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <Lock className="w-4 h-4 shrink-0" />
                访问安全 (RBAC)
              </button>
            )}

            {/* People Management tab */}
            {currentRole === 'admin' && (
              <button
                id="tab-btn-users"
                onClick={() => setActiveTab('users')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'users'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Users className="w-4 h-4 shrink-0" />
                  人员管理
                </div>
                <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded-sm">
                  {users.length}
                </span>
              </button>
            )}
          </nav>
        </div>

        {/* Sidebar Footer: Active Ticker */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/20 text-[11px] text-slate-500 flex flex-col gap-1.5">
          {activeJobId ? (
            <div className="flex items-center gap-2 text-indigo-400">
              <Zap className="w-3.5 h-3.5 animate-bounce text-indigo-400 shrink-0" />
              <span className="font-semibold truncate">构建进行中...</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>所有节点空闲</span>
            </div>
          )}
          <span className="font-mono text-[9px]">服务器状态: 在线</span>
        </div>
      </aside>

      {/* 2. Main Workspace Panel */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-slate-950 uppercase tracking-wide">
              {activeTab === 'dashboard' && '控制面板概览'}
              {activeTab === 'tasks' && '流水线任务配置'}
              {activeTab === 'nodes' && '执行节点管理'}
              {activeTab === 'pipelines' && '工作空间实时控制台'}
              {activeTab === 'analytics' && '测试详细统计报告'}
              {activeTab === 'rbac' && '身份安全鉴权 (RBAC)'}
              {activeTab === 'environment' && '环境与安装包管理'}
              {activeTab === 'users' && '人员管理与安全审计'}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            {/* Quick stats indicator */}
            <div className="hidden sm:flex items-center gap-4 text-xs">
              <div className="text-slate-500">
                构建成功率: <span className="font-semibold text-emerald-600">{
                  jobRuns.length > 0 
                    ? Math.round((jobRuns.filter(j => j.status === 'success').length / jobRuns.length) * 100) 
                    : 100
                }%</span>
              </div>
              <div className="text-slate-300">|</div>
              <div className="text-slate-500">
                节点总容量: <span className="font-semibold text-indigo-600">{
                  nodes.filter(n => n.status !== 'offline').reduce((acc, curr) => acc + curr.executorCount, 0)
                } 个并发槽位</span>
              </div>
            </div>
          </div>
        </header>

        {/* Center Workspace Body (Scrollable viewport) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'dashboard' && (
            <Dashboard
              jobRuns={jobRuns}
              nodes={nodes}
              tasks={tasks}
              components={components}
              groups={groups}
              currentRole={currentRole}
              onSimulateWebhook={handleSimulateWebhook}
              onNavigateToTab={(tab) => {
                if (tab === 'pipelines') setActiveTab('pipelines');
                if (tab === 'tasks') setActiveTab('tasks');
                if (tab === 'nodes') setActiveTab('nodes');
              }}
            />
          )}

          {activeTab === 'tasks' && (
            <TaskManagement
              components={components}
              tasks={tasks}
              groups={groups}
              nodes={nodes}
              currentRole={currentRole}
              onAddComponent={handleAddComponent}
              onDeleteComponent={handleDeleteComponent}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onAddGroup={handleAddGroup}
              onUpdateGroup={handleUpdateGroup}
              onDeleteGroup={handleDeleteGroup}
              onTriggerExecution={handleTriggerExecution}
              onImportConfig={handleImportConfig}
              onBatchUpdateTasks={handleBatchUpdateTasks}
              hasPermission={(perm) => hasPermission(perm)}
            />
          )}

          {activeTab === 'nodes' && (
            <NodeManagement
              nodes={nodes}
              tasks={tasks}
              onAddNode={handleAddNode}
              onEditNode={handleEditNode}
              onDeleteNode={handleDeleteNode}
              onToggleNodeStatus={handleToggleNodeStatus}
              onToggleNodeLock={handleToggleNodeLock}
              currentRole={currentRole}
            />
          )}

          {activeTab === 'pipelines' && (
            <PipelineRunner
              jobRuns={jobRuns}
              activeJobId={activeJobId}
              onAbortJob={handleAbortJob}
              currentRole={currentRole}
              tasks={tasks}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsReports
              jobRuns={jobRuns}
              tasks={tasks}
              components={components}
              nodes={nodes}
            />
          )}

          {activeTab === 'rbac' && (
            currentRole === 'admin' ? (
              <AccessControl
                currentRole={currentRole}
                roles={roles}
                onRolesChange={setRoles}
                users={users}
                onUpdateUser={handleUpdateUser}
                components={components}
              />
            ) : (
              <div className="flex flex-col items-center justify-center min-h-[400px] p-6 text-center bg-white rounded-xl border border-slate-200 shadow-3xs">
                <ShieldAlert className="w-16 h-16 text-rose-500 mb-4 animate-bounce shrink-0" />
                <h3 className="text-base font-bold text-slate-800">未授权访问的安全警告</h3>
                <p className="text-xs text-slate-500 mt-2 max-w-md leading-relaxed">
                  当前板块【访问安全】仅限拥有 <b>系统管理员 (admin)</b> 权限的用户进行查阅与策略配置。
                </p>
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className="mt-6 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-sm"
                >
                  返回工作区仪表盘
                </button>
              </div>
            )
          )}

          {activeTab === 'environment' && (
            <EnvironmentManagement
              nodes={nodes}
              onEditNode={handleEditNode}
              tasks={tasks}
              groups={groups}
              currentRole={currentRole}
              onTriggerCustomExecution={(type, targetId, gitBranch, pkgs) => {
                handleTriggerExecution(type, targetId, `git: [${gitBranch}]`);
              }}
            />
          )}

          {activeTab === 'users' && (
            currentRole === 'admin' ? (
              <UserManagement
                users={users}
                currentRole={currentRole}
                currentUsername={loggedInUser?.username || 'admin'}
                onAddUser={handleAddUser}
                onUpdateUser={handleUpdateUser}
                onDeleteUser={handleDeleteUser}
                onBatchAddUsers={handleBatchAddUsers}
              />
            ) : (
              <div className="flex flex-col items-center justify-center min-h-[400px] p-6 text-center bg-white rounded-xl border border-slate-200 shadow-3xs">
                <ShieldAlert className="w-16 h-16 text-rose-500 mb-4 animate-bounce shrink-0" />
                <h3 className="text-base font-bold text-slate-800">未授权访问的安全警告</h3>
                <p className="text-xs text-slate-500 mt-2 max-w-md leading-relaxed">
                  当前板块【人员管理】仅限拥有 <b>系统管理员 (admin)</b> 权限的用户进行查阅与配置。
                </p>
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className="mt-6 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-sm"
                >
                  返回工作区仪表盘
                </button>
              </div>
            )
          )}
        </div>
      </main>

    </div>
  );
}
