import React from 'react';
import { JobRun, TestTask, Component, BuildNode } from '../types';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, Legend, PieChart, Pie } from 'recharts';
import { TrendingUp, CheckCircle, AlertTriangle, Clock, Server, BarChart3, RotateCw, RefreshCw } from 'lucide-react';

interface AnalyticsReportsProps {
  jobRuns: JobRun[];
  tasks: TestTask[];
  components: Component[];
  nodes: BuildNode[];
}

export const AnalyticsReports: React.FC<AnalyticsReportsProps> = ({
  jobRuns,
  tasks,
  components,
  nodes
}) => {
  // 1. Calculate General Aggregates
  const totalRuns = jobRuns.length;
  const successRuns = jobRuns.filter((j) => j.status === 'success').length;
  const failedRuns = jobRuns.filter((j) => j.status === 'failed').length;
  const abortedRuns = jobRuns.filter((j) => j.status === 'aborted').length;
  const successRate = totalRuns > 0 ? Math.round((successRuns / totalRuns) * 100) : 0;

  const totalDuration = jobRuns.reduce((acc, curr) => acc + (curr.duration || 0), 0);
  const avgDuration = totalRuns > 0 ? Math.round(totalDuration / totalRuns) : 0;

  // 2. Prepare Data for Build Trend Area Chart
  // We reverse history to display chronologically left-to-right
  const trendData = [...jobRuns]
    .reverse()
    .map((run) => ({
      name: `构建 #${run.runNumber}`,
      duration: run.duration || 0,
      successCount: run.taskRuns.filter((tr) => tr.status === 'success').length,
      failedCount: run.taskRuns.filter((tr) => tr.status === 'failed').length,
      status: run.status === 'success' ? 1 : 0
    }));

  // 3. Prepare Data for Component Reliability Bar Chart
  const componentStats = components.map((comp) => {
    // Count tasks belonging to this component
    const compTaskIds = tasks.filter((t) => t.componentId === comp.id).map((t) => t.id);
    
    // Count total executions of these tasks
    let totalExecs = 0;
    let failedExecs = 0;

    jobRuns.forEach((run) => {
      run.taskRuns.forEach((tr) => {
        if (compTaskIds.includes(tr.taskId)) {
          totalExecs++;
          if (tr.status === 'failed') {
            failedExecs++;
          }
        }
      });
    });

    const successExecs = totalExecs - failedExecs;
    const reliability = totalExecs > 0 ? Math.round((successExecs / totalExecs) * 100) : 100;

    return {
      name: comp.name.replace(' Service', '').replace(' Gateway', '').replace(' Connector', '').replace(' Portal', ''),
      total: totalExecs,
      success: successExecs,
      failed: failedExecs,
      reliability
    };
  });

  // 4. Prepare Data for Task Duration Performance Bar Chart
  const durationData = tasks.map((task) => {
    // Collect durations of this task across history
    let sum = 0;
    let count = 0;

    jobRuns.forEach((run) => {
      run.taskRuns.forEach((tr) => {
        if (tr.taskId === task.id && tr.status === 'success') {
          sum += tr.duration || 0;
          count++;
        }
      });
    });

    const averageRealDuration = count > 0 ? Math.round((sum / count) * 10) / 10 : task.averageDuration;

    return {
      name: task.name.substring(0, 16) + (task.name.length > 16 ? '..' : ''),
      avgDuration: averageRealDuration,
      expected: task.averageDuration
    };
  });

  // 5. Node Workloads Distribution Data
  const nodeDistributionData = nodes.map((node) => {
    // Count times this node has run a task across history
    let count = 0;
    jobRuns.forEach((run) => {
      run.taskRuns.forEach((tr) => {
        if (tr.nodeId === node.id) {
          count++;
        }
      });
    });

    return {
      name: node.name.split(' ')[0],
      value: count === 0 && node.status !== 'offline' ? 1 : count // ensure it shows on graph if empty
    };
  });

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#3b82f6'];

  return (
    <div className="space-y-6" id="analytics-view">
      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total executions */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-slate-500 text-xs font-medium uppercase tracking-wider block">测试运行总次数</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{totalRuns}次</span>
            <span className="text-[10px] text-slate-400 mt-0.5 block">集群执行的总构建批次</span>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
        </div>

        {/* Success Rate */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-slate-500 text-xs font-medium uppercase tracking-wider block">流水线测试通过率</span>
            <span className="text-2xl font-bold text-emerald-600 mt-1 block">{successRate}%</span>
            <span className="text-[10px] text-slate-400 mt-0.5 block">{successRuns}次成功 / {failedRuns}次失败</span>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Avg Duration */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-slate-500 text-xs font-medium uppercase tracking-wider block">单次运行平均耗时</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{avgDuration}秒</span>
            <span className="text-[10px] text-slate-400 mt-0.5 block">累计总运行时长: {totalDuration}秒</span>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-lg shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Runner active */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-3xs flex items-center justify-between">
          <div>
            <span className="text-slate-500 text-xs font-medium uppercase tracking-wider block">活跃执行节点数</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">
              {nodes.filter((n) => n.status !== 'offline').length} / {nodes.length}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              当前有 {nodes.filter((n) => n.status === 'busy').length} 个节点正在执行计算
            </span>
          </div>
          <div className="p-3 bg-slate-50 text-slate-600 border border-slate-200 rounded-lg shrink-0">
            <Server className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Recharts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Trend Area Chart (8 Columns) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6 shadow-3xs space-y-4">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">测试流水线运行耗时趋势</h3>
            <p className="text-slate-500 text-xs mt-0.5">连续构建批次的耗时跟踪（秒），展现性能波动趋势</p>
          </div>

          <div className="h-[280px] w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorDuration" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} label={{ value: '时间 (秒)', angle: -90, position: 'insideLeft', offset: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                  labelStyle={{ fontWeight: 'bold', color: '#38bdf8' }}
                />
                <Area type="monotone" dataKey="duration" name="执行耗时 (秒)" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorDuration)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Node distribution Pie Chart (4 Columns) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-6 shadow-3xs space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">各节点测试负载分配比例</h3>
            <p className="text-slate-500 text-xs mt-0.5">测试用例脚本分发到各个工作节点的次数统计</p>
          </div>

          <div className="h-[200px] w-full flex items-center justify-center text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nodeDistributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {nodeDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Pie Legends */}
          <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-slate-100">
            {nodeDistributionData.map((node, index) => (
              <div key={node.name} className="flex items-center gap-1.5 font-medium text-slate-700">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                <span className="truncate">{node.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Component Reliability Bar Chart (6 Columns) */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-6 shadow-3xs space-y-4">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">组件/微服务测试可靠性指数</h3>
            <p className="text-slate-500 text-xs mt-0.5">各个系统组件对应测试脚本运行通过的百分比</p>
          </div>

          <div className="h-[260px] w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={componentStats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} label={{ value: '测试通过率 %', angle: -90, position: 'insideLeft', offset: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                  formatter={(value) => [`${value}%`, '测试可靠性通过率']}
                />
                <Bar dataKey="reliability" radius={[4, 4, 0, 0]}>
                  {componentStats.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.reliability >= 85 ? '#10b981' : entry.reliability >= 60 ? '#f59e0b' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Test Performance Durations (6 Columns) */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-6 shadow-3xs space-y-4">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">测试用例运行效率对比 (秒)</h3>
            <p className="text-slate-500 text-xs mt-0.5">测试脚本的实际平均运行耗时与基线预期耗时对比</p>
          </div>

          <div className="h-[260px] w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={durationData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }} />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Bar dataKey="avgDuration" name="实际平均耗时" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expected" name="预期基线耗时" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
