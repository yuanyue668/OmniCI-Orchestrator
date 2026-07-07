import React, { useState, useEffect, useRef } from 'react';
import { JobRun, TaskRunDetail, LogLine, UserRole, TestTask } from '../types';
import { Terminal, Play, Circle, PlayCircle, CheckCircle, XCircle, AlertCircle, Ban, ArrowRight, Server, Clock, ChevronRight, Download, RefreshCcw } from 'lucide-react';

interface PipelineRunnerProps {
  jobRuns: JobRun[];
  activeJobId: string | null;
  onAbortJob: (jobId: string) => void;
  currentRole: UserRole;
  tasks?: TestTask[];
}

export const PipelineRunner: React.FC<PipelineRunnerProps> = ({
  jobRuns,
  activeJobId,
  onAbortJob,
  currentRole,
  tasks = []
}) => {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(activeJobId || jobRuns[0]?.id || null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const dagContainerRef = useRef<HTMLDivElement>(null);

  const [connections, setConnections] = useState<{
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    status: 'success' | 'running' | 'failed' | 'pending';
  }[]>([]);

  const selectedJob = jobRuns.find((j) => j.id === selectedJobId);
  const canAbort = currentRole === 'admin' || currentRole === 'developer';

  const updateConnections = () => {
    if (!selectedJob || !dagContainerRef.current) return;

    const container = dagContainerRef.current;
    const containerRect = container.getBoundingClientRect();
    const newConnections: typeof connections = [];

    const trMap = new Map<string, TaskRunDetail>();
    for (const tr of selectedJob.taskRuns) {
      trMap.set(tr.taskId, tr);
    }

    for (const tr of selectedJob.taskRuns) {
      const cardEl = document.getElementById(`dag-node-${tr.id}`);
      if (!cardEl) continue;

      const taskObj = (tasks || []).find((t) => t.id === tr.taskId);
      if (!taskObj) continue;

      const taskDeps = taskObj.dependencies || [];
      for (const depId of taskDeps) {
        const depTr = trMap.get(depId);
        if (!depTr) continue;

        const depCardEl = document.getElementById(`dag-node-${depTr.id}`);
        if (!depCardEl) continue;

        const depRect = depCardEl.getBoundingClientRect();
        const trRect = cardEl.getBoundingClientRect();

        const fromX = depRect.right - containerRect.left;
        const fromY = depRect.top + depRect.height / 2 - containerRect.top;
        const toX = trRect.left - containerRect.left;
        const toY = trRect.top + trRect.height / 2 - containerRect.top;

        let status: 'success' | 'running' | 'failed' | 'pending' = 'pending';
        if (depTr.status === 'success') {
          status = 'success';
        } else if (depTr.status === 'failed' || depTr.status === 'aborted') {
          status = 'failed';
        } else if (depTr.status === 'running') {
          status = 'running';
        }

        newConnections.push({
          fromX,
          fromY,
          toX,
          toY,
          status,
        });
      }
    }

    setConnections(newConnections);
  };

  useEffect(() => {
    updateConnections();
    const timer = setInterval(updateConnections, 500);
    return () => clearInterval(timer);
  }, [selectedJob, tasks, selectedJobId]);

  // Set selected job when active job triggers
  useEffect(() => {
    if (activeJobId) {
      setSelectedJobId(activeJobId);
    }
  }, [activeJobId]);

  // Default to first task in selected job
  useEffect(() => {
    if (selectedJob && selectedJob.taskRuns.length > 0) {
      // Keep selected task if it still exists in this job, else select first
      const exists = selectedJob.taskRuns.some((tr) => tr.id === selectedTaskId);
      if (!exists) {
        setSelectedTaskId(selectedJob.taskRuns[0].id);
      }
    } else {
      setSelectedTaskId(null);
    }
  }, [selectedJobId, selectedJob]);

  // Auto scroll terminal to bottom
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedTaskId, selectedJob?.taskRuns]);

  const activeTaskDetail = selectedJob?.taskRuns.find((tr) => tr.id === selectedTaskId);

  const getStatusIcon = (status: string, className = "w-4 h-4") => {
    switch (status) {
      case 'success':
        return <CheckCircle className={`${className} text-emerald-500`} />;
      case 'failed':
        return <XCircle className={`${className} text-red-500`} />;
      case 'running':
        return <RefreshCcw className={`${className} text-indigo-500 animate-spin`} />;
      case 'pending':
        return <Clock className={`${className} text-slate-400`} />;
      case 'aborted':
        return <Ban className={`${className} text-slate-500`} />;
      default:
        return <Circle className={`${className} text-slate-300`} />;
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'failed':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'running':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'aborted':
        return 'bg-slate-50 text-slate-700 border-slate-200';
      default:
        return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  };

  // Calculate dependency levels (stages) for the tasks in the selected job run
  const computeStages = (): { stage: number; tr: TaskRunDetail }[][] => {
    if (!selectedJob) return [];
    
    // Create a map from taskId to its TaskRunDetail for checking internal dependencies
    const runMap = new Map<string, TaskRunDetail>();
    for (const tr of selectedJob.taskRuns) {
      runMap.set(tr.taskId, tr);
    }

    // Map from taskId to calculated level
    const levels = new Map<string, number>();
    const visiting = new Set<string>();

    const getLevel = (taskId: string): number => {
      if (levels.has(taskId)) return levels.get(taskId)!;
      if (visiting.has(taskId)) return 0; // Break cycle if any
      visiting.add(taskId);

      const task = (tasks || []).find((t) => t.id === taskId);
      if (!task) {
        levels.set(taskId, 0);
        visiting.delete(taskId);
        return 0;
      }

      // We only care about dependencies that are actually executing within this current job run
      const depsInJob = (task.dependencies || []).filter((depId) => runMap.has(depId));
      if (depsInJob.length === 0) {
        levels.set(taskId, 0);
        visiting.delete(taskId);
        return 0;
      }

      let maxDepLevel = 0;
      for (const depId of depsInJob) {
        maxDepLevel = Math.max(maxDepLevel, getLevel(depId));
      }

      const level = maxDepLevel + 1;
      levels.set(taskId, level);
      visiting.delete(taskId);
      return level;
    };

    // Assign a stage to each task run
    const trWithStages = selectedJob.taskRuns.map((tr) => {
      return {
        stage: getLevel(tr.taskId),
        tr
      };
    });

    // Group items by stage index
    const maxStage = Math.max(...trWithStages.map((x) => x.stage), 0);
    const stages: { stage: number; tr: TaskRunDetail }[][] = [];
    for (let s = 0; s <= maxStage; s++) {
      const stageItems = trWithStages.filter((x) => x.stage === s);
      if (stageItems.length > 0) {
        stages.push(stageItems);
      }
    }

    return stages;
  };

  const handleDownloadLogs = () => {
    if (!activeTaskDetail) return;
    const logContent = activeTaskDetail.logs
      .map((l) => `[${l.level.toUpperCase()}] ${new Date(l.timestamp).toLocaleTimeString()} - ${l.message}`)
      .join('\n');
    
    const blob = new Blob([logContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `logs-${selectedJob?.id}-${activeTaskDetail.taskName.toLowerCase().replace(/ /g, '-')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="pipeline-runner-view">
      {/* Left List Pane: Historic Execution Builds */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-3xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-slate-500" />
              流水线测试构建历史
            </h3>
            <span className="text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 px-2 py-0.5 rounded-full font-mono">
              共 #{jobRuns.length} 次构建
            </span>
          </div>

          <div className="space-y-2 overflow-y-auto max-h-[580px] pr-1">
            {jobRuns.map((job) => {
              const isSelected = selectedJobId === job.id;
              
              return (
                <button
                  key={job.id}
                  id={`job-run-btn-${job.id}`}
                  onClick={() => setSelectedJobId(job.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-all ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-200 ring-1 ring-indigo-100'
                      : 'bg-white border-slate-100 hover:border-slate-200 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold font-mono text-slate-600">
                          #{job.runNumber}
                        </span>
                        <h4 className="font-semibold text-slate-900 text-xs truncate max-w-[130px]" title={String(job.targetName || '')}>
                          {job.targetName}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1">
                        <span className="font-medium bg-slate-100 text-slate-600 px-1 rounded-xs">
                          {job.triggerType === 'manual' ? '手动触发' : job.triggerType === 'webhook' ? 'Webhook推送' : 'Cron定时'}
                        </span>
                        <span>•</span>
                        <span className="truncate max-w-[110px]" title={String(job.triggeredBy || '')}>{job.triggeredBy}</span>
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusBadgeColor(job.status)}`}>
                        {job.status === 'success' ? '构建通过' : job.status === 'failed' ? '构建失败' : job.status === 'running' ? '正在运行' : job.status === 'aborted' ? '已中止' : '等待中'}
                      </span>
                      {job.startTime && (
                        <span className="text-[9px] font-mono text-slate-400">
                          {new Date(job.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress bar and statistics inside button */}
                  <div className="mt-3 space-y-1.5">
                    <div className="flex justify-between text-[9px] font-mono text-slate-500">
                      <span>任务: {job.taskRuns.filter((tr) => tr.status === 'success').length}/{job.taskRuns.length} 成功</span>
                      <span>{job.duration ? `${job.duration}秒` : '运行中'}</span>
                    </div>
                    <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden flex">
                      {job.taskRuns.map((tr) => {
                        let col = 'bg-slate-200';
                        if (tr.status === 'success') col = 'bg-emerald-500';
                        else if (tr.status === 'failed') col = 'bg-red-500';
                        else if (tr.status === 'running') col = 'bg-indigo-500 animate-pulse';
                        else if (tr.status === 'aborted') col = 'bg-slate-400';
                        return (
                          <div
                            key={tr.id}
                            className={`h-full flex-1 border-r last:border-r-0 border-white ${col}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Execution Workspace */}
      <div className="lg:col-span-8 space-y-6">
        {selectedJob ? (
          <div className="space-y-6">
            {/* Active Workspace Header and Details */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-3xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-500">构建批次 #{selectedJob.runNumber}</span>
                    <h3 className="font-semibold text-slate-900 text-base">{selectedJob.targetName}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="w-3.5 h-3.5" /> 启动时间: {new Date(selectedJob.startTime).toLocaleString()}
                    </span>
                    {selectedJob.endTime && (
                      <span className="font-mono">• 结束时间: {new Date(selectedJob.endTime).toLocaleTimeString()}</span>
                    )}
                    <span>• 触发源: <span className="font-semibold">{selectedJob.triggerType === 'manual' ? '手动控制台' : selectedJob.triggerType === 'webhook' ? 'Git Webhook' : 'Cron定时计划'}</span> ({selectedJob.triggeredBy})</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <span className={`px-3 py-1 text-xs font-bold rounded-md border ${getStatusBadgeColor(selectedJob.status)}`}>
                    {selectedJob.status === 'success' ? '通过' : selectedJob.status === 'failed' ? '失败' : selectedJob.status === 'running' ? '运行中' : selectedJob.status === 'aborted' ? '已中止' : '排队中'}
                  </span>

                  {selectedJob.status === 'running' && (
                    <button
                      disabled={!canAbort}
                      onClick={() => onAbortJob(selectedJob.id)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        canAbort
                          ? 'bg-red-50 border-red-200 hover:bg-red-100 text-red-700 shadow-3xs'
                          : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      强行中止测试
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Panel */}
              {selectedJob.status === 'running' && (
                <div className="bg-indigo-50/30 border border-indigo-100 rounded-lg p-4 space-y-2 animate-pulse">
                  <div className="flex justify-between text-xs font-semibold text-indigo-950">
                    <span>编译、更新环境及多节点流水线并行测试进度</span>
                    <span>{selectedJob.progress}%</span>
                  </div>
                  <div className="w-full h-2 bg-indigo-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${selectedJob.progress}%` }} />
                  </div>
                </div>
              )}

              {/* Parallel Pipeline Orchestrator Graph / Diagram */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">多节点并行调度状态图拓扑</h4>
                
                <div className="bg-slate-50/50 border border-slate-200 rounded-lg p-5 overflow-x-auto relative">
                  <style>{`
                    @keyframes dag-dash {
                      to {
                        stroke-dashoffset: -20;
                      }
                    }
                    .animate-dag-dash {
                      stroke-dasharray: 6, 4;
                      animation: dag-dash 1s linear infinite;
                    }
                  `}</style>
                  
                  <div ref={dagContainerRef} className="flex items-center gap-4 min-w-[650px] relative">
                    {/* SVG Connections Overlay */}
                    <svg className="absolute inset-0 pointer-events-none w-full h-full z-10 overflow-visible">
                      <defs>
                        <marker id="arrow-success" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#10b981" />
                        </marker>
                        <marker id="arrow-running" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#6366f1" />
                        </marker>
                        <marker id="arrow-failed" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#ef4444" />
                        </marker>
                        <marker id="arrow-pending" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#cbd5e1" />
                        </marker>
                      </defs>
                      {connections.map((conn, idx) => (
                        <path
                          key={idx}
                          d={`M ${conn.fromX} ${conn.fromY} C ${(conn.fromX + conn.toX) / 2} ${conn.fromY}, ${(conn.fromX + conn.toX) / 2} ${conn.toY}, ${conn.toX} ${conn.toY}`}
                          fill="none"
                          stroke={
                            conn.status === 'success' ? '#10b981' :
                            conn.status === 'running' ? '#6366f1' :
                            conn.status === 'failed' ? '#ef4444' : '#cbd5e1'
                          }
                          strokeWidth="2"
                          className={conn.status === 'running' ? 'animate-dag-dash' : undefined}
                          markerEnd={`url(#arrow-${conn.status})`}
                        />
                      ))}
                    </svg>

                    {/* Controller */}
                    <div className="bg-indigo-100/50 border border-indigo-200 rounded-md p-3.5 text-center shrink-0 w-24 relative z-20">
                      <div className="font-bold text-[10px] text-indigo-950 uppercase tracking-wide">CONTROLLER</div>
                      <div className="text-[9px] text-indigo-600 font-mono mt-1">主调度中心</div>
                    </div>

                    <ArrowRight className="w-4 h-4 text-slate-300 shrink-0 relative z-20" />

                    {/* Sequential Stages Layout */}
                    <div className="flex-1 flex items-stretch gap-4 relative z-20">
                      {(() => {
                        const stages = computeStages();
                        return stages.map((stageItems, stageIndex) => (
                          <React.Fragment key={stageIndex}>
                            {stageIndex > 0 && (
                              <div className="flex flex-col justify-center shrink-0">
                                <ArrowRight className="w-4 h-4 text-indigo-300 animate-pulse" />
                              </div>
                            )}
                            <div className="flex-1 min-w-[170px] bg-slate-100/40 border border-slate-200/60 rounded-xl p-3 space-y-2.5">
                              <div className="flex items-center justify-between border-b border-slate-200/50 pb-1.5 mb-2">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                  阶段 {stageIndex + 1}
                                </span>
                                <span className="text-[9px] font-mono bg-slate-200 text-slate-600 px-1.5 py-0.2 rounded font-semibold">
                                  {stageItems.length} 项任务
                                </span>
                              </div>
                              <div className="space-y-2.5">
                                {stageItems.map(({ tr }) => {
                                  const isSelected = selectedTaskId === tr.id;
                                  const taskObj = (tasks || []).find((t) => t.id === tr.taskId);
                                  const depNames = (taskObj?.dependencies || [])
                                    .map(depId => {
                                      const depRun = selectedJob.taskRuns.find(other => other.taskId === depId);
                                      return depRun ? depRun.taskName : null;
                                    })
                                    .filter(Boolean) as string[];

                                  const dependentRuns = selectedJob.taskRuns.filter(other => {
                                    const otherTaskObj = (tasks || []).find(t => t.id === other.taskId);
                                    return (otherTaskObj?.dependencies || []).includes(tr.taskId);
                                  });

                                  return (
                                    <div
                                      key={tr.id}
                                      id={`dag-node-${tr.id}`}
                                      onClick={() => setSelectedTaskId(tr.id)}
                                      className={`bg-white p-3 rounded-lg border flex flex-col justify-between space-y-2 shadow-3xs transition-all cursor-pointer hover:shadow-2xs relative ${
                                        isSelected 
                                          ? 'border-indigo-600 ring-2 ring-indigo-50 bg-indigo-50/10' 
                                          : tr.status === 'running' 
                                            ? 'border-indigo-400 ring-2 ring-indigo-50 animate-pulse' 
                                            : 'border-slate-150 hover:border-slate-300'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-1.5">
                                        <span className="font-semibold text-[11px] text-slate-900 truncate" title={String(tr.taskName || '')}>
                                          {tr.taskName}
                                        </span>
                                        {getStatusIcon(tr.status, "w-3.5 h-3.5 shrink-0")}
                                      </div>

                                      {/* Visual Prerequisite Dependencies */}
                                      {depNames.length > 0 && (
                                        <div className="text-[9px] bg-slate-50 border border-slate-150/60 rounded p-1.5 space-y-1">
                                          <div className="text-slate-400 font-bold uppercase tracking-wider text-[8px] flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                                            前置条件:
                                          </div>
                                          {depNames.map(name => (
                                            <div key={name} className="truncate text-slate-600 flex items-center gap-1 font-mono">
                                              <ArrowRight className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                              {name}
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      {/* Visual Downstream Dependent Actions */}
                                      {dependentRuns.length > 0 && (
                                        <div className="text-[9px] bg-indigo-50/40 border border-indigo-100/50 rounded p-1.5 space-y-1">
                                          <div className="text-indigo-400 font-bold uppercase tracking-wider text-[8px] flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                                            触发后续:
                                          </div>
                                          {dependentRuns.map(depRun => (
                                            <div key={depRun.id} className="truncate text-indigo-700/80 flex items-center gap-1 font-mono font-medium">
                                              <ArrowRight className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                                              {depRun.taskName}
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      <div className="flex items-center justify-between text-[9px] text-slate-500 font-mono pt-1 border-t border-slate-100/50">
                                        <span className="flex items-center gap-1 truncate max-w-[100px]">
                                          <Server className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                          <span className="truncate">{tr.nodeName ? tr.nodeName.split(' ')[0] : '分配中'}</span>
                                        </span>
                                        <span className="shrink-0">{tr.duration ? `${tr.duration}秒` : tr.status === 'running' ? '运行中' : '等待'}</span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </React.Fragment>
                        ));
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Individual task runs row within the job */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">已编排并行测试用例 ({selectedJob.taskRuns.length})</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {selectedJob.taskRuns.map((tr) => {
                    const isTaskSelected = selectedTaskId === tr.id;
                    return (
                      <button
                        key={tr.id}
                        onClick={() => setSelectedTaskId(tr.id)}
                        className={`text-left p-3 rounded-lg border transition-all flex items-center justify-between gap-2 ${
                          isTaskSelected
                            ? 'bg-slate-100/80 border-slate-300 ring-1 ring-slate-200 font-medium'
                            : 'bg-white border-slate-100 hover:border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-slate-800 truncate" title={String(tr.taskName || '')}>
                            {tr.taskName}
                          </div>
                          <div className="flex items-center gap-1.5 text-[9px] text-slate-500 mt-1 font-mono">
                            <Server className="w-2.5 h-2.5" />
                            <span className="truncate">{tr.nodeName || '等待排队分配...'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-mono text-slate-400">{tr.duration ? `${tr.duration}秒` : ''}</span>
                          {getStatusIcon(tr.status, "w-4 h-4")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live Terminal Log Viewing */}
            {activeTaskDetail ? (
              <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-md flex flex-col h-[400px]">
                {/* Terminal Header bar */}
                <div className="bg-slate-950/80 border-b border-slate-800 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 shrink-0">
                      <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1 ml-2">
                      <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                      console_output:/{activeTaskDetail.taskName.toLowerCase().replace(/ /g, '-')}.log
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Log specs */}
                    {activeTaskDetail.duration && (
                      <span className="text-[10px] font-mono text-slate-500 mr-2 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded-sm">
                        累计耗时: {activeTaskDetail.duration}秒
                      </span>
                    )}

                    <button
                      onClick={handleDownloadLogs}
                      className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800 rounded-md transition-all text-xs flex items-center gap-1.5 px-2.5 py-1 font-mono"
                      title="下载日志"
                    >
                      <Download className="w-3.5 h-3.5" />
                      下载原始日志
                    </button>
                  </div>
                </div>

                {/* Black terminal workspace with code scroll */}
                <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-1.5 select-text bg-slate-950 text-slate-300">
                  {activeTaskDetail.logs.length > 0 ? (
                    activeTaskDetail.logs.map((log, index) => {
                      const timeStr = new Date(log.timestamp).toLocaleTimeString([], { hour12: false });
                      let levelColor = 'text-slate-400';
                      let msgColor = 'text-slate-300';

                      if (log.level === 'error') {
                        levelColor = 'text-red-500 font-bold';
                        msgColor = 'text-red-300';
                      } else if (log.level === 'warn') {
                        levelColor = 'text-amber-500 font-semibold';
                        msgColor = 'text-amber-100';
                      } else if (log.level === 'debug') {
                        levelColor = 'text-indigo-400';
                        msgColor = 'text-slate-500';
                      }

                      return (
                        <div key={index} className="flex items-start gap-3 hover:bg-slate-900/50 py-0.5 px-1 rounded-sm leading-relaxed transition-colors">
                          <span className="text-slate-600 select-none text-[10px] shrink-0 mt-0.5 font-semibold">
                            {timeStr}
                          </span>
                          <span className={`uppercase font-bold text-[10px] px-1.5 py-0.2 rounded-sm select-none border border-current scale-90 shrink-0 ${levelColor}`}>
                            {log.level}
                          </span>
                          <span className={`whitespace-pre-wrap flex-1 break-all font-mono tracking-wide ${msgColor}`}>
                            {log.message}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-1 select-none font-mono">
                      <Terminal className="w-6 h-6 animate-pulse text-slate-600 mb-1" />
                      <span>控制台日志队列为空</span>
                      <span className="text-[10px] text-slate-600">调度器正在分配集群内存缓存块...</span>
                    </div>
                  )}
                  <div ref={terminalEndRef} />
                </div>
              </div>
            ) : (
              <div className="bg-slate-900 rounded-xl border border-slate-800 p-8 text-center text-slate-500 h-[240px] flex flex-col items-center justify-center font-mono space-y-1.5">
                <Terminal className="w-8 h-8 text-slate-600 animate-pulse" />
                <span>当前未选中任何执行任务实例</span>
                <span className="text-[10px] text-slate-600">请在上方点击选择一个具体的测试任务，以流式查看其对应节点的 stdout 日志。</span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-20 bg-white border border-slate-200 rounded-xl">
            <PlayCircle className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h4 className="font-semibold text-slate-800">当前无正在执行或历史构建流水线</h4>
            <p className="text-slate-500 text-xs mt-1">请在“任务管理”选项卡中选择组件并触发一个单点任务或任务组。</p>
          </div>
        )}
      </div>
    </div>
  );
};
