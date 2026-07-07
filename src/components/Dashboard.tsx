import React from 'react';
import { JobRun, BuildNode, TestTask, Component, TaskGroup, UserRole } from '../types';
import { PlayCircle, CheckCircle, XCircle, Clock, Server, ArrowRight, Github, Calendar, Radio, Users, Cpu, Shield, RefreshCw } from 'lucide-react';

interface DashboardProps {
  jobRuns: JobRun[];
  nodes: BuildNode[];
  tasks: TestTask[];
  components: Component[];
  groups: TaskGroup[];
  currentRole: UserRole;
  onSimulateWebhook: (type: 'webhook' | 'cron', targetType: 'single' | 'group', targetId: string, triggeredBy: string) => void;
  onNavigateToTab: (tab: 'pipelines' | 'tasks' | 'nodes') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  jobRuns,
  nodes,
  tasks,
  components,
  groups,
  currentRole,
  onSimulateWebhook,
  onNavigateToTab
}) => {
  const activeJob = jobRuns.find((j) => j.status === 'running');
  const recentRuns = jobRuns.slice(0, 4);

  const healthyNodesCount = nodes.filter((n) => n.status !== 'offline').length;
  const successRate = jobRuns.length > 0 
    ? Math.round((jobRuns.filter(j => j.status === 'success').length / jobRuns.length) * 100) 
    : 100;

  // Find a couple of items to recommend for quick testing
  const recommendedGroup = groups[0]; // e.g. Smoke build suite
  const recommendedTask = tasks[0]; // e.g. Auth module unit tests

  return (
    <div className="space-y-6" id="dashboard-view">
      {/* Welcome Banner */}
      <div className="bg-indigo-900 text-white rounded-2xl p-6 relative overflow-hidden shadow-md">
        {/* Background visual graphics */}
        <div className="absolute top-0 right-0 opacity-10 translate-x-12 -translate-y-12">
          <Cpu className="w-80 h-80" />
        </div>

        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="flex items-center gap-2">
            <span className="bg-indigo-500/50 text-indigo-100 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              控制面板 v1.4.2 (Control Panel)
            </span>
            <span className="text-indigo-300 text-xs font-medium">
              活动会话 • 模拟角色: {currentRole === 'admin' ? '系统管理员' : currentRole === 'developer' ? '开发测试员' : '访客审计员'}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
            测试任务流水线编排与分布式调度引擎
          </h1>
          <p className="text-indigo-100 text-sm leading-relaxed">
            配置细粒度的系统组件测试套件，在 Linux, macOS 或 Windows 分布式多节点池中并行调度测试任务，并在高效工作空间中实时审查控制台运行日志。
          </p>
        </div>
      </div>

      {/* Main Grid: Active/Status on left, Webhook simulator on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left column: Quick summaries + Running job (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Active Job Tracker */}
          {activeJob ? (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-pulse">
              <div className="space-y-1">
                <span className="text-[10px] bg-indigo-200 text-indigo-800 font-bold px-2 py-0.5 rounded-sm uppercase tracking-wide">
                  计算运行中 构建 #{activeJob.runNumber}
                </span>
                <h3 className="font-bold text-slate-900 text-sm mt-1">{activeJob.targetName}</h3>
                <p className="text-xs text-slate-600 flex items-center gap-1.5 font-mono">
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
                  分布式并发工作节点池执行中... 当前完成进度: {activeJob.progress}%
                </p>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
                <div className="flex-1 md:flex-initial">
                  <div className="w-24 h-1.5 bg-indigo-200 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${activeJob.progress}%` }} />
                  </div>
                </div>
                <button
                  onClick={() => onNavigateToTab('pipelines')}
                  className="flex items-center gap-1 text-xs font-semibold text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200 px-3.5 py-1.5 rounded-lg shadow-2xs transition-colors"
                >
                  查看控制台日志
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-lg">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-800 text-sm">分布式系统空闲且健康</h4>
                  <p className="text-xs text-slate-500">所有已注册的测试执行节点均已心跳同步。当前无活跃测试任务在计算执行。</p>
                </div>
              </div>

              <button
                id="dashboard-start-suite-btn"
                onClick={() => onNavigateToTab('tasks')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline shrink-0 text-right"
              >
                启动流水线测试 &rarr;
              </button>
            </div>
          )}

          {/* Node Health Grid */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-3xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                <Server className="w-4 h-4 text-slate-500" />
                执行器节点池状态 (Runner Pool)
              </h3>
              <button
                onClick={() => onNavigateToTab('nodes')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
              >
                管理执行节点
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {nodes.map((node) => {
                const isOffline = node.status === 'offline';
                const isBusy = node.status === 'busy';
                return (
                  <div key={node.id} className="border border-slate-150 p-3 rounded-lg text-center space-y-1">
                    <span className="text-[10px] text-slate-500 font-mono block truncate" title={String(node.name || '')}>
                      {node.name.split(' ')[0]}
                    </span>
                    <span className="text-[10px] text-slate-400 block font-mono">{node.ip}</span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 mt-2 rounded-full text-[10px] font-bold border ${
                      isOffline ? 'bg-slate-50 text-slate-600 border-slate-200' :
                      isBusy ? 'bg-amber-50 text-amber-700 border-amber-200 animate-pulse' :
                      'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isOffline ? 'bg-slate-400' : isBusy ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                      {node.status === 'offline' ? '已离线' : node.status === 'busy' ? '繁忙中' : '空闲中'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Historic Build Runs Feed */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-3xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900 text-sm">
                最近测试流水线构建历史
              </h3>
              <button
                onClick={() => onNavigateToTab('pipelines')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
              >
                查看完整历史
              </button>
            </div>

            <div className="space-y-3">
              {recentRuns.map((run) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between gap-4 p-3 border border-slate-100 rounded-lg hover:bg-slate-50/40 transition-colors"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    {run.status === 'success' ? (
                      <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : run.status === 'failed' ? (
                      <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                    ) : (
                      <Clock className="w-5 h-5 text-slate-400 shrink-0" />
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs text-slate-500 font-bold">构建 #{run.runNumber}</span>
                        <h4 className="font-semibold text-slate-800 text-xs truncate max-w-[180px] md:max-w-xs">
                          {run.targetName}
                        </h4>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        在 {new Date(run.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} 自动触发，执行人: <span className="font-semibold text-indigo-600">{run.triggeredBy}</span>
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right space-y-1">
                    <span className="text-xs font-mono text-slate-600 block">{run.duration ? `${run.duration}秒` : '计算中'}</span>
                    <span className={`inline-block px-1.5 py-0.2 rounded-sm text-[9px] font-bold border ${
                      run.status === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'
                    }`}>
                      {run.status === 'success' ? '构建成功' : '构建失败'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right column: Auto-trigger & webhook simulation (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Automatic Test Trigger Simulator Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-3xs space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-indigo-600 animate-pulse" />
                自动化触发事件模拟器
              </h3>
              <p className="text-slate-500 text-[11px] mt-1 leading-relaxed">
                Jenkins 可实现代码分支 Git Push 或定时计划自动触发测试。您可以在此手动发出模拟信号，体验调度引擎是如何跨节点集群流转测试作业的！
              </p>
            </div>

            <div className="space-y-3">
              {/* Simulator 1: Git Push Hook */}
              {recommendedTask && (
                <div className="border border-slate-150 rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <Github className="w-4 h-4 text-slate-600" />
                    Git Push 代码推送触发 (Webhook)
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    模拟标准的 GitHub Webhook 动作。触发向 <code className="bg-slate-100 px-1 py-0.2 rounded font-mono font-bold">main</code> 主分支的代码合并操作，自动联锁认证服务单元测试。
                  </p>
                  <button
                    disabled={currentRole === 'guest'}
                    onClick={() => onSimulateWebhook('webhook', 'single', 't-auth-lint', 'Webhook: GitHub 推送', 'main')}
                    className="w-full py-1.5 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-700 rounded-lg text-xs font-semibold border border-indigo-200 transition-colors cursor-pointer"
                  >
                    模拟 Git Push 触发
                  </button>
                </div>
              )}

              {/* Simulator 2: Cron trigger */}
              {recommendedGroup && (
                <div className="border border-slate-150 rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <Calendar className="w-4 h-4 text-slate-600" />
                    Cron 系统定时计划触发
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    模拟系统设定的定时任务 <code className="bg-slate-100 px-1 py-0.2 rounded font-mono font-bold">0 0 * * *</code>（每晚零点运行），自动分发集群运行核心冒烟回归套件。
                  </p>
                  <button
                    disabled={currentRole === 'guest'}
                    onClick={() => onSimulateWebhook('cron', 'group', recommendedGroup.id, 'Cron: 每日定时任务', '0 0 * * *')}
                    className="w-full py-1.5 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-700 rounded-lg text-xs font-semibold border border-indigo-200 transition-colors cursor-pointer"
                  >
                    模拟 Cron 定时触发
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Quick RBAC indicator */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
            <h4 className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              当前角色权限核验
            </h4>
            <p className="text-[11px] text-slate-500 leading-normal">
              您当前的活动角色是 <span className="font-semibold text-indigo-700">{currentRole === 'admin' ? '系统管理员 (Admin)' : currentRole === 'developer' ? '开发测试员 (Developer)' : '访客审计员 (Guest)'}</span>。
              {currentRole === 'admin' && ' 您拥有完整的超级管理员权限，可以自由创建/编辑节点、测试用例以及管理分布式组件。'}
              {currentRole === 'developer' && ' 您具有启动和中止测试的权限，但组件分类、任务以及物理节点配置对您只读。'}
              {currentRole === 'guest' && ' 您只有只读审计权限。请在“权限控制”选项卡中切换角色来运行流水线测试。'}
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};
