import React, { useState, useEffect } from 'react';
import { BuildNode, EnvPackage, UserRole } from '../types';
import { ConfirmModal } from './ConfirmModal';
import {
  Server,
  Terminal,
  Cpu,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Plus,
  Trash2,
  DownloadCloud,
  Boxes,
  Search,
  Lock,
  Tag,
  Settings,
  Command,
  Check,
  X,
  Clock,
  Calendar
} from 'lucide-react';

interface EnvironmentManagementProps {
  nodes: BuildNode[];
  onEditNode: (node: BuildNode) => void;
  currentRole: UserRole;
}

// Format date helper: YYYY-MM-DD HH:mm:ss
const getFormattedDateTime = (date = new Date()) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
};

// Initial Mock Environment Packages with multiple timestamped builds of the same package
const DEFAULT_PACKAGES: EnvPackage[] = [
  {
    id: 'pkg-auth-1',
    name: 'auth-service (认证服务)',
    version: 'v1.2.0-rc2',
    type: 'library',
    description: '核心鉴权与 Token 生命周期管理服务。已修复最新版本漏洞。',
    buildTime: '2026-07-02 15:30:00',
    installedNodeIds: ['n-master', 'n-worker-01']
  },
  {
    id: 'pkg-auth-2',
    name: 'auth-service (认证服务)',
    version: 'v1.2.0-rc1',
    type: 'library',
    description: '核心鉴权与 Token 生命周期管理服务。首个发布候选版本。',
    buildTime: '2026-07-02 10:15:00',
    installedNodeIds: ['n-worker-02']
  },
  {
    id: 'pkg-auth-3',
    name: 'auth-service (认证服务)',
    version: 'v1.1.9',
    type: 'library',
    description: '核心鉴权与 Token 生命周期管理服务。生产环境上个稳定运行版。',
    buildTime: '2026-07-01 18:00:00',
    installedNodeIds: ['n-worker-01']
  },
  {
    id: 'pkg-payment-1',
    name: 'payment-api (支付接口)',
    version: 'v2.0.4-patch1',
    type: 'library',
    description: '分布式支付清算对账接口包。修复了支付宝对账签名异常。',
    buildTime: '2026-07-02 14:00:00',
    installedNodeIds: ['n-master']
  },
  {
    id: 'pkg-payment-2',
    name: 'payment-api (支付接口)',
    version: 'v2.0.4',
    type: 'library',
    description: '分布式支付清算对账接口包。主分支当日首个构建包。',
    buildTime: '2026-07-02 09:30:00',
    installedNodeIds: ['n-worker-01', 'n-worker-02']
  },
  {
    id: 'pkg-gateway',
    name: 'gateway-router (网关路由)',
    version: 'v1.0.1',
    type: 'library',
    description: '动态微服务路由与反向代理。稳定生产环境版本。',
    buildTime: '2026-06-30 22:00:00',
    installedNodeIds: ['n-master', 'n-worker-01', 'n-worker-02']
  }
];

export const EnvironmentManagement: React.FC<EnvironmentManagementProps> = ({
  nodes,
  onEditNode,
  currentRole
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'batch'>('overview');
  const isAdmin = currentRole === 'admin';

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

  // State
  const [packages, setPackages] = useState<EnvPackage[]>(() => {
    const saved = localStorage.getItem('omnici_env_packages');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback
      }
    }
    return DEFAULT_PACKAGES;
  });

  // Save packages to localstorage
  useEffect(() => {
    localStorage.setItem('omnici_env_packages', JSON.stringify(packages));
  }, [packages]);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // --- 1. OVERVIEW STATES ---
  const [showAddPkgModal, setShowAddPkgModal] = useState(false);
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgVer, setNewPkgVer] = useState('');
  const [newPkgType, setNewPkgType] = useState<'system' | 'runtime' | 'library'>('library');
  const [newPkgDesc, setNewPkgDesc] = useState('');
  const [newPkgBuildTime, setNewPkgBuildTime] = useState('');

  // --- 2. BATCH DEPLOYMENT STATES ---
  const [selectedDeployPkg, setSelectedDeployPkg] = useState<string>('');
  const [deployMode, setDeployMode] = useState<'manual' | 'tag' | 'all'>('all');
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);

  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [deploying, setDeploying] = useState(false);
  const [deploySuccess, setDeploySuccess] = useState<boolean | null>(null);

  // Sync selectedDeployPkg when packages load
  useEffect(() => {
    if (packages.length > 0 && !selectedDeployPkg) {
      setSelectedDeployPkg(packages[0].id);
    }
  }, [packages, selectedDeployPkg]);

  // Unique package names for easy quick selection in Add form
  const historicalNames = Array.from(new Set(packages.map((p) => p.name)));

  // Active online nodes
  const activeNodes = nodes.filter((n) => n.status !== 'offline');

  // All unique labels across active nodes for Tag matching
  const allNodeLabels: string[] = Array.from(
    new Set(activeNodes.flatMap((n) => n.labels))
  ).filter(Boolean) as string[];

  // Compute targeted nodes based on chosen deployment settings
  const getTargetDeployNodes = (): BuildNode[] => {
    if (deployMode === 'all') {
      return activeNodes;
    }
    if (deployMode === 'manual') {
      return activeNodes.filter((n) => selectedNodeIds.includes(n.id));
    }
    if (deployMode === 'tag') {
      if (selectedLabels.length === 0) return [];
      return activeNodes.filter((n) =>
        n.labels.some((lbl) => selectedLabels.includes(lbl))
      );
    }
    return [];
  };

  const targetDeployNodes = getTargetDeployNodes();

  // --- HANDLERS: OVERVIEW ---
  const handleAddNewPackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!newPkgName || !newPkgVer) return;

    const newPkg: EnvPackage = {
      id: `pkg-${Date.now()}`,
      name: newPkgName,
      version: newPkgVer,
      type: newPkgType,
      description: newPkgDesc,
      buildTime: newPkgBuildTime || getFormattedDateTime(),
      installedNodeIds: []
    };

    setPackages((prev) => [...prev, newPkg]);
    setNewPkgName('');
    setNewPkgVer('');
    setNewPkgDesc('');
    setNewPkgBuildTime('');
    setShowAddPkgModal(false);
  };

  const handleDeletePackage = (pkgId: string) => {
    if (!isAdmin) return;
    const pkg = packages.find((p) => p.id === pkgId);
    if (!pkg) return;
    setConfirmModal({
      isOpen: true,
      title: '注销环境包规格',
      message: `确认要在管理列表中注销环境包规格“${pkg.name}” (${pkg.version}) 吗？这将会一并彻底移除各节点上的本包安装以及其历史分发部署记录。此操作无法撤销。`,
      onConfirm: () => {
        setPackages((prev) => prev.filter((p) => p.id !== pkgId));
        if (selectedDeployPkg === pkgId) {
          setSelectedDeployPkg('');
        }
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const handleToggleNodePackage = (nodeId: string, pkgId: string) => {
    if (!isAdmin) return;
    setPackages((prev) =>
      prev.map((pkg) => {
        if (pkg.id !== pkgId) return pkg;
        const exists = pkg.installedNodeIds.includes(nodeId);
        const updatedNodeIds = exists
          ? pkg.installedNodeIds.filter((id) => id !== nodeId)
          : [...pkg.installedNodeIds, nodeId];

        // Update node label to showcase this package
        const nodeObj = nodes.find((n) => n.id === nodeId);
        if (nodeObj) {
          const pkgLabel = `${pkg.name.toLowerCase().replace(/[^a-z0-9]/g, '')}-${pkg.version.replace(/[^a-zA-Z0-9]/g, '')}`;
          const currentLabels = [...nodeObj.labels];
          const labelExists = currentLabels.includes(pkgLabel);

          let updatedLabels = currentLabels;
          if (exists && labelExists) {
            updatedLabels = currentLabels.filter((l) => l !== pkgLabel);
          } else if (!exists && !labelExists) {
            updatedLabels = [...currentLabels, pkgLabel];
          }

          onEditNode({
            ...nodeObj,
            labels: updatedLabels
          });
        }

        return {
          ...pkg,
          installedNodeIds: updatedNodeIds
        };
      })
    );
  };

  // Toggle manual node selection
  const handleToggleNodeSelection = (nodeId: string) => {
    setSelectedNodeIds((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
    );
  };

  // Toggle label selection
  const handleToggleLabelSelection = (label: string) => {
    setSelectedLabels((prev) =>
      prev.includes(label) ? prev.filter((lbl) => lbl !== label) : [...prev, label]
    );
  };

  // --- HANDLERS: BATCH DEPLOYMENT ---
  const triggerBatchDeployment = async () => {
    if (!isAdmin) return;
    const pkg = packages.find((p) => p.id === selectedDeployPkg);
    if (!pkg) {
      alert('未选中要部署的包规格。');
      return;
    }

    if (targetDeployNodes.length === 0) {
      alert('当前选定模式下没有匹配的可部署节点。请调整节点选择。');
      return;
    }

    setDeploying(true);
    setDeploySuccess(null);
    setDeployLogs([]);

    const logLines: string[] = [];
    const addLog = (msg: string) => {
      logLines.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
      setDeployLogs([...logLines]);
    };

    addLog(`准备开始进行并行环境部署任务。安装包：${pkg.name} (${pkg.version})`);
    addLog(`构建日期与时间: ${pkg.buildTime || '未知'}`);
    addLog(`部署模式: ${deployMode === 'all' ? '全部节点' : deployMode === 'tag' ? '按标签匹配' : '手动勾选节点'}`);
    addLog(`已检索匹配到 ${targetDeployNodes.length} 个目标节点: [${targetDeployNodes.map((n) => n.name).join(', ')}]`);
    await new Promise((r) => setTimeout(r, 600));

    addLog(`正在连接分发通道，校验目标节点 SSH/API 通信证书...`);
    await new Promise((r) => setTimeout(r, 500));

    // Async batch installation simulation logs
    for (const node of targetDeployNodes) {
      addLog(`[节点: ${node.name}] - 建立 SSH 信道连接 (${node.ip})...`);
    }
    await new Promise((r) => setTimeout(r, 600));

    for (const node of targetDeployNodes) {
      addLog(`[节点: ${node.name}] - 连接成功。下发安装包包文件块并加载校验和 (Checksum)...`);
    }
    await new Promise((r) => setTimeout(r, 800));

    for (const node of targetDeployNodes) {
      addLog(`[节点: ${node.name}] - 脚本挂载成功。开始执行本地预配置与环境隔离 (Docker container sandbox)...`);
    }
    await new Promise((r) => setTimeout(r, 1000));

    for (const node of targetDeployNodes) {
      addLog(`[节点: ${node.name}] - 安装包部署及链接映射已成功建立。`);
    }
    await new Promise((r) => setTimeout(r, 600));

    // Update package state to include all these nodes
    setPackages((prev) =>
      prev.map((p) => {
        if (p.id !== pkg.id) return p;
        const currentIds = [...p.installedNodeIds];
        targetDeployNodes.forEach((node) => {
          if (!currentIds.includes(node.id)) {
            currentIds.push(node.id);
          }
        });
        return {
          ...p,
          installedNodeIds: currentIds
        };
      })
    );

    // Update individual node labels in app context
    for (const node of targetDeployNodes) {
      const pkgLabel = `${pkg.name.toLowerCase().replace(/[^a-z0-9]/g, '')}-${pkg.version.replace(/[^a-zA-Z0-9]/g, '')}`;
      if (!node.labels.includes(pkgLabel)) {
        onEditNode({
          ...node,
          labels: [...node.labels, pkgLabel]
        });
      }
    }

    addLog(`✔ 批量环境包注入任务圆满完成！已成功部署并运行于 ${targetDeployNodes.length} 个集群节点。`);
    setDeploying(false);
    setDeploySuccess(true);
  };

  // Filtered packages list
  const filteredPackages = packages.filter((pkg) => {
    const q = searchQuery.toLowerCase();
    return (
      pkg.name.toLowerCase().includes(q) ||
      pkg.version.toLowerCase().includes(q) ||
      pkg.type.toLowerCase().includes(q) ||
      pkg.description.toLowerCase().includes(q) ||
      (pkg.buildTime && pkg.buildTime.includes(q))
    );
  });

  // Grouped packages: grouped by date, within group sorted by timestamp descending
  const getBuildDate = (buildTime?: string): string => {
    if (!buildTime) return '其他日期';
    const match = buildTime.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) {
      return match[1];
    }
    return '其他日期';
  };

  const groupedPackages = (() => {
    const groups: { [key: string]: EnvPackage[] } = {};
    
    filteredPackages.forEach(pkg => {
      const date = getBuildDate(pkg.buildTime);
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(pkg);
    });

    // Sort within each group by buildTime descending
    Object.keys(groups).forEach(date => {
      groups[date].sort((a, b) => {
        const timeA = a.buildTime || '';
        const timeB = b.buildTime || '';
        return timeB.localeCompare(timeA);
      });
    });

    // Convert to array of groups and sort by date descending
    return Object.keys(groups)
      .map(date => ({
        date,
        packages: groups[date]
      }))
      .sort((a, b) => {
        if (a.date === '其他日期') return 1;
        if (b.date === '其他日期') return -1;
        return b.date.localeCompare(a.date);
      });
  })();

  return (
    <div className="space-y-6" id="environment-management-view">
      {/* Banner / Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-3xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-950 flex items-center gap-2">
            <Boxes className="w-5 h-5 text-indigo-600" />
            环境与安装包管理 (Environment & Packages)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            定义和管理集群节点上所需的运行时环境和业务包规格。支持同一个包在不同日期和时间的多版本构建包。
          </p>
        </div>

        {/* Info card */}
        <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-100 px-4 py-2 rounded-lg text-xs text-indigo-800">
          <Settings className="w-4 h-4 text-indigo-600 animate-spin-slow" />
          <div>
            <span className="font-semibold block text-[11px]">环境中心状态</span>
            <span className="text-indigo-600 text-[10px]">多版本依赖部署就绪</span>
          </div>
        </div>
      </div>

      {/* Simplified Sub Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-50 p-1 rounded-lg border">
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
            activeSubTab === 'overview'
              ? 'bg-white text-indigo-600 shadow-xs border border-slate-200'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Boxes className="w-4 h-4" />
          运行环境与包管理
        </button>
        <button
          onClick={() => setActiveSubTab('batch')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
            activeSubTab === 'batch'
              ? 'bg-white text-indigo-600 shadow-xs border border-slate-200'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <DownloadCloud className="w-4 h-4" />
          批量推送与节点部署
        </button>
      </div>

      {/* 1. RUNTIMES OVERVIEW (包管理) */}
      {activeSubTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Search Box */}
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="搜索名称、版本、构建时间、描述..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {/* Admin Add Pack button */}
            {isAdmin ? (
              <button
                onClick={() => {
                  setNewPkgBuildTime(getFormattedDateTime());
                  setShowAddPkgModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs w-full sm:w-auto justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                注册新环境/业务包
              </button>
            ) : (
              <div className="text-xs text-slate-400 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-500" />
                只读模式：仅管理员可添加或更改环境包
              </div>
            )}
          </div>

          {/* Add Package Modal */}
          {showAddPkgModal && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <form onSubmit={handleAddNewPackage} className="bg-white border border-slate-200 rounded-xl max-w-md w-full shadow-xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-slate-900 flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-indigo-600" />
                    注册新环境包 / 业务打包
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddPkgModal(false)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      包名称 (Package Name)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="例如：auth-service"
                      value={newPkgName}
                      onChange={(e) => setNewPkgName(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden"
                    />

                    {/* Historical Quick Fill */}
                    {historicalNames.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1 items-center">
                        <span className="text-[10px] text-slate-400">快速填入已有包:</span>
                        {historicalNames.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => setNewPkgName(name)}
                            className="text-[9px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">版本/编译号</label>
                      <input
                        type="text"
                        required
                        placeholder="例如：v1.2.0-beta"
                        value={newPkgVer}
                        onChange={(e) => setNewPkgVer(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">包类别</label>
                      <select
                        value={newPkgType}
                        onChange={(e) => setNewPkgType(e.target.value as any)}
                        className="w-full text-xs px-3 py-2 border border-slate-200 bg-white rounded-lg focus:outline-hidden"
                      >
                        <option value="library">Library 系统依赖库</option>
                        <option value="runtime">Runtime 运行时环境</option>
                        <option value="system">System Tool 系统工具</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      构建日期与时间 (支持同一包多个时间版本)
                    </label>
                    <div className="relative">
                      <Clock className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        required
                        placeholder="格式: YYYY-MM-DD HH:mm:ss"
                        value={newPkgBuildTime}
                        onChange={(e) => setNewPkgBuildTime(e.target.value)}
                        className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">包描述与部署说明</label>
                    <textarea
                      placeholder="请详细说明此构建包对当前微服务节点、数据库配置或中间件的版本影响..."
                      value={newPkgDesc}
                      onChange={(e) => setNewPkgDesc(e.target.value)}
                      rows={3}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg resize-none focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddPkgModal(false)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                  >
                    注册包并保存
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Packages Matrix Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Packages List Column */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Boxes className="w-4 h-4 text-slate-400" />
                已注册的安装包版本历史 ({filteredPackages.length})
              </h3>

              {groupedPackages.length === 0 ? (
                <div className="bg-white p-12 rounded-xl border text-center text-slate-400 border-dashed">
                  未注册或未找到匹配的环境包版本。
                </div>
              ) : (
                <div className="space-y-6">
                  {groupedPackages.map((group) => (
                    <div key={group.date} className="space-y-3">
                      {/* Date Section Header */}
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-indigo-500" />
                        <span className="text-xs font-bold text-indigo-750 bg-indigo-50/70 border border-indigo-150 px-2.5 py-1 rounded-md">
                          {group.date === '其他日期' ? '其他 / 未指定构建日期' : `构建日期：${group.date}`}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          (含 {group.packages.length} 个构建版本)
                        </span>
                        <div className="h-px bg-slate-200 flex-grow"></div>
                      </div>

                      {/* Packages List under this Date */}
                      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden shadow-2xs">
                        {group.packages.map((pkg) => {
                          const isInstalledOnSomeNodes = pkg.installedNodeIds.length > 0;
                          return (
                            <div
                              key={pkg.id}
                              className="p-4 hover:bg-slate-50/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                            >
                              {/* Left column: Type badge, name, version, and description */}
                              <div className="flex items-start gap-3 flex-1 min-w-0">
                                <span
                                  className={`shrink-0 text-[9px] uppercase font-bold px-2 py-0.5 rounded mt-0.5 ${
                                    pkg.type === 'system'
                                      ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                      : pkg.type === 'runtime'
                                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-150'
                                      : 'bg-emerald-50 text-emerald-700 border border-emerald-150'
                                  }`}
                                >
                                  {pkg.type === 'system'
                                    ? '系统工具'
                                    : pkg.type === 'runtime'
                                    ? '运行时'
                                    : '依赖库'}
                                </span>
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-slate-950 text-xs sm:text-sm">
                                      {pkg.name}
                                    </span>
                                    <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                                      {pkg.version}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
                                    {pkg.description || '暂无详细描述描述说明。'}
                                  </p>
                                </div>
                              </div>

                              {/* Middle column: Exact timestamp */}
                              <div className="flex items-center gap-4 shrink-0 text-xs">
                                <div className="flex items-center gap-1.5 text-slate-600 bg-slate-50 border border-slate-150 px-2.5 py-1 rounded-lg">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="font-mono text-[11px] font-semibold">
                                    {pkg.buildTime ? pkg.buildTime.split(' ')[1] || pkg.buildTime : '未指定时间'}
                                  </span>
                                </div>
                              </div>

                              {/* Right column: Target deployments & admin actions */}
                              <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
                                <div className="text-left md:text-right text-xs">
                                  <span className="text-slate-500 text-[10px] block">已推送到</span>
                                  <span
                                    className={`font-semibold text-[11px] px-2 py-0.5 rounded border ${
                                      isInstalledOnSomeNodes
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                        : 'bg-slate-100 text-slate-500 border-slate-150'
                                    }`}
                                  >
                                    {pkg.installedNodeIds.length} 个节点
                                  </span>
                                </div>

                                <button
                                  onClick={() => {
                                    setSelectedDeployPkg(pkg.id);
                                    setActiveSubTab('batch');
                                  }}
                                  className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shadow-3xs"
                                  title="一键部署此包规格"
                                >
                                  <DownloadCloud className="w-3 h-3" />
                                  <span>部署</span>
                                </button>

                                {isAdmin && (
                                  <button
                                    onClick={() => handleDeletePackage(pkg.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 rounded-lg transition-colors cursor-pointer"
                                    title="注销本编译规格"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Matrix Mapping Column */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-3xs space-y-4">
              <div>
                <h3 className="font-bold text-slate-950 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-indigo-600" />
                  各节点已装环境清单
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  可在此处直接勾选或卸载每个分布式节点上部署的具体包版本副本。批量下发推荐在右侧“批量推送部署”页签进行。
                </p>
              </div>

              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                {nodes.map((node) => {
                  const isOnline = node.status !== 'offline';
                  return (
                    <div
                      key={node.id}
                      className={`p-4 border rounded-lg space-y-3 transition-colors ${
                        isOnline
                          ? 'border-slate-200 bg-white shadow-3xs'
                          : 'bg-slate-50/50 border-slate-200/50 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-semibold text-xs text-slate-900 block">
                            {node.name}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {node.ip} ({node.os})
                          </span>
                        </div>
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                          }`}
                        />
                      </div>

                      {isOnline ? (
                        <div className="space-y-2">
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">
                            映射环境/业务包
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {packages.map((pkg) => {
                              const isInstalled = pkg.installedNodeIds.includes(node.id);
                              return (
                                <button
                                  key={pkg.id}
                                  disabled={!isAdmin}
                                  onClick={() => handleToggleNodePackage(node.id, pkg.id)}
                                  className={`text-[10px] font-mono px-2 py-1 rounded transition-all flex items-center gap-1 cursor-pointer ${
                                    isInstalled
                                      ? 'bg-indigo-600 text-white font-semibold'
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                                  title={
                                    isAdmin
                                      ? `点击以 ${isInstalled ? '注销卸载' : '部署注入'} ${pkg.name}`
                                      : ""
                                  }
                                >
                                  {isInstalled && <Check className="w-2.5 h-2.5 text-white font-bold" />}
                                  {pkg.name} ({pkg.version})
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 block italic">
                          节点处于离线状态，无法下发更改。
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. BATCH DEPLOYMENT PANEL (批量部署) */}
      {activeSubTab === 'batch' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in duration-200">
          {/* Settings Column */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-3xs space-y-5 lg:col-span-1">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <DownloadCloud className="w-4 h-4 text-indigo-600" />
                配置批量推送部署规格
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                选择一个特定包（支持多日期编译），通过手动单选多选或标签匹配，批量推送到节点上。
              </p>
            </div>

            <div className="space-y-4">
              {/* 1. Package Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  选择部署的安装包及特定构建版本
                </label>
                <select
                  value={selectedDeployPkg}
                  onChange={(e) => setSelectedDeployPkg(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 bg-white rounded-lg focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">-- 请选择要分发的环境包 --</option>
                  {packages.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} - {pkg.version} ({pkg.buildTime || '未设定时间'})
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Target Selector Tabs */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  节点匹配策略 (Deploy Target Strategy)
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDeployMode('all')}
                    className={`py-1.5 text-[10px] font-bold rounded transition-all cursor-pointer ${
                      deployMode === 'all'
                        ? 'bg-white text-indigo-700 shadow-3xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    全部节点
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeployMode('manual')}
                    className={`py-1.5 text-[10px] font-bold rounded transition-all cursor-pointer ${
                      deployMode === 'manual'
                        ? 'bg-white text-indigo-700 shadow-3xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    手动指定
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeployMode('tag')}
                    className={`py-1.5 text-[10px] font-bold rounded transition-all cursor-pointer ${
                      deployMode === 'tag'
                        ? 'bg-white text-indigo-700 shadow-3xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    按标签过滤
                  </button>
                </div>
              </div>

              {/* 3. Node list / Labels list based on Deploy Mode */}
              <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 max-h-52 overflow-y-auto">
                {/* Mode ALL */}
                {deployMode === 'all' && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">
                      活跃的所有节点列表
                    </span>
                    {activeNodes.map((n) => (
                      <div
                        key={n.id}
                        className="text-xs flex items-center justify-between p-1.5 bg-white border border-slate-200 rounded"
                      >
                        <span className="font-medium text-slate-700">{n.name}</span>
                        <span className="text-[10px] font-mono text-slate-500">{n.ip}</span>
                      </div>
                    ))}
                    {activeNodes.length === 0 && (
                      <span className="text-xs text-slate-400 italic">当前没有活跃在线节点</span>
                    )}
                  </div>
                )}

                {/* Mode MANUAL (手动单选或多选节点) */}
                {deployMode === 'manual' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">
                        手动单选/多选活跃节点
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedNodeIds(activeNodes.map((n) => n.id))}
                          className="text-[9px] text-indigo-600 font-bold hover:underline"
                        >
                          全选
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedNodeIds([])}
                          className="text-[9px] text-slate-500 hover:underline"
                        >
                          清空
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {activeNodes.map((n) => {
                        const isChecked = selectedNodeIds.includes(n.id);
                        return (
                          <button
                            type="button"
                            key={n.id}
                            onClick={() => handleToggleNodeSelection(n.id)}
                            className={`w-full flex items-center justify-between p-2 rounded border text-xs text-left cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-900 font-medium'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className="truncate pr-2">{n.name} ({n.ip})</span>
                            <div className="shrink-0 text-indigo-600">
                              {isChecked ? <Check className="w-4 h-4 font-bold" /> : <div className="w-4 h-4 rounded border border-slate-300" />}
                            </div>
                          </button>
                        );
                      })}
                      {activeNodes.length === 0 && (
                        <span className="text-xs text-slate-400 italic">当前无活跃节点。</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Mode TAG (按标签批量选择) */}
                {deployMode === 'tag' && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">
                      选择匹配标签标签 (支持多选叠加)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {allNodeLabels.map((lbl) => {
                        const isSelected = selectedLabels.includes(lbl);
                        return (
                          <button
                            type="button"
                            key={lbl}
                            onClick={() => handleToggleLabelSelection(lbl)}
                            className={`text-[10px] font-mono px-2 py-1 rounded-md border flex items-center gap-1 cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <Tag className="w-2.5 h-2.5" />
                            {lbl}
                          </button>
                        );
                      })}
                    </div>

                    {selectedLabels.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 mt-2 space-y-1">
                        <span className="text-[9px] font-bold text-indigo-600 block">
                          自动匹配到以下节点:
                        </span>
                        <div className="space-y-1">
                          {targetDeployNodes.map((n) => (
                            <div key={n.id} className="text-[11px] text-slate-700 font-medium bg-indigo-50/50 px-2 py-0.5 rounded">
                              • {n.name}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedLabels.length === 0 && (
                      <span className="text-[10px] text-slate-400 block italic">
                        请在上方点击选择至少一个标签进行节点批量筛选。
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Dynamic summary indicator */}
              {targetDeployNodes.length > 0 && (
                <div className="bg-emerald-50 border border-emerald-150 p-2.5 rounded-lg text-[11px] text-emerald-800">
                  <div className="font-semibold flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    匹配就绪：将推送到 {targetDeployNodes.length} 个节点
                  </div>
                </div>
              )}

              {/* Trigger deployment button */}
              {isAdmin ? (
                <button
                  type="button"
                  disabled={deploying || !selectedDeployPkg || targetDeployNodes.length === 0}
                  onClick={triggerBatchDeployment}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors shadow-sm disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer"
                >
                  {deploying ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      正在批量分发部署中...
                    </>
                  ) : (
                    <>
                      <DownloadCloud className="w-3.5 h-3.5" />
                      下发批量部署指令 ({targetDeployNodes.length} 个节点)
                    </>
                  )}
                </button>
              ) : (
                <div className="text-xs text-center text-slate-400 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg flex items-center justify-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                  需要系统管理员权限方可执行批量部署。
                </div>
              )}
            </div>
          </div>

          {/* Console / Status Column */}
          <div className="lg:col-span-2 bg-slate-950 rounded-xl border border-slate-800 p-5 shadow-xl flex flex-col h-[460px]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400 animate-pulse" />
                <span className="font-mono text-xs text-slate-200">
                  环境分发与控制终端 (Environmental Deployment terminal)
                </span>
              </div>
              {deploySuccess !== null && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                    deploySuccess
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-red-950 text-red-400 border border-red-800'
                  }`}
                >
                  {deploySuccess ? '分发完成 (SUCCESS)' : '分发失败 (FAILED)'}
                </span>
              )}
            </div>

            <div className="flex-1 font-mono text-[11px] text-emerald-400 overflow-y-auto space-y-1.5 scrollbar-thin">
              {deployLogs.length === 0 ? (
                <div className="text-slate-500 italic h-full flex items-center justify-center flex-col gap-2">
                  <Command className="w-8 h-8 text-slate-700" />
                  <span>正在等待下发安装包分发与环境更新信号...</span>
                </div>
              ) : (
                deployLogs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed whitespace-pre-wrap">
                    {log}
                  </div>
                ))
              )}
              {deploying && (
                <div className="text-slate-400 animate-pulse flex items-center gap-1">
                  <span>█</span> 正在同步注入至各分布式子节点中...
                </div>
              )}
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
