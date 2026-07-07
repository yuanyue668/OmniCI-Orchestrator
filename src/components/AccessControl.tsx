import React, { useState } from 'react';
import { 
  Shield, User, Users, Lock, CheckCircle2, AlertCircle, 
  Trash2, Plus, AlertTriangle, Key, Search, Check, X, ShieldAlert, Sparkles, Info
} from 'lucide-react';
import { UserRole, Role, UserAccount, Component } from '../types';

interface AccessControlProps {
  currentRole: UserRole;
  roles: Role[];
  onRolesChange: (roles: Role[]) => void;
  users: UserAccount[];
  onUpdateUser: (user: UserAccount) => void;
  components: Component[];
}

export const AccessControl: React.FC<AccessControlProps> = ({ 
  currentRole, 
  roles, 
  onRolesChange, 
  users, 
  onUpdateUser,
  components 
}) => {
  // Tabs: Roles Management or User Overrides
  const [activeSubTab, setActiveSubTab] = useState<'roles' | 'overrides' | 'conflicts'>('roles');

  // Selected Role ID for customization
  const [selectedRoleId, setSelectedRoleId] = useState<string>('developer');
  
  // Selected User ID for direct permission overrides
  const [selectedUserId, setSelectedUserId] = useState<string>(users[0]?.id || '');

  // Add Custom Role Form State
  const [isAddingRole, setIsAddingRole] = useState(false);
  const [newRoleId, setNewRoleId] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [roleFormError, setRoleFormError] = useState('');

  // Selected User search term
  const [userSearchTerm, setUserSearchTerm] = useState('');

  // Conflict state detector
  const detectConflicts = () => {
    const conflictsList: { type: 'role' | 'user'; name: string; detail: string; roleId?: string; userId?: string; compId: string }[] = [];
    
    // Check roles
    roles.forEach(role => {
      if (role.id === 'admin') return; // Admin has wildcard bypass
      components.forEach(comp => {
        const hasCreate = role.permissions.includes(`task:create:${comp.id}`);
        const hasEdit = role.permissions.includes(`task:edit:${comp.id}`);
        if (hasCreate && !hasEdit) {
          conflictsList.push({
            type: 'role',
            name: `角色: ${role.name}`,
            detail: `拥有组件「${comp.name}」的【创建任务】权限，但缺失【编辑任务】权限。`,
            roleId: role.id,
            compId: comp.id
          });
        }
      });
    });

    // Check users
    users.forEach(user => {
      if (user.role === 'admin') return; // Admin bypass
      const userRoleObj = roles.find(r => r.id === user.role);
      const rolePerms = userRoleObj ? userRoleObj.permissions : [];
      const userCustomPerms = user.customPermissions || [];
      const allPerms = [...rolePerms, ...userCustomPerms];

      components.forEach(comp => {
        const hasCreate = allPerms.includes(`task:create:${comp.id}`);
        const hasEdit = allPerms.includes(`task:edit:${comp.id}`);
        if (hasCreate && !hasEdit) {
          conflictsList.push({
            type: 'user',
            name: `用户账户: ${user.username}`,
            detail: `通过继承或独立分配，最终拥有组件「${comp.name}」的【创建任务】权限，但缺失【编辑任务】权限。`,
            userId: user.id,
            compId: comp.id
          });
        }
      });
    });

    return conflictsList;
  };

  const conflicts = detectConflicts();

  // Auto-resolve all conflicts
  const handleAutoResolveConflicts = () => {
    // 1. Fix roles
    const updatedRoles = roles.map(role => {
      if (role.id === 'admin') return role;
      let nextPerms = [...role.permissions];
      components.forEach(comp => {
        const hasCreate = nextPerms.includes(`task:create:${comp.id}`);
        const hasEdit = nextPerms.includes(`task:edit:${comp.id}`);
        if (hasCreate && !hasEdit) {
          nextPerms.push(`task:edit:${comp.id}`);
        }
      });
      return { ...role, permissions: nextPerms };
    });
    onRolesChange(updatedRoles);

    // 2. Fix user overrides
    users.forEach(user => {
      if (user.role === 'admin') return;
      const roleObj = updatedRoles.find(r => r.id === user.role);
      const inheritedPerms = roleObj ? roleObj.permissions : [];
      let customPerms = [...(user.customPermissions || [])];
      
      components.forEach(comp => {
        const hasCreateInherited = inheritedPerms.includes(`task:create:${comp.id}`);
        const hasCreateCustom = customPerms.includes(`task:create:${comp.id}`);
        const hasEditInherited = inheritedPerms.includes(`task:edit:${comp.id}`);
        const hasEditCustom = customPerms.includes(`task:edit:${comp.id}`);

        const hasCreate = hasCreateInherited || hasCreateCustom;
        const hasEdit = hasEditInherited || hasEditCustom;

        if (hasCreate && !hasEdit) {
          // Add custom edit permission override to fix
          if (!customPerms.includes(`task:edit:${comp.id}`)) {
            customPerms.push(`task:edit:${comp.id}`);
          }
        }
      });

      if (JSON.stringify(user.customPermissions) !== JSON.stringify(customPerms)) {
        onUpdateUser({ ...user, customPermissions: customPerms });
      }
    });

    alert('✅ 所有矛盾冲突已自动识别并校正完毕！【创建任务】对应的【编辑任务】已被自动配齐。');
  };

  // --- Handlers: Roles ---
  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    setRoleFormError('');

    const trimmedId = newRoleId.trim().toLowerCase();
    const trimmedName = newRoleName.trim();

    if (!trimmedId || !trimmedName) {
      setRoleFormError('角色 ID 与角色名称不能为空');
      return;
    }

    if (!/^[a-z0-9_-]+$/.test(trimmedId)) {
      setRoleFormError('角色 ID 仅支持英文字母、数字和中下划线');
      return;
    }

    if (roles.some(r => r.id === trimmedId)) {
      setRoleFormError(`角色 ID "${trimmedId}" 已存在`);
      return;
    }

    const newRole: Role = {
      id: trimmedId,
      name: trimmedName,
      description: newRoleDesc.trim() || '自定义安全隔离配置组。',
      permissions: []
    };

    onRolesChange([...roles, newRole]);
    setSelectedRoleId(trimmedId);
    setIsAddingRole(false);
    setNewRoleId('');
    setNewRoleName('');
    setNewRoleDesc('');
  };

  const handleDeleteRole = (id: string) => {
    const roleToDelete = roles.find(r => r.id === id);
    if (!roleToDelete) return;
    if (roleToDelete.isSystem) {
      alert('系统内置预置角色无法删除！');
      return;
    }

    if (!confirm(`确定要彻底删除自定义角色「${roleToDelete.name}」吗？属于该角色的用户登录权限将可能受限。`)) {
      return;
    }

    const updatedRoles = roles.filter(r => r.id !== id);
    onRolesChange(updatedRoles);
    setSelectedRoleId('developer');
  };

  // Toggle role permissions
  const handleToggleRolePermission = (roleId: string, permission: string) => {
    const roleObj = roles.find(r => r.id === roleId);
    if (!roleObj) return;
    if (roleObj.id === 'admin') return; // Admin has wildcards, cannot edit

    const isExist = roleObj.permissions.includes(permission);
    let nextPerms = isExist 
      ? roleObj.permissions.filter(p => p !== permission)
      : [...roleObj.permissions, permission];

    // Contradiction prevention:
    // If we CHECK creation: automatically CHECK edit
    if (!isExist && permission.startsWith('task:create:')) {
      const compId = permission.split(':').pop();
      const editPerm = `task:edit:${compId}`;
      if (!nextPerms.includes(editPerm)) {
        nextPerms.push(editPerm);
      }
    }

    // If we UNCHECK edit: automatically UNCHECK creation
    if (isExist && permission.startsWith('task:edit:')) {
      const compId = permission.split(':').pop();
      const createPerm = `task:create:${compId}`;
      nextPerms = nextPerms.filter(p => p !== createPerm);
    }

    const updatedRoles = roles.map(r => r.id === roleId ? { ...r, permissions: nextPerms } : r);
    onRolesChange(updatedRoles);
  };

  // --- Handlers: User Custom Overrides ---
  const handleToggleUserOverride = (userId: string, permission: string) => {
    const userObj = users.find(u => u.id === userId);
    if (!userObj) return;

    const customPerms = userObj.customPermissions || [];
    const isExist = customPerms.includes(permission);
    let nextPerms = isExist
      ? customPerms.filter(p => p !== permission)
      : [...customPerms, permission];

    // Contradiction prevention for user overrides
    if (!isExist && permission.startsWith('task:create:')) {
      const compId = permission.split(':').pop();
      const editPerm = `task:edit:${compId}`;
      if (!nextPerms.includes(editPerm)) {
        nextPerms.push(editPerm);
      }
    }

    if (isExist && permission.startsWith('task:edit:')) {
      const compId = permission.split(':').pop();
      const createPerm = `task:create:${compId}`;
      nextPerms = nextPerms.filter(p => p !== createPerm);
    }

    onUpdateUser({
      ...userObj,
      customPermissions: nextPerms
    });
  };

  const handleClearUserOverrides = (userId: string) => {
    const userObj = users.find(u => u.id === userId);
    if (!userObj) return;
    onUpdateUser({
      ...userObj,
      customPermissions: []
    });
  };

  // Get current active details
  const selectedRole = roles.find(r => r.id === selectedRoleId) || roles[0];
  const selectedUser = users.find(u => u.id === selectedUserId) || users[0];

  const filteredUsers = users.filter(u => 
    u.username.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6" id="access-control-v2">
      {/* Header Info Panel */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>
        <div className="absolute left-1/3 bottom-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 z-10">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider font-extrabold bg-indigo-500 text-white rounded-md">
                Admin Settings
              </span>
              {conflicts.length > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-500 text-slate-950 rounded-md animate-pulse flex items-center gap-1">
                  <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                  存在矛盾冲突 ({conflicts.length})
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold flex items-center gap-2 tracking-tight">
              <Lock className="w-5 h-5 text-indigo-400" />
              访问安全与细粒度权限控制 (RBAC)
            </h2>
            <p className="text-slate-400 text-xs max-w-2xl leading-relaxed">
              在此进行最高级别的权限管理。您可以创建/编辑自定义业务岗位，配置流水线组件细粒度控制指标，
              还可以针对特定用户单独指派权限覆盖 (User Overrides) 规则，自动避免前后矛盾的权限漏洞。
            </p>
          </div>
          <div className="flex gap-2 self-start md:self-center">
            <button
              onClick={() => setActiveSubTab('roles')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeSubTab === 'roles' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              角色矩阵配置
            </button>
            <button
              onClick={() => setActiveSubTab('overrides')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeSubTab === 'overrides' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              用户特权覆盖
            </button>
            <button
              onClick={() => setActiveSubTab('conflicts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all relative ${
                activeSubTab === 'conflicts' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>权限矛盾检查</span>
              {conflicts.length > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-500 rounded-full"></span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* SUB-VIEW 1: Roles Matrix Setup */}
      {activeSubTab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Roles list */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-indigo-500" />
                系统岗位角色列表
              </h3>
              {!isAddingRole && (
                <button
                  onClick={() => setIsAddingRole(true)}
                  className="p-1 text-indigo-600 hover:bg-indigo-50 rounded-md transition-all text-xs font-bold flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新建角色
                </button>
              )}
            </div>

            {/* Add Role Mini-Form */}
            {isAddingRole && (
              <form onSubmit={handleCreateRole} className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">新增自定义角色</span>
                  <button type="button" onClick={() => setIsAddingRole(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase">角色 Key (唯一ID)</label>
                  <input
                    type="text"
                    value={newRoleId}
                    onChange={(e) => setNewRoleId(e.target.value)}
                    placeholder="如 tester_l2"
                    className="mt-1 w-full p-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase">角色显示名称</label>
                  <input
                    type="text"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    placeholder="如 高级开发测试工程师"
                    className="mt-1 w-full p-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase">角色职责说明</label>
                  <textarea
                    value={newRoleDesc}
                    onChange={(e) => setNewRoleDesc(e.target.value)}
                    placeholder="描述该岗位的安全读写隔离权限说明..."
                    rows={2}
                    className="mt-1 w-full p-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                {roleFormError && <p className="text-[10px] text-rose-600 font-semibold">{roleFormError}</p>}
                <button
                  type="submit"
                  className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-xs font-bold cursor-pointer"
                >
                  确认添加角色
                </button>
              </form>
            )}

            {/* Roles list buttons */}
            <div className="space-y-2">
              {roles.map((r) => {
                const isActive = selectedRoleId === r.id;
                const isSys = r.isSystem;
                return (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between p-3 rounded-lg border transition-all text-left ${
                      isActive 
                        ? 'bg-indigo-50 border-indigo-200 shadow-3xs' 
                        : 'bg-white border-slate-100 hover:border-slate-200'
                    }`}
                  >
                    <button
                      onClick={() => setSelectedRoleId(r.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-800 text-xs">{r.name}</span>
                        <span className={`text-[9px] px-1 py-0.5 rounded-sm font-semibold uppercase ${
                          isSys ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        }`}>
                          {isSys ? '内置' : '自定义'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 line-clamp-1">{r.description}</p>
                    </button>
                    {!isSys && (
                      <button
                        onClick={() => handleDeleteRole(r.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md ml-2 transition-all cursor-pointer"
                        title="删除该自定义角色"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Permission Matrix checkboxes */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-6">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-indigo-500" />
                  「{selectedRole.name}」细粒度权限配置矩阵
                </h3>
                <p className="text-xs text-slate-500 mt-1">{selectedRole.description}</p>
              </div>
              <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-slate-100 text-slate-600">
                角色Key: {selectedRole.id}
              </span>
            </div>

            {selectedRole.id === 'admin' ? (
              <div className="flex flex-col items-center justify-center p-8 bg-amber-50/50 border border-amber-200 rounded-xl text-center space-y-2">
                <ShieldAlert className="w-10 h-10 text-amber-500 animate-pulse" />
                <h4 className="font-bold text-xs text-slate-800">系统最高管理员权限锁定</h4>
                <p className="text-[11px] text-slate-500 max-w-sm">
                  <b>系统管理员 (admin)</b> 的权限采用系统内置的通配符拦截匹配 (<code>*</code>)，天然拥有对系统所有物理、逻辑和任务的全权执行，不能对其进行削弱或关闭。
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* 1. System Level Permissions */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-l-2 border-indigo-500 pl-2">
                    1. 基础系统级管理权限
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Component classification management */}
                    <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                      selectedRole.permissions.includes('component:manage')
                        ? 'bg-indigo-50/50 border-indigo-200'
                        : 'bg-white border-slate-100 hover:bg-slate-50/50'
                    }`}>
                      <input
                        type="checkbox"
                        checked={selectedRole.permissions.includes('component:manage')}
                        onChange={() => handleToggleRolePermission(selectedRole.id, 'component:manage')}
                        className="mt-0.5 rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-800">组件分类管理 (component:manage)</span>
                        <p className="text-[10px] text-slate-500 mt-0.5">允许创建、修改和删除服务组件分类、测试配置文件的导入归档。</p>
                      </div>
                    </label>

                    {/* Nodes classification management */}
                    <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                      selectedRole.permissions.includes('node:manage')
                        ? 'bg-indigo-50/50 border-indigo-200'
                        : 'bg-white border-slate-100 hover:bg-slate-50/50'
                    }`}>
                      <input
                        type="checkbox"
                        checked={selectedRole.permissions.includes('node:manage')}
                        onChange={() => handleToggleRolePermission(selectedRole.id, 'node:manage')}
                        className="mt-0.5 rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-800">节点池及拓扑管理 (node:manage)</span>
                        <p className="text-[10px] text-slate-500 mt-0.5">允许控制执行节点的下线、上锁，配置执行节点的系统级访问权限。</p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* 2. Component Level Fine-Grained Tasks Permissions */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-l-2 border-indigo-500 pl-2">
                      2. 组件特定任务细粒度控制
                    </h4>
                    <span className="text-[10px] font-semibold text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded-md border border-rose-100">
                      * 互斥防矛盾系统已启用
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100">
                          <th className="p-3 pl-4">所属组件名称</th>
                          <th className="p-3 text-center">创建任务 (Create)</th>
                          <th className="p-3 text-center">编辑任务 (Edit)</th>
                          <th className="p-3 text-center">删除任务 (Delete)</th>
                          <th className="p-3 text-center">执行流水线 (Run)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {components.map((comp) => {
                          const permCreate = `task:create:${comp.id}`;
                          const permEdit = `task:edit:${comp.id}`;
                          const permDelete = `task:delete:${comp.id}`;
                          const permRun = `task:run:${comp.id}`;

                          const hasCreate = selectedRole.permissions.includes(permCreate);
                          const hasEdit = selectedRole.permissions.includes(permEdit);
                          const hasDelete = selectedRole.permissions.includes(permDelete);
                          const hasRun = selectedRole.permissions.includes(permRun);

                          return (
                            <tr key={comp.id} className="hover:bg-slate-50/50">
                              <td className="p-3 pl-4">
                                <div className="font-bold text-slate-800">{comp.name}</div>
                                <div className="text-[9px] text-slate-400 mt-0.5 font-mono">{comp.id}</div>
                              </td>
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={hasCreate}
                                  onChange={() => handleToggleRolePermission(selectedRole.id, permCreate)}
                                  className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                  title="创建本组件的测试任务（会自动绑定编辑任务权限）"
                                />
                              </td>
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={hasEdit}
                                  onChange={() => handleToggleRolePermission(selectedRole.id, permEdit)}
                                  className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                  title="编辑或配置任务（关闭此项会自动解除创建任务权限）"
                                />
                              </td>
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={hasDelete}
                                  onChange={() => handleToggleRolePermission(selectedRole.id, permDelete)}
                                  className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                  title="彻底删除组件下的测试任务"
                                />
                              </td>
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={hasRun}
                                  onChange={() => handleToggleRolePermission(selectedRole.id, permRun)}
                                  className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                  title="运行单点调试或组件流水线测试"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-start gap-1.5 p-3 rounded-lg bg-amber-50 border border-amber-100 text-amber-800">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-[10px] leading-relaxed">
                      <b>防矛盾策略说明</b>：为了防止逻辑矛盾，系统对操作进行了互锁。当您为组件勾选<b>【创建任务】</b>时，系统会默认并且强制开启其<b>【编辑任务】</b>权限；反之，如果您取消勾选<b>【编辑任务】</b>，系统会自动解除其<b>【创建任务】</b>权限。这确保了「允许创建即允许保存编辑」的完整闭环。
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: User Overrides */}
      {activeSubTab === 'overrides' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Users selecting list with search */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <User className="w-4 h-4 text-emerald-500" />
              选择目标系统用户
            </h3>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                placeholder="搜索用户名、邮箱..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-2 overflow-y-auto max-h-[360px] pr-1">
              {filteredUsers.map((u) => {
                const isActive = selectedUserId === u.id;
                const userRoleObj = roles.find(r => r.id === u.role);
                const hasOverrides = u.customPermissions && u.customPermissions.length > 0;

                return (
                  <button
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${
                      isActive 
                        ? 'bg-emerald-50/50 border-emerald-300 ring-1 ring-emerald-100 shadow-2xs' 
                        : 'bg-white border-slate-100 hover:border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-800 text-xs">{u.username}</span>
                        {hasOverrides && (
                          <span className="px-1.5 py-0.5 text-[8px] font-semibold bg-indigo-100 text-indigo-700 rounded-md">
                            特权覆盖
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{u.email}</p>
                    </div>
                    <div className="text-right">
                      <span className="px-2 py-0.5 text-[9px] font-bold rounded-sm bg-slate-100 text-slate-600">
                        {userRoleObj?.name || u.role}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Dynamic Inherited vs Override Matrix */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    用户特定权限单独分配 (User-Specific Overrides)
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  选择「<b>{selectedUser?.username}</b>」账户，您可以在其默认岗位「<b>{roles.find(r => r.id === selectedUser?.role)?.name}</b>」权限外，单独为其指派额外的临时特权或专属组件权限。
                </p>
              </div>
              {selectedUser?.customPermissions && selectedUser.customPermissions.length > 0 && (
                <button
                  onClick={() => handleClearUserOverrides(selectedUser.id)}
                  className="px-2.5 py-1 text-[10px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg transition-all cursor-pointer"
                >
                  清空此人所有特权
                </button>
              )}
            </div>

            {selectedUser?.role === 'admin' ? (
              <div className="flex flex-col items-center justify-center p-8 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-2">
                <ShieldAlert className="w-10 h-10 text-slate-400" />
                <h4 className="font-bold text-xs text-slate-800">最高管理员账户无法应用覆盖</h4>
                <p className="text-[11px] text-slate-500 max-w-xs">
                  管理员账号「{selectedUser.username}」已拥有系统全局万能权限 (<code>*</code>)，无法也没有必要应用单独覆盖设置。
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* 1. Inherited & Custom system items */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-2 border-l-2 border-indigo-500">
                    一、系统级基础权限状态
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {/* Component classification management */}
                    {(() => {
                      const perm = 'component:manage';
                      const isInherited = roles.find(r => r.id === selectedUser.role)?.permissions.includes(perm);
                      const isOverridden = selectedUser.customPermissions?.includes(perm);
                      
                      return (
                        <div className={`p-4 rounded-xl border flex items-start gap-3 transition-all ${
                          isInherited 
                            ? 'bg-slate-50 border-slate-200 opacity-80' 
                            : isOverridden 
                              ? 'bg-indigo-50 border-indigo-300' 
                              : 'bg-white border-slate-100 hover:border-slate-200'
                        }`}>
                          <input
                            type="checkbox"
                            checked={isInherited || isOverridden}
                            disabled={isInherited}
                            onChange={() => handleToggleUserOverride(selectedUser.id, perm)}
                            className="mt-0.5 rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800">组件分类管理</span>
                              {isInherited && (
                                <span className="px-1 py-0.2 bg-slate-200 text-slate-600 text-[8px] rounded-sm font-medium">
                                  岗位已继承
                                </span>
                              )}
                              {isOverridden && (
                                <span className="px-1 py-0.2 bg-indigo-100 text-indigo-700 text-[8px] rounded-sm font-medium">
                                  独立特权
                                </span>
                              )}
                            </div>
                            <p className="text-[9px] text-slate-500 mt-1">创建/修改/删除组件分类。岗位继承后无需重复勾选。</p>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Node pool management */}
                    {(() => {
                      const perm = 'node:manage';
                      const isInherited = roles.find(r => r.id === selectedUser.role)?.permissions.includes(perm);
                      const isOverridden = selectedUser.customPermissions?.includes(perm);
                      
                      return (
                        <div className={`p-4 rounded-xl border flex items-start gap-3 transition-all ${
                          isInherited 
                            ? 'bg-slate-50 border-slate-200 opacity-80' 
                            : isOverridden 
                              ? 'bg-indigo-50 border-indigo-300' 
                              : 'bg-white border-slate-100 hover:border-slate-200'
                        }`}>
                          <input
                            type="checkbox"
                            checked={isInherited || isOverridden}
                            disabled={isInherited}
                            onChange={() => handleToggleUserOverride(selectedUser.id, perm)}
                            className="mt-0.5 rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800">节点池管理</span>
                              {isInherited && (
                                <span className="px-1 py-0.2 bg-slate-200 text-slate-600 text-[8px] rounded-sm font-medium">
                                  岗位已继承
                                </span>
                              )}
                              {isOverridden && (
                                <span className="px-1 py-0.2 bg-indigo-100 text-indigo-700 text-[8px] rounded-sm font-medium">
                                  独立特权
                                </span>
                              )}
                            </div>
                            <p className="text-[9px] text-slate-500 mt-1">上线下线锁死执行节点权限。岗位继承后无需重复勾选。</p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* 2. Component task fine-grained overrides matrix */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-2 border-l-2 border-indigo-500">
                    二、组件特定任务细粒度特权指派
                  </h4>

                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white text-xs">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100">
                          <th className="p-3 pl-4">所属服务组件</th>
                          <th className="p-3 text-center">创建任务</th>
                          <th className="p-3 text-center">编辑任务</th>
                          <th className="p-3 text-center">删除任务</th>
                          <th className="p-3 text-center">执行流水线</th>
                        </tr>
                      </thead>
                      <tbody>
                        {components.map((comp) => {
                          const pCreate = `task:create:${comp.id}`;
                          const pEdit = `task:edit:${comp.id}`;
                          const pDelete = `task:delete:${comp.id}`;
                          const pRun = `task:run:${comp.id}`;

                          const rolePermissions = roles.find(r => r.id === selectedUser.role)?.permissions || [];
                          
                          // Is granted by role?
                          const roleCreate = rolePermissions.includes(pCreate) || rolePermissions.includes('task:run:*');
                          const roleEdit = rolePermissions.includes(pEdit);
                          const roleDelete = rolePermissions.includes(pDelete);
                          // developer role by default has task:run:* which covers task:run:anyComponent!
                          const roleRun = rolePermissions.includes(pRun) || rolePermissions.includes('task:run:*');

                          const userCreate = selectedUser.customPermissions?.includes(pCreate) || false;
                          const userEdit = selectedUser.customPermissions?.includes(pEdit) || false;
                          const userDelete = selectedUser.customPermissions?.includes(pDelete) || false;
                          const userRun = selectedUser.customPermissions?.includes(pRun) || false;

                          return (
                            <tr key={comp.id} className="hover:bg-slate-50/50 border-b border-slate-100 last:border-b-0">
                              <td className="p-3 pl-4">
                                <div className="font-bold text-slate-800">{comp.name}</div>
                                <div className="text-[9px] text-slate-400 mt-0.5 font-mono">{comp.id}</div>
                              </td>

                              {/* Create Task override cell */}
                              <td className="p-3 text-center">
                                {roleCreate ? (
                                  <span className="inline-flex p-1.5 bg-slate-100 text-slate-500 rounded-md" title="岗位已内置授权">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <input
                                    type="checkbox"
                                    checked={userCreate}
                                    onChange={() => handleToggleUserOverride(selectedUser.id, pCreate)}
                                    className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    title="单独指派创建任务权限 (会自动关联编辑权限)"
                                  />
                                )}
                              </td>

                              {/* Edit Task override cell */}
                              <td className="p-3 text-center">
                                {roleEdit ? (
                                  <span className="inline-flex p-1.5 bg-slate-100 text-slate-500 rounded-md" title="岗位已内置授权">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <input
                                    type="checkbox"
                                    checked={userEdit}
                                    disabled={roleCreate && !roleEdit} // Disable edit override if role enforces create but lacks edit (contradiction case)
                                    onChange={() => handleToggleUserOverride(selectedUser.id, pEdit)}
                                    className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    title="单独指派编辑配置权限"
                                  />
                                )}
                              </td>

                              {/* Delete Task override cell */}
                              <td className="p-3 text-center">
                                {roleDelete ? (
                                  <span className="inline-flex p-1.5 bg-slate-100 text-slate-500 rounded-md" title="岗位已内置授权">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <input
                                    type="checkbox"
                                    checked={userDelete}
                                    onChange={() => handleToggleUserOverride(selectedUser.id, pDelete)}
                                    className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    title="单独指派删除任务权限"
                                  />
                                )}
                              </td>

                              {/* Run Task override cell */}
                              <td className="p-3 text-center">
                                {roleRun ? (
                                  <span className="inline-flex p-1.5 bg-slate-100 text-slate-500 rounded-md" title="岗位已内置授权">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <input
                                    type="checkbox"
                                    checked={userRun}
                                    onChange={() => handleToggleUserOverride(selectedUser.id, pRun)}
                                    className="rounded-sm border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    title="单独指派运行任务特权"
                                  />
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: Conflicts Diagnostics */}
      {activeSubTab === 'conflicts' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                系统权限完整性与矛盾冲突诊断器
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                诊断系统针对「能够创建任务却无法编辑任务」等导致数据锁定、无法保存的权限逻辑矛盾进行实时校验。
              </p>
            </div>
            {conflicts.length > 0 && (
              <button
                onClick={handleAutoResolveConflicts}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-all cursor-pointer shadow-sm"
              >
                一键自动修复矛盾权限
              </button>
            )}
          </div>

          {conflicts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center bg-slate-50/50 rounded-xl space-y-3">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center border border-emerald-100 shadow-3xs">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-800 text-sm">系统权限逻辑完美运行</h4>
              <p className="text-xs text-slate-500 max-w-md">
                未检测到任何权限冲突。所有的内置岗位、自定义岗位、以及每个注册用户的独立特权覆盖均满足「创建与编辑权限同步」的一致性校验。
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs space-y-1">
                <span className="font-bold">诊断结论：系统当前存在 {conflicts.length} 处未解决的权限设置漏洞或矛盾！</span>
                <p className="text-slate-600 leading-relaxed">
                  角色或用户如果在某些组件上拥有【创建任务】（task:create）却缺乏【编辑任务】（task:edit）权限，由于逻辑依赖，他们无法成功编辑和保存刚创建的任何任务。点击上方的「一键自动修复矛盾权限」将可以对被损坏的实体补齐对应的编辑操作权。
                </p>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden text-xs">
                {conflicts.map((conflict, idx) => (
                  <div key={idx} className="p-4 flex items-start gap-3 hover:bg-slate-50/50">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-slate-800">{conflict.name}</span>
                      <p className="text-slate-500 mt-1">{conflict.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
