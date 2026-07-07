import React, { useState } from 'react';
import { Component, TestTask, TaskGroup, UserRole, BuildNode } from '../types';
import { FolderKanban, Play, Plus, Trash2, Code, Clock, Layers, Grid, ListTodo, AlertTriangle, Code2, Check, X, Settings, ShieldCheck, Cpu, GitMerge, Pencil, Download } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';

interface TaskManagementProps {
  components: Component[];
  tasks: TestTask[];
  groups: TaskGroup[];
  nodes: BuildNode[];
  currentRole: UserRole;
  onAddComponent: (comp: Component) => void;
  onDeleteComponent: (id: string) => void;
  onAddTask: (task: TestTask) => void;
  onUpdateTask: (task: TestTask) => void;
  onDeleteTask: (id: string) => void;
  onAddGroup: (group: TaskGroup) => void;
  onUpdateGroup: (group: TaskGroup) => void;
  onDeleteGroup: (id: string) => void;
  onTriggerExecution: (type: 'single' | 'group', targetId: string, includeDeps?: boolean) => void;
  onImportConfig?: (tasks: TestTask[], groups: TaskGroup[], components?: Component[]) => void;
  onBatchUpdateTasks?: (updatedTasks: TestTask[]) => void;
  hasPermission?: (permission: string) => boolean;
}

const resolveGroupDependencies = (explicitIds: string[], allTasks: TestTask[]): { allIds: string[], passiveIds: string[] } => {
  const visited = new Set<string>();
  const allIds: string[] = [];

  const dfs = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);

    const task = allTasks.find(t => t.id === id);
    if (!task) return;

    // Resolve dependencies first
    const deps = task.dependencies || [];
    for (const depId of deps) {
      dfs(depId);
    }

    if (!allIds.includes(id)) {
      allIds.push(id);
    }
  };

  for (const id of explicitIds) {
    dfs(id);
  }

  const passiveIds = allIds.filter(id => !explicitIds.includes(id));
  return { allIds, passiveIds };
};

export const TaskManagement: React.FC<TaskManagementProps> = ({
  components,
  tasks,
  groups,
  nodes,
  currentRole,
  onAddComponent,
  onDeleteComponent,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onAddGroup,
  onUpdateGroup,
  onDeleteGroup,
  onTriggerExecution,
  onImportConfig,
  onBatchUpdateTasks,
  hasPermission
}) => {
  const [activeTab, setActiveTab] = useState<'components' | 'groups'>('components');
  const [selectedCompId, setSelectedCompId] = useState<string>(components[0]?.id || '');
  const [importSuccessMessage, setImportSuccessMessage] = useState('');

  // Custom Confirm Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // Forms Visibility States
  const [showCompForm, setShowCompForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showGroupForm, setShowGroupForm] = useState(false);

  // Component Form State
  const [compName, setCompName] = useState('');
  const [compDesc, setCompDesc] = useState('');

  // Task Form State
  const [taskName, setTaskName] = useState('');
  const [taskCmd, setTaskCmd] = useState('');
  const [taskTimeout, setTaskTimeout] = useState(60);
  const [taskAvgDur, setTaskAvgDur] = useState(10);
  const [taskDesc, setTaskDesc] = useState('');
  const [allowedNodeIds, setAllowedNodeIds] = useState<string[]>([]);
  const [taskDeps, setTaskDeps] = useState<string[]>([]);

  // Task Configuration Form State (editing existing task)
  const [configuringTaskId, setConfiguringTaskId] = useState<string | null>(null);
  const [editAllowedNodeIds, setEditAllowedNodeIds] = useState<string[]>([]);
  const [editTaskDeps, setEditTaskDeps] = useState<string[]>([]);

  // Group Form State
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  // Dependency confirmation modal state
  const [depConfirmTask, setDepConfirmTask] = useState<TestTask | null>(null);

  // Batch tasks selection and configuration state
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [batchSelectedTaskIds, setBatchSelectedTaskIds] = useState<string[]>([]);
  const [batchNodesToApply, setBatchNodesToApply] = useState<string[]>([]);

  const toggleBatchTaskSelection = (taskId: string) => {
    if (batchSelectedTaskIds.includes(taskId)) {
      setBatchSelectedTaskIds(batchSelectedTaskIds.filter(id => id !== taskId));
    } else {
      setBatchSelectedTaskIds([...batchSelectedTaskIds, taskId]);
    }
  };

  const handleApplyBatchNodes = (mode: 'append' | 'replace') => {
    if (batchSelectedTaskIds.length === 0) return;

    const updatedTasksList = tasks.map(t => {
      if (batchSelectedTaskIds.includes(t.id)) {
        let newAllowed: string[];
        if (mode === 'replace') {
          newAllowed = [...batchNodesToApply];
        } else {
          const existing = t.allowedNodeIds || [];
          newAllowed = Array.from(new Set([...existing, ...batchNodesToApply]));
        }
        return {
          ...t,
          allowedNodeIds: newAllowed
        };
      }
      return t;
    });

    const affectedTasks = updatedTasksList.filter(t => batchSelectedTaskIds.includes(t.id));
    if (onBatchUpdateTasks) {
      onBatchUpdateTasks(affectedTasks);
    } else {
      affectedTasks.forEach(t => onUpdateTask(t));
    }

    // Reset selection & state
    setBatchSelectedTaskIds([]);
    setBatchNodesToApply([]);
    alert('已成功批量应用执行节点配置！');
  };

  const isAdmin = currentRole === 'admin';
  const isGuest = currentRole === 'guest';

  const canManageComponent = hasPermission ? hasPermission('component:manage') : currentRole === 'admin';
  const canCreateTask = (compId: string) => hasPermission ? hasPermission(`task:create:${compId}`) : currentRole === 'admin';
  const canEditTask = (compId: string) => hasPermission ? hasPermission(`task:edit:${compId}`) : currentRole === 'admin';
  const canDeleteTask = (compId: string) => hasPermission ? hasPermission(`task:delete:${compId}`) : currentRole === 'admin';
  const canRunTask = (compId: string) => hasPermission ? hasPermission(`task:run:${compId}`) : currentRole !== 'guest';

  // Handlers for creating items
  const handleCreateComponent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName) return;

    const newComp: Component = {
      id: `c-${Date.now()}`,
      name: compName,
      description: compDesc,
      createdAt: new Date().toISOString()
    };

    onAddComponent(newComp);
    setCompName('');
    setCompDesc('');
    setShowCompForm(false);
    setSelectedCompId(newComp.id);
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskName || !taskCmd || !selectedCompId) return;

    const newTask: TestTask = {
      id: `t-${Date.now()}`,
      name: taskName,
      componentId: selectedCompId,
      command: taskCmd,
      timeout: Number(taskTimeout) || 60,
      averageDuration: Number(taskAvgDur) || 10,
      description: taskDesc,
      createdAt: new Date().toISOString(),
      allowedNodeIds: allowedNodeIds,
      dependencies: taskDeps
    };

    onAddTask(newTask);
    setTaskName('');
    setTaskCmd('');
    setTaskTimeout(60);
    setTaskAvgDur(10);
    setTaskDesc('');
    setAllowedNodeIds([]);
    setTaskDeps([]);
    setShowTaskForm(false);
  };

  const handleSaveTaskConfig = (taskId: string) => {
    const taskObj = tasks.find(t => t.id === taskId);
    if (!taskObj) return;

    onUpdateTask({
      ...taskObj,
      allowedNodeIds: editAllowedNodeIds,
      dependencies: editTaskDeps
    });
    setConfiguringTaskId(null);
  };

  const handleTriggerTaskClick = (task: TestTask) => {
    if (isGuest) return;
    if (task.dependencies && task.dependencies.length > 0) {
      setDepConfirmTask(task);
    } else {
      onTriggerExecution('single', task.id, false);
    }
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName || selectedTaskIds.length === 0) return;

    const { allIds: resolvedTaskIds } = resolveGroupDependencies(selectedTaskIds, tasks);

    if (editingGroupId) {
      const existingGroup = groups.find(g => g.id === editingGroupId);
      if (existingGroup) {
        onUpdateGroup({
          ...existingGroup,
          name: groupName,
          description: groupDesc,
          taskIds: resolvedTaskIds,
          explicitTaskIds: selectedTaskIds,
        });
      }
    } else {
      const newGroup: TaskGroup = {
        id: `g-${Date.now()}`,
        name: groupName,
        description: groupDesc,
        taskIds: resolvedTaskIds,
        explicitTaskIds: selectedTaskIds,
        createdAt: new Date().toISOString()
      };
      onAddGroup(newGroup);
    }

    setGroupName('');
    setGroupDesc('');
    setSelectedTaskIds([]);
    setEditingGroupId(null);
    setShowGroupForm(false);
  };

  const toggleTaskInGroup = (taskId: string) => {
    if (selectedTaskIds.includes(taskId)) {
      setSelectedTaskIds(selectedTaskIds.filter(id => id !== taskId));
    } else {
      setSelectedTaskIds([...selectedTaskIds, taskId]);
    }
  };

  const downloadTemplate = () => {
    const template = {
      components: [
        {
          id: "c-auth-imported",
          name: "Imported Authentication Service",
          description: "User authentication, JWT tokens, OAuth, and session management"
        }
      ],
      tasks: [
        {
          id: "t-auth-unit-imported",
          name: "Auth Module Unit Tests (Imported)",
          componentId: "c-auth-imported",
          command: "npm run test:unit --workspace=auth",
          timeout: 60,
          averageDuration: 8,
          description: "Runs unit tests for auth endpoints and helpers with Jest",
          dependencies: [],
          allowedNodeIds: ["n-master", "n-worker-01"]
        }
      ],
      groups: [
        {
          id: "g-smoke-imported",
          name: "Core Smoke Test Suite (Imported)",
          description: "Fast, critical checks across all services to verify basic environment health.",
          taskIds: ["t-auth-unit-imported"]
        }
      ]
    };

    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = "pipeline-task-config-template.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const config = JSON.parse(text);

        let importedComps: Component[] = [];
        let importedTasks: TestTask[] = [];
        let importedGroups: TaskGroup[] = [];

        if (Array.isArray(config)) {
          importedTasks = config;
        } else {
          importedComps = config.components || [];
          importedTasks = config.tasks || [];
          importedGroups = config.groups || [];
        }

        if (importedTasks.length === 0 && importedGroups.length === 0 && importedComps.length === 0) {
          alert('配置文件中未找到任何有效的系统组件、任务或任务组定义。');
          return;
        }

        const now = new Date().toISOString();
        const validatedComps = importedComps.map((c: any, i: number) => {
          if (!c.name) {
            throw new Error(`组件索引 ${i} 缺少必要的 "name" 属性。`);
          }
          return {
            id: c.id || `c-imported-${Date.now()}-${i}`,
            name: c.name,
            description: c.description || '',
            createdAt: c.createdAt || now
          };
        });

        const validatedTasks = importedTasks.map((t: any, i: number) => {
          if (!t.name || !t.command) {
            throw new Error(`任务索引 ${i} 缺少必要的 "name" 或 "command" 属性。`);
          }
          return {
            id: t.id || `t-imported-${Date.now()}-${i}`,
            name: t.name,
            componentId: t.componentId || (validatedComps[0]?.id) || selectedCompId || components[0]?.id || 'c-auth-imported',
            command: t.command,
            timeout: Number(t.timeout) || 60,
            averageDuration: Number(t.averageDuration) || 10,
            description: t.description || '',
            createdAt: t.createdAt || now,
            allowedNodeIds: Array.isArray(t.allowedNodeIds) ? t.allowedNodeIds : [],
            dependencies: Array.isArray(t.dependencies) ? t.dependencies : []
          };
        });

        const validatedGroups = importedGroups.map((g: any, i: number) => {
          if (!g.name || !Array.isArray(g.taskIds)) {
            throw new Error(`任务组索引 ${i} 缺少必要的 "name" 或 "taskIds" 属性。`);
          }
          return {
            id: g.id || `g-imported-${Date.now()}-${i}`,
            name: g.name,
            description: g.description || '',
            taskIds: g.taskIds,
            explicitTaskIds: g.explicitTaskIds || g.taskIds,
            createdAt: g.createdAt || now
          };
        });

        if (onImportConfig) {
          onImportConfig(validatedTasks, validatedGroups, validatedComps);
          setImportSuccessMessage(`成功导入配置：${validatedComps.length} 个组件，${validatedTasks.length} 个测试任务，${validatedGroups.length} 个任务组。`);
          setTimeout(() => setImportSuccessMessage(''), 8000);
        }
      } catch (err: any) {
        alert(`导入配置文件失败: ${err?.message || 'JSON 格式解析错误'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Filter tasks based on component selection
  const filteredTasks = tasks.filter(t => t.componentId === selectedCompId);
  const activeComp = components.find(c => c.id === selectedCompId);

  return (
    <div className="space-y-6" id="task-management-view">
      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('components')}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'components'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FolderKanban className="w-4 h-4" />
          组件与单点任务
        </button>
        <button
          onClick={() => setActiveTab('groups')}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'groups'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Grid className="w-4 h-4" />
          任务分组与批量执行
        </button>
      </div>

      {/* Configuration Import/Export Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Settings className="w-4 h-4 text-indigo-600" />
              流水线任务配置导入 (Pipeline Task Config Import)
            </h3>
            <p className="text-xs text-slate-500">
              支持通过 JSON 配置文件一键批量导入或覆盖系统服务组件、测试任务以及依赖配置。
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={downloadTemplate}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              下载 JSON 配置模板
            </button>
            {canManageComponent ? (
              <label className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-2xs">
                <Plus className="w-3.5 h-3.5" />
                导入 JSON 配置文件
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </label>
            ) : (
              <span className="text-[11px] text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                仅限组件管理员可导入配置
              </span>
            )}
          </div>
        </div>

        {importSuccessMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-semibold animate-in fade-in duration-200 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{importSuccessMessage}</span>
          </div>
        )}
      </div>

      {/* COMPONENT AND SINGLE TASK TAB */}
      {activeTab === 'components' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Component Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-3xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-slate-500" />
                  系统组件服务列表 ({components.length})
                </h3>
                {canManageComponent && (
                  <button
                    onClick={() => setShowCompForm(!showCompForm)}
                    className="p-1 text-indigo-600 hover:bg-indigo-50 border border-indigo-100 rounded-md transition-colors cursor-pointer"
                    title="添加系统组件"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Add Component Inline Form */}
              {showCompForm && canManageComponent && (
                <form onSubmit={handleCreateComponent} className="mb-4 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 uppercase mb-0.5">组件/服务名称</label>
                    <input
                      type="text"
                      required
                      placeholder="例如: 认证服务 (Auth Service)"
                      value={compName}
                      onChange={(e) => setCompName(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 uppercase mb-0.5">功能说明描述</label>
                    <textarea
                      placeholder="例如: 处理网关鉴权与 Token 生命周期管理"
                      value={compDesc}
                      onChange={(e) => setCompDesc(e.target.value)}
                      rows={2}
                      className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded bg-white resize-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setShowCompForm(false)}
                      className="px-2 py-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium cursor-pointer"
                    >
                      保存组件
                    </button>
                  </div>
                </form>
              )}

              {/* Component Buttons List */}
              <div className="space-y-1.5">
                {components.map((comp) => {
                  const compTaskCount = tasks.filter(t => t.componentId === comp.id).length;
                  const isSelected = selectedCompId === comp.id;
                  return (
                    <div
                      key={comp.id}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-all ${
                        isSelected
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-950 font-medium'
                          : 'bg-white border-slate-100 hover:border-slate-200 text-slate-700'
                      }`}
                    >
                      <button
                        onClick={() => setSelectedCompId(comp.id)}
                        className="flex-1 text-left cursor-pointer"
                      >
                        <div className="text-sm font-semibold truncate">{comp.name}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px] mt-0.5">
                          {comp.description || '暂无功能说明'}
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0 text-right">
                        <span className={`text-[10px] px-1.5 py-0.5 font-mono rounded-sm ${
                          isSelected ? 'bg-indigo-200 text-indigo-900' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {compTaskCount} 个任务
                        </span>
                        {canManageComponent && components.length > 1 && (
                          <button
                            onClick={() => {
                              setConfirmModal({
                                isOpen: true,
                                title: '删除系统组件',
                                message: `确定要删除组件“${comp.name}”吗？这将会一并彻底移除该组件下的所有测试任务！此操作无法撤销。`,
                                onConfirm: () => {
                                  onDeleteComponent(comp.id);
                                  if (isSelected) {
                                    setSelectedCompId(components.find(c => c.id !== comp.id)?.id || '');
                                  }
                                  setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                }
                              });
                            }}
                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            title="删除系统组件"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Tasks belonging to selected Component */}
          <div className="lg:col-span-8 space-y-4">
            {activeComp ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-3xs space-y-6">
                {/* Component Detail and Add Task Trigger */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-base">{activeComp.name} 测试任务列表</h3>
                    <p className="text-slate-500 text-xs mt-0.5">{activeComp.description || '该系统组件暂无详细规约描述'}</p>
                  </div>
                  {canCreateTask(activeComp.id) || canEditTask(activeComp.id) ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canEditTask(activeComp.id) && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextMode = !isBatchMode;
                            setIsBatchMode(nextMode);
                            if (!nextMode) {
                              setBatchSelectedTaskIds([]);
                              setBatchNodesToApply([]);
                            }
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                            isBatchMode
                              ? 'bg-indigo-600 border-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                              : 'bg-white border-slate-250 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          {isBatchMode ? '退出批量配置' : '批量配置节点'}
                        </button>
                      )}

                      {canCreateTask(activeComp.id) && (
                        <button
                          type="button"
                          onClick={() => setShowTaskForm(!showTaskForm)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-sm cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          新增测试任务
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 bg-slate-50 border border-slate-200 px-2 py-1.5 rounded-md flex items-center gap-1 shrink-0">
                      <AlertTriangle className="w-3 h-3 text-amber-500" />
                      当前服务组件的编辑权限未向您开放
                    </div>
                  )}
                </div>

                {/* Add Task Form Overlay/Inline */}
                {showTaskForm && canCreateTask(activeComp.id) && (
                  <form onSubmit={handleCreateTask} className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4 animate-in fade-in slide-in-from-top-4 duration-150">
                    <div className="border-b border-slate-200 pb-2">
                      <h4 className="text-xs font-semibold text-slate-800">新建测试任务规约 (Task Spec)</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">测试任务名称</label>
                        <input
                          type="text"
                          required
                          placeholder="例如: 核心路由负载鉴权极限测试"
                          value={taskName}
                          onChange={(e) => setTaskName(e.target.value)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">命令行启动命令 (Bash / CLI Execution Command)</label>
                        <input
                          type="text"
                          required
                          placeholder="例如: npm run test:security --env=prod"
                          value={taskCmd}
                          onChange={(e) => setTaskCmd(e.target.value)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg font-mono bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">超时阀值 (秒)</label>
                        <input
                          type="number"
                          required
                          min="10"
                          value={taskTimeout}
                          onChange={(e) => setTaskTimeout(parseInt(e.target.value) || 60)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">预期运行时长 (秒)</label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={taskAvgDur}
                          onChange={(e) => setTaskAvgDur(parseInt(e.target.value) || 10)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">任务详细描述及预期控制台输出说明</label>
                        <textarea
                          placeholder="该测试脚本具体验证哪些微服务功能、组件或数据库合规接口？"
                          value={taskDesc}
                          onChange={(e) => setTaskDesc(e.target.value)}
                          rows={2}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white resize-y"
                        />
                      </div>

                      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-4">
                        {/* 1. Executable Environment (Nodes Selection) */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                            <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                            可执行环境列表 (不选默认全节点支持)
                          </label>
                          <div className="border border-slate-200 rounded-lg p-2.5 max-h-[140px] overflow-y-auto space-y-1.5 bg-white">
                            <label className="flex items-center gap-2 text-xs text-slate-800 font-semibold hover:text-slate-900 cursor-pointer pb-1.5 border-b border-slate-100">
                              <input
                                type="checkbox"
                                checked={nodes.length > 0 && allowedNodeIds.length === nodes.length}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setAllowedNodeIds(nodes.map(n => n.id));
                                  } else {
                                    setAllowedNodeIds([]);
                                  }
                                }}
                                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                              />
                              <span>全部环境 (All Environments)</span>
                            </label>
                            {nodes.map((n) => {
                              const isChecked = allowedNodeIds.includes(n.id);
                              return (
                                <label key={n.id} className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer pt-0.5">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setAllowedNodeIds([...allowedNodeIds, n.id]);
                                      } else {
                                        setAllowedNodeIds(allowedNodeIds.filter(id => id !== n.id));
                                      }
                                    }}
                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                  />
                                  <div className="truncate">
                                    <span className="font-medium">{n.name}</span>
                                    <span className="text-[10px] text-slate-400 block">{n.ip} • {n.os}</span>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. Prerequisite Tasks (Dependencies Selection) */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                            <GitMerge className="w-3.5 h-3.5 text-indigo-500" />
                            前置依赖任务 (Prerequisite Tasks)
                          </label>
                          <div className="border border-slate-200 rounded-lg p-2.5 max-h-[140px] overflow-y-auto space-y-1.5 bg-white">
                            {tasks.length > 0 ? (
                              tasks.map((t) => {
                                const isChecked = taskDeps.includes(t.id);
                                return (
                                  <label key={t.id} className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          setTaskDeps([...taskDeps, t.id]);
                                        } else {
                                          setTaskDeps(taskDeps.filter(id => id !== t.id));
                                        }
                                      }}
                                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                        disabled={t.id === configuringTaskId}
                                    />
                                    <div className="truncate">
                                      <span className="font-medium">{t.name}</span>
                                      <span className="text-[10px] text-slate-400 block">ID: {t.id}</span>
                                    </div>
                                  </label>
                                );
                              })
                            ) : (
                              <div className="text-slate-400 text-[11px] py-4 text-center">暂无可选择的前置任务</div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setShowTaskForm(false)}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 bg-white cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium shadow-sm cursor-pointer"
                      >
                        注册测试任务
                      </button>
                    </div>
                  </form>
                )}

                {/* Tasks List */}
                {filteredTasks.length > 0 ? (
                  <div className="space-y-4">
                    {/* Batch Mode Guide & Controls Header */}
                    {isAdmin && isBatchMode && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3 shadow-3xs animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-150">
                          <div className="flex items-center gap-2">
                            <div className="p-2 bg-indigo-100 rounded-lg text-indigo-700">
                              <Layers className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-xs font-bold text-slate-800 block">
                                批量环境节点配置模式已启用
                              </span>
                              <span className="text-[10px] text-slate-500 block">
                                💡 提示：您可以直接点击下方测试任务卡片的任意空白处来快速勾选/取消勾选。
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const allFilteredIds = filteredTasks.map(t => t.id);
                                const isAllSelected = allFilteredIds.every(id => batchSelectedTaskIds.includes(id));
                                if (isAllSelected) {
                                  setBatchSelectedTaskIds(batchSelectedTaskIds.filter(id => !allFilteredIds.includes(id)));
                                } else {
                                  setBatchSelectedTaskIds(Array.from(new Set([...batchSelectedTaskIds, ...allFilteredIds])));
                                }
                              }}
                              className="text-xs text-indigo-700 hover:text-indigo-800 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {filteredTasks.every(t => batchSelectedTaskIds.includes(t.id)) ? '取消当前全选' : '一键全选当前组件任务'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setBatchSelectedTaskIds([]);
                                setBatchNodesToApply([]);
                              }}
                              className="text-xs text-slate-500 hover:text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors"
                            >
                              清空已选
                            </button>
                          </div>
                        </div>

                        {batchSelectedTaskIds.length === 0 ? (
                          <div className="py-2.5 px-3 bg-indigo-50/40 text-indigo-950 text-[11px] rounded-lg border border-indigo-100/50 flex items-center gap-2">
                            <span className="flex h-2 w-2 relative">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                            </span>
                            <span>请从下方列表中选择测试任务（已选择 0 项）</span>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-700 space-y-1.5">
                            <div className="font-semibold flex items-center gap-1">
                              已选中以下 {batchSelectedTaskIds.length} 个自动化测试任务：
                            </div>
                            <div className="flex flex-wrap gap-1.5 max-h-[85px] overflow-y-auto p-2 bg-white rounded-lg border border-slate-200">
                              {tasks
                                .filter(t => batchSelectedTaskIds.includes(t.id))
                                .map(t => (
                                  <span key={t.id} className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-[10px] font-semibold px-2 py-0.5 rounded-md border border-indigo-100">
                                    <ListTodo className="w-3 h-3 text-indigo-500" />
                                    {t.name}
                                  </span>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Batch Action Dashboard Panel */}
                    {isAdmin && isBatchMode && batchSelectedTaskIds.length > 0 && (
                      <div className="bg-gradient-to-r from-indigo-50 to-indigo-50/60 border-2 border-indigo-200 rounded-2xl p-5 space-y-5 shadow-sm animate-in fade-in slide-in-from-top-4 duration-150">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-indigo-100/70">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 items-center justify-center bg-indigo-600 text-white rounded-xl shadow-xs font-bold font-mono text-xs">
                              {batchSelectedTaskIds.length}
                            </div>
                            <div>
                              <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">批量可执行节点分配中心</h4>
                              <p className="text-[10px] text-slate-500">对选中的 {batchSelectedTaskIds.length} 个任务进行批量的可执行环境配置</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setBatchSelectedTaskIds([]);
                              setBatchNodesToApply([]);
                            }}
                            className="text-xs text-slate-600 hover:text-slate-800 font-semibold px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 cursor-pointer shadow-3xs transition-colors"
                          >
                            重置选择
                          </button>
                        </div>

                        {/* Step 1: Target Node Grid Selector */}
                        <div className="space-y-2">
                          <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <Cpu className="w-4 h-4 text-indigo-600" />
                            选择要映射的目标环境节点 (Target Build Nodes)
                          </label>
                          {nodes.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                              {nodes.map((n) => {
                                const isChecked = batchNodesToApply.includes(n.id);
                                let statusColor = 'bg-slate-400';
                                if (n.status === 'idle') statusColor = 'bg-emerald-500 animate-pulse';
                                if (n.status === 'busy') statusColor = 'bg-amber-500';

                                return (
                                  <div
                                    key={n.id}
                                    onClick={() => {
                                      if (isChecked) {
                                        setBatchNodesToApply(batchNodesToApply.filter(id => id !== n.id));
                                      } else {
                                        setBatchNodesToApply([...batchNodesToApply, n.id]);
                                      }
                                    }}
                                    className={`relative border rounded-xl p-3 cursor-pointer select-none transition-all flex flex-col justify-between gap-2.5 ${
                                      isChecked
                                        ? 'border-indigo-500 bg-white ring-2 ring-indigo-500/10 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-350 hover:bg-slate-50/55'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-1.5">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${statusColor}`} />
                                          <span className="font-bold text-slate-800 text-xs truncate block">{n.name}</span>
                                        </div>
                                        <span className="text-[10px] text-slate-400 font-mono block mt-0.5">{n.ip}</span>
                                      </div>
                                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                                        isChecked ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'
                                      }`}>
                                        {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-[9px] font-mono text-slate-500 pt-1 border-t border-slate-100">
                                      <span className="bg-slate-100 px-1 py-0.5 rounded capitalize">{n.os}</span>
                                      {n.arch && <span className="bg-slate-100 px-1 py-0.5 rounded">{n.arch}</span>}
                                      {n.executorCount > 0 && (
                                        <span className="text-slate-400">核数: {n.executorCount}</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="text-center py-5 bg-white border border-slate-200 rounded-xl text-slate-400 text-xs">
                              当前系统内暂无可用的执行环境节点。
                            </div>
                          )}
                        </div>

                        {/* Step 2: Action modes & submission */}
                        <div className="bg-white/60 rounded-xl p-4 border border-indigo-100 space-y-4">
                          <div className="text-xs text-slate-700 space-y-1 leading-relaxed">
                            <span className="font-bold text-slate-900 block">💡 模式操作指引：</span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                              <div className="p-2.5 bg-white rounded-lg border border-slate-150 text-[11px] space-y-1">
                                <span className="font-bold text-indigo-700 flex items-center gap-1">
                                  ➕ 追加模式 (Append Mode)
                                </span>
                                <span className="text-slate-500 block text-[10px]">
                                  保持被选任务的原有节点配置不变，仅将下方勾选的节点追加补充进列表中。
                                </span>
                              </div>
                              <div className="p-2.5 bg-white rounded-lg border border-slate-150 text-[11px] space-y-1">
                                <span className="font-bold text-indigo-700 flex items-center gap-1">
                                  🔄 覆盖模式 (Replace Mode)
                                </span>
                                <span className="text-slate-500 block text-[10px]">
                                  彻底丢弃被选任务现有的所有节点白名单，完全用下方选择的节点取而代之。
                                </span>
                              </div>
                            </div>
                            {batchNodesToApply.length === 0 && (
                              <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-2.5 mt-2 font-medium">
                                ⚠️ 当前未勾选任何节点。如使用【覆盖模式】，该操作将使选中的任务支持在“所有环境节点 (Universal)”中运行。
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <div className="text-xs font-semibold text-slate-600">
                              已选择节点: {batchNodesToApply.length > 0 ? (
                                <span className="text-indigo-600 font-bold font-mono">{batchNodesToApply.length} 个环境</span>
                              ) : (
                                <span className="text-slate-500 font-medium">支持全部节点 (Universal)</span>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleApplyBatchNodes('append')}
                                className="px-4 py-2 bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-700 rounded-xl text-xs font-bold transition-all shadow-3xs cursor-pointer"
                              >
                                追加选中环境
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplyBatchNodes('replace')}
                                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow cursor-pointer"
                              >
                                覆盖并替换现有配置
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {filteredTasks.map((task) => {
                      // Find which groups this task belongs to
                      const linkedGroups = groups.filter(g => g.taskIds.includes(task.id));

                      if (configuringTaskId === task.id) {
                        return (
                          <div key={task.id} className="border-2 border-indigo-500 rounded-xl p-5 bg-indigo-50/20 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-4 duration-150">
                            <div className="flex items-center justify-between pb-2 border-b border-indigo-100">
                              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                                <Settings className="w-4 h-4 text-indigo-600" />
                                配置环境与依赖: {task.name}
                              </div>
                              <button
                                type="button"
                                onClick={() => setConfiguringTaskId(null)}
                                className="p-1 hover:bg-slate-200 rounded text-slate-400 hover:text-slate-600"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {/* Edit Executable Environment */}
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                                  <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                                  可执行环境列表 (不选默认全节点支持)
                                </label>
                                <div className="border border-slate-200 rounded-lg p-2.5 max-h-[140px] overflow-y-auto space-y-1.5 bg-white">
                                  <label className="flex items-center gap-2 text-xs text-slate-800 font-semibold hover:text-slate-900 cursor-pointer pb-1.5 border-b border-slate-100">
                                    <input
                                      type="checkbox"
                                      checked={nodes.length > 0 && editAllowedNodeIds.length === nodes.length}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          setEditAllowedNodeIds(nodes.map(n => n.id));
                                        } else {
                                          setEditAllowedNodeIds([]);
                                        }
                                      }}
                                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    <span>全部环境 (All Environments)</span>
                                  </label>
                                  {nodes.map((n) => {
                                    const isChecked = editAllowedNodeIds.includes(n.id);
                                    return (
                                      <label key={n.id} className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer pt-0.5">
                                        <input
                                          type="checkbox"
                                          checked={isChecked}
                                          onChange={(e) => {
                                            if (e.target.checked) {
                                              setEditAllowedNodeIds([...editAllowedNodeIds, n.id]);
                                            } else {
                                              setEditAllowedNodeIds(editAllowedNodeIds.filter(id => id !== n.id));
                                            }
                                          }}
                                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        <div className="truncate">
                                          <span className="font-medium">{n.name}</span>
                                          <span className="text-[10px] text-slate-400 block">{n.ip} • {n.os}</span>
                                        </div>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Edit Dependencies */}
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                                  <GitMerge className="w-3.5 h-3.5 text-indigo-500" />
                                  前置依赖任务 (Prerequisite Tasks)
                                </label>
                                <div className="border border-slate-200 rounded-lg p-2.5 max-h-[140px] overflow-y-auto space-y-1.5 bg-white">
                                  {tasks.filter(t => t.id !== task.id).map((t) => {
                                    const isChecked = editTaskDeps.includes(t.id);
                                    return (
                                      <label key={t.id} className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={isChecked}
                                          onChange={(e) => {
                                            if (e.target.checked) {
                                              setEditTaskDeps([...editTaskDeps, t.id]);
                                            } else {
                                              setEditTaskDeps(editTaskDeps.filter(id => id !== t.id));
                                            }
                                          }}
                                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        <div className="truncate">
                                          <span className="font-medium">{t.name}</span>
                                          <span className="text-[10px] text-slate-400 block">ID: {t.id}</span>
                                        </div>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs">
                              <button
                                type="button"
                                onClick={() => setConfiguringTaskId(null)}
                                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 bg-white cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveTaskConfig(task.id)}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium shadow-sm cursor-pointer"
                              >
                                保存配置
                              </button>
                            </div>
                          </div>
                        );
                      }

                      const isSelectedInBatch = batchSelectedTaskIds.includes(task.id);

                      return (
                        <div
                          key={task.id}
                          onClick={(e) => {
                            if (isBatchMode && canEditTask(activeComp.id)) {
                              const target = e.target as HTMLElement;
                              // Do not toggle selection if clicking on nested action buttons or links
                              if (target.closest('button') || target.closest('a') || target.closest('input')) {
                                return;
                              }
                              toggleBatchTaskSelection(task.id);
                            }
                          }}
                          className={`border rounded-xl p-4 transition-all flex flex-col xl:flex-row xl:items-center justify-between gap-4 shadow-3xs ${
                            isBatchMode && canEditTask(activeComp.id)
                              ? 'cursor-pointer select-none hover:shadow-xs'
                              : ''
                          } ${
                            isBatchMode && isSelectedInBatch
                              ? 'border-indigo-500 bg-indigo-50/25 ring-1 ring-indigo-500/10 shadow-xs'
                              : 'border-slate-200 hover:border-slate-300 bg-slate-50/20 hover:bg-slate-50/50'
                          }`}
                        >
                          {canEditTask(activeComp.id) && isBatchMode && (
                            <div className="flex items-center shrink-0 pr-1 select-none">
                              <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                                isSelectedInBatch
                                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                                  : 'border-slate-300 bg-white hover:border-slate-400'
                              }`}>
                                {isSelectedInBatch && (
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                )}
                              </div>
                            </div>
                          )}
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-semibold text-slate-900 text-sm">{task.name}</h4>
                              <span className="text-[10px] px-1.5 py-0.5 font-mono rounded bg-slate-100 text-slate-600 border border-slate-200">
                                {task.id}
                              </span>
                            </div>

                            <p className="text-xs text-slate-500 line-clamp-2 max-w-[550px]">
                              {task.description || '此自动化任务暂无描述说明。'}
                            </p>

                            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-mono bg-slate-100/80 px-2 py-1 rounded-md max-w-fit border border-slate-150">
                              <Code className="w-3.5 h-3.5 text-indigo-500" />
                              <span className="truncate">{task.command}</span>
                            </div>

                            {/* Resource Spec and Environments Row */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px] text-slate-500 border-b border-slate-100 pb-2 mb-2">
                              <span className="flex items-center gap-1 font-medium">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                超时设置: {task.timeout}秒
                              </span>
                              <span className="flex items-center gap-1">
                                <Play className="w-3.5 h-3.5 text-slate-400" />
                                计划预计时长: {task.averageDuration}秒
                              </span>

                              {linkedGroups.length > 0 && (
                                <div className="flex items-center gap-1 flex-wrap">
                                  <span className="text-slate-400 font-normal">归属套件组:</span>
                                  {linkedGroups.map(g => (
                                    <span key={g.id} className="bg-indigo-50 text-indigo-700 text-[10px] px-1.5 py-0.5 rounded-sm border border-indigo-100">
                                      {g.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Compatible Environments and Dependencies badges */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px]">
                              <div className="flex items-center gap-1.5 text-slate-500">
                                <Cpu className="w-3.5 h-3.5 text-slate-400" />
                                <span>可执行环境:</span>
                                {task.allowedNodeIds && task.allowedNodeIds.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {task.allowedNodeIds.map(nid => {
                                      const n = nodes.find(node => node.id === nid);
                                      return (
                                        <span key={nid} className="bg-slate-100 text-slate-700 text-[10px] px-1.5 py-0.5 rounded border border-slate-200">
                                          {n ? `${n.name} (${n.os})` : nid}
                                        </span>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <span className="text-emerald-600 font-medium bg-emerald-50 border border-emerald-150 px-1.5 py-0.5 rounded text-[10px]">所有节点支持 (Universal)</span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 text-slate-500">
                                <GitMerge className="w-3.5 h-3.5 text-slate-400" />
                                <span>依赖关系:</span>
                                {task.dependencies && task.dependencies.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {task.dependencies.map(did => {
                                      const d = tasks.find(t => t.id === did);
                                      return (
                                        <span key={did} className="bg-amber-50 text-amber-800 text-[10px] px-1.5 py-0.5 rounded border border-amber-150 font-medium">
                                          {d ? d.name : did}
                                        </span>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 text-[10px]">无前置依赖</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Execute Trigger and Controls */}
                          <div className="flex items-center gap-2 self-end xl:self-center shrink-0">
                            {canEditTask(activeComp.id) && (
                              <button
                                onClick={() => {
                                  setEditAllowedNodeIds(task.allowedNodeIds || []);
                                  setEditTaskDeps(task.dependencies || []);
                                  setConfiguringTaskId(task.id);
                                }}
                                className="p-2 border border-slate-200 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                title="配置执行环境与前置依赖"
                              >
                                <Settings className="w-4 h-4" />
                              </button>
                            )}

                            {canDeleteTask(activeComp.id) && (
                              <button
                                onClick={() => {
                                  setConfirmModal({
                                    isOpen: true,
                                    title: '删除测试用例任务',
                                    message: `您确定要删除测试用例“${task.name}”吗？这会将其从所有任务组和执行队列中移除。`,
                                    onConfirm: () => {
                                      onDeleteTask(task.id);
                                      setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                    }
                                  });
                                }}
                                className="p-2 border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                title="删除测试任务"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}

                            <button
                              disabled={!canRunTask(activeComp.id)}
                              id={`trigger-task-${task.id}`}
                              onClick={() => handleTriggerTaskClick(task)}
                              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer ${
                                !canRunTask(activeComp.id)
                                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white hover:shadow-xs'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              单点测试执行
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 border border-dashed border-slate-200 rounded-xl bg-slate-50/20">
                    <ListTodo className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <h4 className="text-sm font-semibold text-slate-800">该服务组件当前无注册任务</h4>
                    <p className="text-xs text-slate-500 mt-1">此系统组件模块当前尚未定义任何自动化脚本测试任务。</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-20 border border-slate-200 rounded-xl bg-white">
                <Layers className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h4 className="font-semibold text-slate-800">请选择一个系统组件以查看和管理任务</h4>
                <p className="text-xs text-slate-500 mt-1">从左侧微服务组件列表中选择任意节点以加载对应挂载的所有自动化测试用例。</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'groups' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-3xs">
            <div>
              <h3 className="font-bold text-slate-900 text-base">系统级测试用例批处理套件编排</h3>
              <p className="text-xs text-slate-500 mt-0.5">支持跨微服务组件抽取并组装自动化任务脚本，形成具备顺序依赖及高并发能力的流水线套件执行池。</p>
            </div>
            {isAdmin ? (
              <button
                id="btn-create-group-toggle"
                onClick={() => {
                  if (showGroupForm) {
                    setGroupName('');
                    setGroupDesc('');
                    setSelectedTaskIds([]);
                    setEditingGroupId(null);
                  }
                  setShowGroupForm(!showGroupForm);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {showGroupForm && editingGroupId ? '关闭编辑' : '编排新任务组'}
              </button>
            ) : (
              <div className="text-[11px] text-slate-400 bg-slate-50 border border-slate-200 px-2 py-1.5 rounded-md flex items-center gap-1 shrink-0">
                <AlertTriangle className="w-3 h-3 text-amber-500" />
                仅系统管理员有权编排任务组
              </div>
            )}
          </div>

          {/* Create/Edit Task Group Form */}
          {showGroupForm && isAdmin && (
            <form id="group-form-anchor" onSubmit={handleCreateGroup} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5 animate-in fade-in slide-in-from-top-4 duration-150">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {editingGroupId ? '重新编辑测试用例套件 (Update Group)' : '编排测试用例套件 (Task Group)'}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {editingGroupId ? '请在此修改已有的任务套件基本配置与用例绑定。' : '请在右下方勾选已在系统中注册的测试任务组合，编排进入本任务套件中。'}
                  </p>
                </div>
                {editingGroupId && (
                  <span className="text-[10px] bg-indigo-50 border border-indigo-200 text-indigo-700 px-2.5 py-1 rounded font-mono font-medium">
                    正在编辑 ID: {editingGroupId}
                  </span>
                )}
              </div>

              {(() => {
                const { allIds: resolvedTaskIds, passiveIds: passiveTaskIds } = resolveGroupDependencies(selectedTaskIds, tasks);
                return (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">测试组名称</label>
                          <input
                            type="text"
                            required
                            placeholder="例如: 每日夜间回归冒烟测试 (Nightly Smoke Suite)"
                            value={groupName}
                            onChange={(e) => setGroupName(e.target.value)}
                            className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">套件说明描述</label>
                          <textarea
                            placeholder="例如: 覆盖网关、核心计费以及认证数据库生命周期的综合测试套件..."
                            value={groupDesc}
                            onChange={(e) => setGroupDesc(e.target.value)}
                            rows={4}
                            className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white resize-y"
                          />
                        </div>
                      </div>

                      {/* Task Selection Checklist */}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-2 font-semibold flex items-center justify-between">
                          <span>勾选套件测试用例 ({selectedTaskIds.length} 项主动选定)</span>
                          {resolvedTaskIds.length > selectedTaskIds.length && (
                            <span className="text-[10px] text-amber-600 font-medium">
                              共 {resolvedTaskIds.length} 项运行 (含前置依赖)
                            </span>
                          )}
                        </label>
                        <div className="border border-slate-200 rounded-lg overflow-y-auto max-h-[220px] p-2 space-y-1.5 bg-slate-50/30">
                          {tasks.map((task) => {
                            const isExplicitlyChecked = selectedTaskIds.includes(task.id);
                            const isPassivelyChecked = passiveTaskIds.includes(task.id);
                            const isIncluded = isExplicitlyChecked || isPassivelyChecked;
                            const comp = components.find(c => c.id === task.componentId);
                            return (
                              <button
                                type="button"
                                key={task.id}
                                onClick={() => toggleTaskInGroup(task.id)}
                                className={`w-full flex items-center justify-between text-left p-2 rounded-md border text-xs transition-colors cursor-pointer ${
                                  isExplicitlyChecked
                                    ? 'bg-indigo-50/50 border-indigo-200 text-indigo-900 font-medium'
                                    : isPassivelyChecked
                                      ? 'bg-amber-50/20 border-amber-200/50 text-slate-800'
                                      : 'bg-white border-slate-150 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <div className="truncate flex-1 pr-2">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold">{task.name}</span>
                                    {isPassivelyChecked && (
                                      <span className="inline-flex items-center gap-0.5 text-[8px] bg-amber-100 border border-amber-200 text-amber-800 px-1.5 py-0.2 rounded font-mono font-medium">
                                        被动依赖引入
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-slate-500 block mt-0.5">
                                    {comp?.name || '未知微服务'} • {task.command}
                                  </span>
                                </div>
                                <div className="shrink-0">
                                  {isExplicitlyChecked ? (
                                    <Check className="w-4 h-4 text-indigo-600 font-bold" />
                                  ) : isPassivelyChecked ? (
                                    <Check className="w-3.5 h-3.5 text-amber-500 font-bold opacity-80" />
                                  ) : (
                                    <X className="w-3.5 h-3.5 text-slate-300" />
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {selectedTaskIds.length === 0 && (
                          <p className="text-[10px] text-red-500 mt-1 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-red-500" /> 请至少勾选一项测试用例。
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Passive dependency listing summary */}
                    {passiveTaskIds.length > 0 && (
                      <div className="p-3 bg-amber-50/60 border border-amber-100 rounded-lg">
                        <div className="text-xs font-semibold text-amber-800 flex items-center gap-1">
                          <GitMerge className="w-3.5 h-3.5 text-amber-600" />
                          级联包含前置依赖提示：由于您所选任务具有前置拓扑依赖，系统已自动且被动地将以下任务纳入此任务组中：
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {passiveTaskIds.map(depId => {
                            const depTask = tasks.find(t => t.id === depId);
                            const depComp = depTask ? components.find(c => c.id === depTask.componentId) : null;
                            return (
                              <span key={depId} className="inline-flex items-center gap-1 text-[10px] bg-amber-100/60 border border-amber-200 text-amber-900 px-2.5 py-0.5 rounded-full font-mono">
                                <span className="font-semibold">{depTask?.name || depId}</span>
                                <span className="text-[9px] text-amber-700">({depComp?.name.split(' ')[0] || '服务'})</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setGroupName('');
                    setGroupDesc('');
                    setSelectedTaskIds([]);
                    setEditingGroupId(null);
                    setShowGroupForm(false);
                  }}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 bg-white cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={selectedTaskIds.length === 0}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium shadow-sm cursor-pointer"
                >
                  {editingGroupId ? '保存并更新任务组' : '保存并构建测试组'}
                </button>
              </div>
            </form>
          )}

          {/* Task Groups Card Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {groups.map((group) => {
              const groupTasks = tasks.filter(t => group.taskIds.includes(t.id));

              return (
                <div key={group.id} className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    {/* Title Banner */}
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                          <Grid className="w-4 h-4 text-slate-400" />
                          {group.name}
                        </h4>
                        <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded-sm text-slate-500 inline-block mt-1">
                          系统识别码 ID: {group.id}
                        </span>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              setGroupName(group.name);
                              setGroupDesc(group.description || '');
                              setSelectedTaskIds(group.explicitTaskIds || group.taskIds || []);
                              setEditingGroupId(group.id);
                              setShowGroupForm(true);
                              // Scroll smoothly to form container
                              document.getElementById('group-form-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                            title="编辑测试套件组"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setConfirmModal({
                                isOpen: true,
                                title: '删除测试套件组',
                                message: `确定要解散并删除任务组套件“${group.name}”吗？（这并不会删除任何实际的底座用例任务）`,
                                onConfirm: () => {
                                  onDeleteGroup(group.id);
                                  setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                }
                              });
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                            title="删除测试套件组"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 line-clamp-3">
                      {group.description || '此套件暂无详细描述指南。'}
                    </p>

                    {/* Group tasks preview list */}
                    <div className="space-y-1.5 pt-2">
                      <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">套件脚本用例构成 ({groupTasks.length} 项测试)</h5>
                      <div className="space-y-1 max-h-[140px] overflow-y-auto pr-1">
                        {groupTasks.map((t) => {
                          const c = components.find(comp => comp.id === t.componentId);
                          return (
                            <div key={t.id} className="text-xs flex items-center justify-between p-2 bg-slate-50 border border-slate-100 rounded-md">
                              <span className="font-medium text-slate-700 truncate pr-2">{t.name}</span>
                              <span className="text-[9px] bg-indigo-50 text-indigo-700 border border-indigo-100 px-1.5 py-0.5 rounded-sm shrink-0 uppercase font-mono">
                                {c?.name.split(' ')[0] || '服务组件'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Trigger Executor Row */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="text-[10px] text-slate-400 font-mono">
                      编排建立时间: {new Date(group.createdAt).toLocaleDateString()}
                    </div>

                    <button
                      disabled={isGuest}
                      id={`trigger-group-${group.id}`}
                      onClick={() => onTriggerExecution('group', group.id)}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer ${
                        isGuest
                          ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-sm'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      执行测试组 (按组并行执行)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Prerequisite Dependency Confirmation Modal */}
      {depConfirmTask && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 shadow-xl rounded-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                  <GitMerge className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">前置任务依赖确认</h3>
                  <p className="text-[11px] text-slate-500">检测到当前测试项具有前置构建/依赖条件</p>
                </div>
              </div>
              <button
                onClick={() => setDepConfirmTask(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="p-3.5 bg-amber-50/70 border border-amber-100 rounded-xl text-xs text-amber-800 leading-relaxed flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <span className="font-semibold">关于依赖执行：</span>
                  当前启动的任务 <strong>{depConfirmTask.name}</strong> 存在前置依赖条件。如果您直接单点执行，当前任务可能会因为缺少前置数据或构件而运行失败。
                </div>
              </div>

              {/* Targets info */}
              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">主触发任务</span>
                  <div className="p-3 bg-slate-50 border border-slate-150 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-800 text-sm">{depConfirmTask.name}</span>
                      <span className="text-[10px] text-slate-500 block font-mono mt-0.5">COMMAND: {depConfirmTask.command}</span>
                    </div>
                    <span className="text-[10px] bg-slate-200 text-slate-700 font-mono px-2 py-0.5 rounded border border-slate-300 shrink-0 font-bold">
                      {depConfirmTask.id}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">前置依赖列表 (将按照拓扑次序自动串联执行)</span>
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden bg-white shadow-3xs max-h-[160px] overflow-y-auto">
                    {(() => {
                      // Get all recursive dependencies for the selected task
                      const recursiveDeps: TestTask[] = [];
                      const visited = new Set<string>();
                      const dfs = (id: string) => {
                        if (visited.has(id)) return;
                        visited.add(id);
                        const t = tasks.find(item => item.id === id);
                        if (!t) return;
                        const taskDeps = t.dependencies || [];
                        for (const depId of taskDeps) {
                          const depTask = tasks.find(item => item.id === depId);
                          if (depTask) {
                            dfs(depId);
                            if (!recursiveDeps.some(d => d.id === depTask.id)) {
                              recursiveDeps.push(depTask);
                            }
                          }
                        }
                      };
                      dfs(depConfirmTask.id);

                      return recursiveDeps.length > 0 ? (
                        recursiveDeps.map((dep, index) => {
                          const c = components.find(comp => comp.id === dep.componentId);
                          return (
                            <div key={dep.id} className="p-3 flex items-center justify-between text-xs hover:bg-slate-50/50">
                              <div className="flex items-center gap-2 min-w-0 pr-2">
                                <span className="bg-slate-100 text-slate-500 w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 font-mono">
                                  {index + 1}
                                </span>
                                <div className="truncate">
                                  <span className="font-medium text-slate-700 block truncate">{dep.name}</span>
                                  <span className="text-[10px] text-slate-400 block truncate font-mono">{dep.command}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[9px] bg-indigo-50 text-indigo-700 border border-indigo-150 px-1.5 py-0.5 rounded uppercase font-mono font-semibold">
                                  {c?.name || '组件'}
                                </span>
                                <span className="text-[9px] bg-slate-100 text-slate-500 border border-slate-200 px-1.5 py-0.5 rounded font-mono font-semibold">
                                  {dep.id}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">未发现可解析的有效依赖项</div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 text-xs">
              <button
                onClick={() => setDepConfirmTask(null)}
                className="px-4 py-2 border border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-100 bg-white rounded-xl font-medium transition-all cursor-pointer text-center"
              >
                取消
              </button>
              
              <button
                onClick={() => {
                  onTriggerExecution('single', depConfirmTask.id, false);
                  setDepConfirmTask(null);
                }}
                className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 bg-white rounded-xl font-semibold transition-all cursor-pointer text-center"
              >
                忽视依赖，强行单点执行
              </button>

              <button
                onClick={() => {
                  onTriggerExecution('single', depConfirmTask.id, true);
                  setDepConfirmTask(null);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm hover:shadow-md transition-all cursor-pointer text-center flex items-center justify-center gap-1.5"
              >
                <GitMerge className="w-3.5 h-3.5" />
                连带执行前置依赖 (推荐)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Reusable Confirm Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        modalTitle={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
