import React, { useState } from 'react';
import { BuildNode, UserRole, TestTask } from '../types';
import { ConfirmModal } from './ConfirmModal';
import {
  Server,
  Cpu,
  HardDrive,
  Plus,
  Trash2,
  Globe,
  Tag,
  CheckCircle,
  AlertTriangle,
  Power,
  Edit,
  Key,
  Lock,
  Unlock,
  User,
  RefreshCw,
  X,
  Shield,
  Terminal,
  Eye,
  EyeOff
} from 'lucide-react';

interface NodeManagementProps {
  nodes: BuildNode[];
  tasks: TestTask[];
  onAddNode: (node: BuildNode) => void;
  onEditNode: (node: BuildNode) => void;
  onDeleteNode: (id: string) => void;
  onToggleNodeStatus: (id: string) => void;
  onToggleNodeLock?: (id: string) => void;
  currentRole: UserRole;
}

export const NodeManagement: React.FC<NodeManagementProps> = ({
  nodes,
  tasks,
  onAddNode,
  onEditNode,
  onDeleteNode,
  onToggleNodeStatus,
  onToggleNodeLock,
  currentRole
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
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

  // --- Create Form State ---
  const [name, setName] = useState('');
  const [ip, setIp] = useState('');
  const [os, setOs] = useState<'linux' | 'macos' | 'windows'>('linux');
  const [executorCount, setExecutorCount] = useState(2);
  const [labels, setLabels] = useState('');
  
  // Create Connection Auth State
  const [authType, setAuthType] = useState<'password' | 'ssh'>('password');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [sshPassphrase, setSshPassphrase] = useState('');
  
  // Connection Testing State (Create Form)
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'failed' | null>(null);
  const [testLogs, setTestLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  // --- Edit Modal State ---
  const [editingNode, setEditingNode] = useState<BuildNode | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    ip: string;
    os: 'linux' | 'macos' | 'windows';
    executorCount: number;
    labels: string;
    authType: 'password' | 'ssh';
    username: string;
    password?: string;
    sshKey?: string;
    sshPassphrase?: string;
    testing: boolean;
    testResult: 'success' | 'failed' | null;
    testLogs: string[];
    showLogs: boolean;
  } | null>(null);

  // --- Simulated Connection Test Action ---
  const handleTestConnection = async (isEdit: boolean) => {
    const targetIp = isEdit ? editForm?.ip : ip;
    const targetUsername = isEdit ? editForm?.username : username;
    const targetOs = isEdit ? editForm?.os : os;
    const targetAuth = isEdit ? editForm?.authType : authType;
    const targetCredential = isEdit 
      ? (editForm?.authType === 'ssh' ? editForm?.sshKey : editForm?.password)
      : (authType === 'ssh' ? sshKey : password);

    if (!targetIp || !targetUsername) {
      alert('请在测试连接前先填写 IP 地址与用户名。');
      return;
    }

    if (isEdit && editForm) {
      setEditForm({ ...editForm, testing: true, testResult: null, testLogs: [], showLogs: true });
    } else {
      setTestingConnection(true);
      setTestResult(null);
      setTestLogs([]);
      setShowLogs(true);
    }

    const logs: string[] = [];
    const updateLogs = (msg: string) => {
      logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
      if (isEdit) {
        setEditForm(prev => prev ? { ...prev, testLogs: [...logs] } : null);
      } else {
        setTestLogs([...logs]);
      }
    };

    updateLogs(`Initializing pipeline connector daemon...`);
    await new Promise(r => setTimeout(r, 450));
    updateLogs(`Resolving network route to target host: ${targetIp}...`);
    await new Promise(r => setTimeout(r, 600));
    
    const port = targetAuth === 'ssh' ? '22 (SSHv2)' : '5985 (WinRM)';
    updateLogs(`Attempting handshake with target ${targetIp}:${port}...`);
    await new Promise(r => setTimeout(r, 700));

    updateLogs(`Authenticating user "${targetUsername}" via ${targetAuth.toUpperCase()} credential type...`);
    await new Promise(r => setTimeout(r, 800));

    if (!targetCredential && targetAuth === 'ssh') {
      updateLogs(`[ERROR] Authentication failed: No SSH private key provided.`);
      updateLogs(`Connection validation failed.`);
      if (isEdit) {
        setEditForm(prev => prev ? { ...prev, testing: false, testResult: 'failed' } : null);
      } else {
        setTestingConnection(false);
        setTestResult('failed');
      }
      return;
    }

    updateLogs(`Authentication exchange successful. Remote session established.`);
    updateLogs(`Querying host architecture details...`);
    await new Promise(r => setTimeout(r, 650));

    // Determine simulated architecture
    const arch = targetOs === 'macos' ? 'arm64' : 'amd64';
    updateLogs(`Host kernel detected: ${targetOs.toUpperCase()}`);
    updateLogs(`Host architecture detected: ${arch}`);
    updateLogs(`Success! Node connection validated successfully.`);

    // Auto tag labels
    if (isEdit && editForm) {
      // Append autotags to labels if not already present
      const currentLabels = editForm.labels
        .split(',')
        .map(l => l.trim())
        .filter(l => l.length > 0);
      
      if (!currentLabels.includes(targetOs)) currentLabels.push(targetOs);
      if (!currentLabels.includes(arch)) currentLabels.push(arch);

      setEditForm(prev => prev ? {
        ...prev,
        testing: false,
        testResult: 'success',
        labels: currentLabels.join(', ')
      } : null);
    } else {
      const currentLabels = labels
        .split(',')
        .map(l => l.trim())
        .filter(l => l.length > 0);
      
      if (!currentLabels.includes(targetOs)) currentLabels.push(targetOs);
      if (!currentLabels.includes(arch)) currentLabels.push(arch);

      setLabels(currentLabels.join(', '));
      setTestingConnection(false);
      setTestResult('success');
    }
  };

  // --- Form submissions ---
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!name || !ip) return;

    const labelArray = labels
      .split(',')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    // Make sure OS and arch are added
    if (!labelArray.includes(os)) labelArray.push(os);
    const arch = os === 'macos' ? 'arm64' : 'amd64';
    if (!labelArray.includes(arch)) labelArray.push(arch);
    if (!labelArray.includes('worker')) labelArray.push('worker');

    const newNode: BuildNode = {
      id: `n-${Date.now()}`,
      name,
      ip,
      os,
      status: 'idle',
      executorCount,
      currentTasks: [],
      labels: labelArray,
      usageCpu: 0,
      usageMem: 0,
      authType,
      username,
      password: authType === 'password' ? password : '',
      sshKey: authType === 'ssh' ? sshKey : '',
      sshPassphrase: authType === 'ssh' ? sshPassphrase : '',
      arch,
      connectionTested: testResult === 'success'
    };

    onAddNode(newNode);
    
    // Reset Form
    setName('');
    setIp('');
    setOs('linux');
    setExecutorCount(2);
    setLabels('');
    setAuthType('password');
    setUsername('admin');
    setPassword('');
    setSshKey('');
    setSshPassphrase('');
    setTestResult(null);
    setTestLogs([]);
    setShowLogs(false);
    setShowAddForm(false);
  };

  // Open Edit Modal
  const handleOpenEdit = (node: BuildNode) => {
    if (!isAdmin) return;
    setEditingNode(node);
    setEditForm({
      name: node.name,
      ip: node.ip,
      os: node.os,
      executorCount: node.executorCount,
      labels: node.labels.filter(l => l !== 'worker' && l !== 'master').join(', '),
      authType: node.authType || 'password',
      username: node.username || 'admin',
      password: node.password || '',
      sshKey: node.sshKey || '',
      sshPassphrase: node.sshPassphrase || '',
      testing: false,
      testResult: node.connectionTested ? 'success' : null,
      testLogs: node.connectionTested ? ['[System] Loaded pre-verified connection settings.'] : [],
      showLogs: false
    });
  };

  // Submit Edit Form
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !editingNode || !editForm) return;

    const labelArray = editForm.labels
      .split(',')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    // Enforce essential tags
    if (!labelArray.includes(editForm.os)) labelArray.push(editForm.os);
    const arch = editForm.os === 'macos' ? 'arm64' : 'amd64';
    if (!labelArray.includes(arch)) labelArray.push(arch);
    
    const isMaster = editingNode.labels.includes('master');
    const roleTag = isMaster ? 'master' : 'worker';
    if (!labelArray.includes(roleTag)) labelArray.push(roleTag);

    const updatedNode: BuildNode = {
      ...editingNode,
      name: editForm.name,
      ip: editForm.ip,
      os: editForm.os,
      executorCount: editForm.executorCount,
      labels: labelArray,
      authType: editForm.authType,
      username: editForm.username,
      password: editForm.authType === 'password' ? editForm.password : '',
      sshKey: editForm.authType === 'ssh' ? editForm.sshKey : '',
      sshPassphrase: editForm.authType === 'ssh' ? editForm.sshPassphrase : '',
      arch,
      connectionTested: editForm.testResult === 'success'
    };

    onEditNode(updatedNode);
    setEditingNode(null);
    setEditForm(null);
  };

  return (
    <div className="space-y-6" id="node-management-view">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-lg font-semibold text-slate-950 flex items-center gap-2">
            <Server className="w-5 h-5 text-indigo-600" />
            执行器节点池 (Runner Node Pool)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            监控并动态扩缩多节点基础设施。节点将自动从执行队列中拉取待处理任务，实现高并发分布式计算。
          </p>
        </div>

        {isAdmin ? (
          <button
            id="btn-add-node-toggle"
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm shrink-0"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddForm ? '关闭配置面板' : '新建执行节点'}
          </button>
        ) : (
          <div className="text-xs text-slate-400 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg flex items-center gap-1.5 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            仅管理员可配置执行节点
          </div>
        )}
      </div>

      {/* Provisioning Form Panel */}
      {showAddForm && isAdmin && (
        <form onSubmit={handleCreateSubmit} className="bg-white rounded-xl border border-slate-200 p-6 shadow-md space-y-5 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-indigo-600" />
                配置新测试执行节点
              </h3>
              <p className="text-xs text-slate-500">仅系统管理员有权部署或注册远端执行器节点。</p>
            </div>
            <span className="text-[10px] bg-red-50 text-red-700 font-mono px-2 py-0.5 rounded border border-red-200 font-bold uppercase tracking-wider">
              管理员专属
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* General Fields */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">通用基础配置 (General)</h4>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">节点名称</label>
                <input
                  type="text"
                  required
                  placeholder="例如：Worker-Linux-04"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">IP 地址 / 主机名</label>
                <input
                  type="text"
                  required
                  placeholder="例如：10.128.1.50"
                  value={ip}
                  onChange={(e) => setIp(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">操作系统</label>
                  <select
                    value={os}
                    onChange={(e) => setOs(e.target.value as any)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 bg-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="linux">Linux</option>
                    <option value="macos">macOS (Apple Silicon)</option>
                    <option value="windows">Windows</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">并发任务槽位数 (Executor)</label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    required
                    value={executorCount}
                    onChange={(e) => setExecutorCount(parseInt(e.target.value) || 2)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  自定义标签 <span className="text-slate-400">(使用英文逗号分隔)</span>
                </label>
                <input
                  type="text"
                  placeholder="例如：docker-ready, high-cpu, node18"
                  value={labels}
                  onChange={(e) => setLabels(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <span className="text-[10px] text-slate-400 block mt-1">
                  系统架构与平台标签（如 {os}, {os === 'macos' ? 'arm64' : 'amd64'}）将在连接测试联通后，自动生成并添加到标签组中。
                </span>
              </div>
            </div>

            {/* Connection / Auth Fields */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">连接安全凭证 (Security)</h4>
              
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">连接认证方式</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthType('password')}
                    className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium border rounded-lg transition-all ${
                      authType === 'password'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-1 ring-indigo-100'
                        : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    用户名/密码方式
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthType('ssh')}
                    className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium border rounded-lg transition-all ${
                      authType === 'ssh'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-1 ring-indigo-100'
                        : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Key className="w-3.5 h-3.5" />
                    SSH 密钥对方式
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">连接用户名</label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="例如：root, ubuntu, administrator"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              {authType === 'password' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">登录密码</label>
                  <div className="relative">
                    <input
                      type={showPwd ? 'text' : 'password'}
                      placeholder="请输入连接密码"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(!showPwd)}
                      className="absolute right-3 top-2 text-slate-400 hover:text-slate-600"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">SSH 私钥内容</label>
                    <textarea
                      placeholder="-----BEGIN OPENSSH PRIVATE KEY-----&#10;...&#10;-----END OPENSSH PRIVATE KEY-----"
                      value={sshKey}
                      onChange={(e) => setSshKey(e.target.value)}
                      rows={3}
                      className="w-full text-[10px] font-mono px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">私钥解密密码 <span className="text-slate-400 font-normal">(可选)</span></label>
                    <input
                      type="password"
                      placeholder="若有，请输入私钥对应的 Passphrase"
                      value={sshPassphrase}
                      onChange={(e) => setSshPassphrase(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Test Connection Button & Simulated Logs Terminal */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/60 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Terminal className="w-3.5 h-3.5 text-slate-500" />
                基础设施联通性验证诊断终端
              </div>
              
              <div className="flex items-center gap-2">
                {testResult === 'success' && (
                  <span className="text-[11px] font-medium text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                    <CheckCircle className="w-3.5 h-3.5" />
                    已成功验证联通
                  </span>
                )}
                {testResult === 'failed' && (
                  <span className="text-[11px] font-medium text-red-600 flex items-center gap-1 bg-red-50 px-2 py-0.5 rounded border border-red-100">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    验证联通失败
                  </span>
                )}
                
                <button
                  type="button"
                  disabled={testingConnection}
                  onClick={() => handleTestConnection(false)}
                  className="flex items-center gap-1 px-3 py-1 bg-slate-200 hover:bg-slate-300 disabled:bg-slate-100 disabled:text-slate-400 text-slate-700 rounded-md text-xs font-medium transition-all"
                >
                  {testingConnection ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  测试连接联通性
                </button>
              </div>
            </div>

            {showLogs && (
              <div className="bg-slate-950 rounded-lg p-3 font-mono text-[10px] text-emerald-400 h-32 overflow-y-auto space-y-1 shadow-inner border border-slate-800">
                {testLogs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed whitespace-pre-wrap">{log}</div>
                ))}
                {testingConnection && (
                  <div className="text-slate-500 animate-pulse flex items-center gap-1">
                    <span>█</span> 正在与远端节点代理端点建立握手会话...
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setTestResult(null);
                setTestLogs([]);
                setShowLogs(false);
              }}
              className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
            >
              注册并部署该执行节点
            </button>
          </div>
        </form>
      )}

      {/* Nodes Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {nodes.map((node) => {
          const isOffline = node.status === 'offline';
          const isBusy = node.status === 'busy';
          const activeSlots = node.currentTasks.length;

          return (
            <div
              key={node.id}
              className={`bg-white rounded-xl border transition-all duration-300 relative overflow-hidden shadow-sm ${
                isOffline ? 'border-slate-200 opacity-80' : isBusy ? 'border-amber-200 ring-1 ring-amber-50' : 'border-emerald-200'
              }`}
            >
              {/* Node status top banner */}
              <div className={`h-1.5 w-full ${isOffline ? 'bg-slate-300' : isBusy ? 'bg-amber-400' : 'bg-emerald-500'}`} />

              <div className="p-6 space-y-4">
                {/* Node Title & Identity */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <Server className={`w-4 h-4 ${isOffline ? 'text-slate-400' : isBusy ? 'text-amber-500' : 'text-emerald-500'}`} />
                      {node.name}
                    </h3>
                    <div className="flex flex-col gap-0.5 mt-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Globe className="w-3.5 h-3.5 text-slate-400" />
                        <span>{node.ip}</span>
                        <span className="text-slate-300">•</span>
                        <span className="capitalize">{node.os === 'linux' ? 'Linux' : node.os === 'macos' ? 'macOS' : 'Windows'} 执行代理</span>
                      </div>
                      
                      {node.authType && (
                        <div className="flex items-center gap-1 text-[10px] text-indigo-600 font-medium">
                          <Lock className="w-3 h-3 text-indigo-400" />
                          <span>认证方式: {node.authType === 'ssh' ? `SSH 密钥 (${node.username})` : `用户名密码 (${node.username})`}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Status Badge */}
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      isOffline ? 'bg-slate-50 text-slate-600 border-slate-200' :
                      isBusy ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}>
                      <span className={`w-1 h-1 rounded-full ${isOffline ? 'bg-slate-400' : isBusy ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                      {node.status === 'offline' ? '已离线' : node.status === 'busy' ? '繁忙中' : '空闲中'}
                    </span>

                    {node.isLocked && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-amber-100 text-amber-800 border-amber-300 animate-pulse">
                        <Lock className="w-2.5 h-2.5 text-amber-600" />
                        已被锁定
                      </span>
                    )}

                    {/* Admin Actions */}
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          title="编辑节点配置"
                          onClick={() => handleOpenEdit(node)}
                          className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          title={node.isLocked ? '该节点处于锁定状态，需解锁后启用' : isOffline ? '启用节点' : '设为离线停用'}
                          onClick={() => onToggleNodeStatus(node.id)}
                          disabled={!!node.isLocked}
                          className={`p-1.5 rounded-md border transition-colors ${
                            node.isLocked ? 'opacity-50 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400' :
                            isOffline ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-600' : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          title={node.isLocked ? '解除环境锁定 (允许下发任务)' : '锁定该环境节点 (禁止下发任务)'}
                          onClick={() => onToggleNodeLock && onToggleNodeLock(node.id)}
                          className={`p-1.5 rounded-md border transition-colors ${
                            node.isLocked 
                              ? 'bg-amber-100 hover:bg-amber-250 border-amber-300 text-amber-700' 
                              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {node.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-700" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          title="注销并删除节点"
                          onClick={() => {
                            const affectedTasks = tasks.filter(
                              (t) => t.allowedNodeIds && t.allowedNodeIds.includes(node.id)
                            );
                            const affectedNames = affectedTasks.map((t) => t.name);
                            const warningMsg = affectedNames.length > 0
                              ? `\n\n⚠️ 警告：该节点当前存在于以下 ${affectedNames.length} 个任务的可执行环境中：\n• ${affectedNames.join('\n• ')}\n\n删除后，系统会自动更新这些任务，将其可执行环境中的该节点移除。`
                              : '\n\n提示：该节点当前未绑定任何特定测试任务限制。';

                            setConfirmModal({
                              isOpen: true,
                              title: '注销并删除节点',
                              message: `您确定要注销并删除运行节点“${node.name}” (${node.ip}) 吗？这将会释放该节点上运行的任何容器，此操作无法撤销。${warningMsg}`,
                              onConfirm: () => {
                                onDeleteNode(node.id);
                                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                              }
                            });
                          }}
                          className="p-1.5 rounded-md border border-red-100 bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Resource Allocations (CPU, RAM, Slots) */}
                <div className="space-y-3 bg-slate-50/50 p-4 rounded-lg border border-slate-100">
                  {/* Parallel Slots Utilization */}
                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                      <span className="flex items-center gap-1 font-semibold">并发任务执行槽 (Executor Slots)</span>
                      <span>已占用 {activeSlots} / {node.executorCount}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
                      {Array.from({ length: node.executorCount }).map((_, index) => (
                        <div
                          key={index}
                          className={`h-full flex-1 border-r last:border-r-0 border-white transition-all ${
                            index < activeSlots
                              ? 'bg-indigo-600 animate-pulse'
                              : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Resource Sliders (Simulated specs) */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                        <span className="flex items-center gap-1"><Cpu className="w-3 h-3" /> CPU 负载</span>
                        <span>{isOffline ? 0 : node.usageCpu}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            node.usageCpu > 80 ? 'bg-red-500' : node.usageCpu > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${isOffline ? 0 : node.usageCpu}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                        <span className="flex items-center gap-1"><HardDrive className="w-3 h-3" /> 内存负载</span>
                        <span>{isOffline ? 0 : node.usageMem}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            node.usageMem > 80 ? 'bg-red-500' : node.usageMem > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${isOffline ? 0 : node.usageMem}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Active Jobs Running on this Node */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">正在执行的任务</h4>
                  {node.currentTasks.length > 0 ? (
                    <div className="space-y-1.5">
                      {node.currentTasks.map((taskName, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs bg-indigo-50/40 border border-indigo-100 rounded-md px-3 py-2 text-indigo-950">
                          <span className="font-medium truncate flex-1">{taskName}</span>
                          <span className="text-[10px] bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded-sm font-mono animate-pulse">
                            计算执行中
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 bg-slate-50/50 rounded-lg p-3 text-center border border-dashed border-slate-200">
                      {isOffline ? '节点已从测试调度器节点池中离线断开' : '等待分配任务。当前无活跃执行项。'}
                    </div>
                  )}
                </div>

                {/* Node Tags/Labels */}
                <div className="flex flex-wrap gap-1 pt-1">
                  {node.labels.map((label) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-mono"
                    >
                      <Tag className="w-2.5 h-2.5 text-slate-400" />
                      {label}
                    </span>
                  ))}
                  
                  {node.connectionTested && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] font-mono">
                      <CheckCircle className="w-2.5 h-2.5 text-emerald-500" />
                      连接已验证
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Node Modal (Admin Only) */}
      {editingNode && editForm && isAdmin && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col animate-in scale-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Edit className="w-4 h-4 text-indigo-600" />
                  编辑执行节点配置 (Edit Node)
                </h3>
                <p className="text-xs text-slate-500">执行节点配置更改将实时应用到任务调度器管道中。</p>
              </div>
              <button
                onClick={() => {
                  setEditingNode(null);
                  setEditForm(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleEditSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* General Settings */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">常规基础配置 (General)</h4>
                  
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">节点名称</label>
                    <input
                      type="text"
                      required
                      placeholder="例如：Worker-Linux-04"
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">IP 地址 / 主机名</label>
                    <input
                      type="text"
                      required
                      placeholder="例如：10.128.1.50"
                      value={editForm.ip}
                      onChange={(e) => setEditForm({ ...editForm, ip: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">操作系统</label>
                      <select
                        value={editForm.os}
                        onChange={(e) => setEditForm({ ...editForm, os: e.target.value as any })}
                        className="w-full text-xs px-3 py-2 border border-slate-200 bg-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      >
                        <option value="linux">Linux</option>
                        <option value="macos">macOS (Apple Silicon)</option>
                        <option value="windows">Windows</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">并发任务槽位数 (Executor)</label>
                      <input
                        type="number"
                        min="1"
                        max="8"
                        required
                        value={editForm.executorCount}
                        onChange={(e) => setEditForm({ ...editForm, executorCount: parseInt(e.target.value) || 2 })}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      自定义标签 <span className="text-slate-400">(使用英文逗号分隔)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="例如：docker-ready, high-cpu"
                      value={editForm.labels}
                      onChange={(e) => setEditForm({ ...editForm, labels: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Connection Settings */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">连接安全凭证 (Security)</h4>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">连接认证方式</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setEditForm({ ...editForm, authType: 'password' })}
                        className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium border rounded-lg transition-all ${
                          editForm.authType === 'password'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-1 ring-indigo-100'
                            : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        用户名/密码方式
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditForm({ ...editForm, authType: 'ssh' })}
                        className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium border rounded-lg transition-all ${
                          editForm.authType === 'ssh'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-1 ring-indigo-100'
                            : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        <Key className="w-3.5 h-3.5" />
                        SSH 密钥对方式
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">连接用户名</label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={editForm.username}
                        onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                        className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  {editForm.authType === 'password' ? (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">登录密码</label>
                      <input
                        type="password"
                        placeholder="••••••••"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">SSH 私钥内容</label>
                        <textarea
                          placeholder="-----BEGIN OPENSSH PRIVATE KEY-----&#10;...&#10;-----END OPENSSH PRIVATE KEY-----"
                          value={editForm.sshKey}
                          onChange={(e) => setEditForm({ ...editForm, sshKey: e.target.value })}
                          rows={3}
                          className="w-full text-[10px] font-mono px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">私钥解密密码 <span className="text-slate-400 font-normal">(可选)</span></label>
                        <input
                          type="password"
                          placeholder="若有，请输入私钥对应的 Passphrase"
                          value={editForm.sshPassphrase}
                          onChange={(e) => setEditForm({ ...editForm, sshPassphrase: e.target.value })}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Edit Form diagnostics validation */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Terminal className="w-3.5 h-3.5 text-slate-500" />
                    基础设施联通性验证诊断终端
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {editForm.testResult === 'success' && (
                      <span className="text-[11px] font-medium text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                        <CheckCircle className="w-3.5 h-3.5" />
                        已成功验证联通
                      </span>
                    )}
                    {editForm.testResult === 'failed' && (
                      <span className="text-[11px] font-medium text-red-600 flex items-center gap-1 bg-red-50 px-2 py-0.5 rounded border border-red-100">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        验证联通失败
                      </span>
                    )}
                    
                    <button
                      type="button"
                      disabled={editForm.testing}
                      onClick={() => handleTestConnection(true)}
                      className="flex items-center gap-1 px-3 py-1 bg-slate-200 hover:bg-slate-300 disabled:bg-slate-100 disabled:text-slate-400 text-slate-700 rounded-md text-xs font-medium transition-all"
                    >
                      {editForm.testing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      重新测试联通性
                    </button>
                  </div>
                </div>

                {editForm.showLogs && (
                  <div className="bg-slate-950 rounded-lg p-3 font-mono text-[10px] text-emerald-400 h-28 overflow-y-auto space-y-1 shadow-inner border border-slate-800">
                    {editForm.testLogs.map((log, idx) => (
                      <div key={idx} className="leading-relaxed whitespace-pre-wrap">{log}</div>
                    ))}
                    {editForm.testing && (
                      <div className="text-slate-500 animate-pulse flex items-center gap-1">
                        <span>█</span> 正在与远端节点代理端点建立握手会话...
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingNode(null);
                    setEditForm(null);
                  }}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
                >
                  保存修改并应用
                </button>
              </div>
            </form>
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
