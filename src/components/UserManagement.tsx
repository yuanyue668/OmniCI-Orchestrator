import React, { useState, useRef } from 'react';
import { 
  Users, UserPlus, FileSpreadsheet, Trash2, Key, Shield, 
  RefreshCw, CheckCircle2, AlertCircle, Lock, Eye, EyeOff, 
  Download, UploadCloud, Clipboard, Search, Filter, ShieldCheck, 
  AlertTriangle, Check, X, FileText, Info
} from 'lucide-react';
import { UserAccount, UserRole } from '../types';
import { generateSalt, hashPassword, generateRandomPassword } from '../lib/crypto';
import * as XLSX from 'xlsx';

interface UserManagementProps {
  users: UserAccount[];
  currentRole: UserRole;
  currentUsername: string;
  onAddUser: (user: UserAccount) => void;
  onUpdateUser: (user: UserAccount) => void;
  onDeleteUser: (userId: string) => void;
  onBatchAddUsers: (newUsers: UserAccount[]) => void;
}

export const UserManagement: React.FC<UserManagementProps> = ({
  users,
  currentRole,
  currentUsername,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onBatchAddUsers
}) => {
  // Tabs & Filters
  const [activeSubTab, setActiveSubTab] = useState<'list' | 'add' | 'batch'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  
  // Single Add User form state
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('developer');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [singleAddError, setSingleAddError] = useState('');
  const [singleAddSuccess, setSingleAddSuccess] = useState('');

  // Password reset state for a specific user
  const [resettingUser, setResettingUser] = useState<UserAccount | null>(null);
  const [customResetPassword, setCustomResetPassword] = useState('');
  const [generatedResetPassword, setGeneratedResetPassword] = useState('');
  const [resetSuccessMessage, setResetSuccessMessage] = useState('');

  // Excel/CSV batch import state
  const [dragActive, setDragActive] = useState(false);
  const [parsedImportRows, setParsedImportRows] = useState<any[]>([]);
  const [importStatus, setImportStatus] = useState<{ type: 'idle' | 'success' | 'error'; message: string }>({ type: 'idle', message: '' });
  const [pasteData, setPasteData] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importReport, setImportReport] = useState<{ username: string; email: string; role: string; tempPass: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = currentRole === 'admin';

  // --- Handlers: Manual Add User ---
  const handleGenerateRandomPass = () => {
    const pass = generateRandomPassword(12);
    setNewPassword(pass);
    setShowNewPassword(true);
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSingleAddError('');
    setSingleAddSuccess('');

    if (!newUsername.trim()) {
      setSingleAddError('用户名不能为空');
      return;
    }
    if (!newEmail.trim() || !newEmail.includes('@')) {
      setSingleAddError('请输入有效的邮箱地址');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setSingleAddError('密码长度不能少于 6 位');
      return;
    }

    const cleanedUsername = newUsername.trim().toLowerCase();
    const exists = users.some(u => u.username.toLowerCase() === cleanedUsername);
    if (exists) {
      setSingleAddError(`用户名 "${newUsername}" 已存在，请更换`);
      return;
    }

    try {
      const salt = generateSalt();
      const passwordHash = await hashPassword(newPassword, salt);
      
      const newUserRecord: UserAccount = {
        id: `user-${Date.now()}`,
        username: cleanedUsername,
        email: newEmail.trim(),
        role: newRole,
        passwordHash,
        passwordSalt: salt,
        createdAt: new Date().toISOString(),
        mustResetPassword: false
      };

      onAddUser(newUserRecord);
      setSingleAddSuccess(`用户 "${cleanedUsername}" 创建成功！初始密码为: ${newPassword}`);
      
      // Reset form fields
      setNewUsername('');
      setNewEmail('');
      setNewPassword('');
      setShowNewPassword(false);
    } catch (err) {
      setSingleAddError('创建用户时发生异常错误');
    }
  };

  // --- Handlers: Password Reset as Admin ---
  const handleResetPasswordClick = (user: UserAccount) => {
    setResettingUser(user);
    const tempPass = generateRandomPassword(10);
    setGeneratedResetPassword(tempPass);
    setCustomResetPassword('');
    setResetSuccessMessage('');
  };

  const handleConfirmResetPassword = async () => {
    if (!resettingUser) return;
    
    const finalPass = customResetPassword.trim() || generatedResetPassword;
    if (finalPass.length < 6) {
      alert('密码长度至少为 6 位');
      return;
    }

    try {
      const salt = generateSalt();
      const passwordHash = await hashPassword(finalPass, salt);
      
      const updatedUser: UserAccount = {
        ...resettingUser,
        passwordHash,
        passwordSalt: salt,
        mustResetPassword: true // Force them to reset on next login
      };

      onUpdateUser(updatedUser);
      setResetSuccessMessage(`用户 "${resettingUser.username}" 的密码已成功重置！新密码为: ${finalPass}。该用户在下次登录时将被强制要求重置密码。`);
    } catch (err) {
      alert('重置密码失败，请重试');
    }
  };

  // --- Handlers: Excel/CSV Import ---
  const processImportedData = (data: any[]) => {
    setImportStatus({ type: 'idle', message: '' });
    setImportReport([]);
    
    if (!data || data.length === 0) {
      setImportStatus({ type: 'error', message: '未能识别出有效的行数据' });
      return;
    }

    // Try to map columns dynamically based on headers
    // Standard headers we look for: Username/用户名, Email/电子邮箱, Role/角色
    const normalizedRows = data.map((row: any) => {
      const keys = Object.keys(row);
      const usernameKey = keys.find(k => /username|name|用户|姓名/i.test(k)) || keys[0];
      const emailKey = keys.find(k => /email|mail|邮箱/i.test(k)) || keys[1];
      const roleKey = keys.find(k => /role|permission|角色|权限/i.test(k)) || keys[2];

      const rawRole = String(row[roleKey] || 'developer').trim().toLowerCase();
      let role: UserRole = 'developer';
      if (/admin|管理员|系统管理员/i.test(rawRole)) role = 'admin';
      else if (/guest|reporter|访客|只读/i.test(rawRole)) role = 'guest';

      return {
        username: String(row[usernameKey] || '').trim(),
        email: String(row[emailKey] || '').trim(),
        role: role
      };
    }).filter(r => r.username.length > 0);

    if (normalizedRows.length === 0) {
      setImportStatus({ type: 'error', message: '表中没有有效的用户数据（用户名不能为空）' });
      return;
    }

    setParsedImportRows(normalizedRows);
    setImportStatus({ type: 'success', message: `成功解析了 ${normalizedRows.length} 条用户记录，请检查下方预览并确认提交。` });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);
        processImportedData(data);
      } catch (err) {
        setImportStatus({ type: 'error', message: '读取 Excel 文件失败，请确认文件格式无误，或尝试复制粘贴方式' });
      }
    };
    reader.readAsBinaryString(file);
  };

  const handlePasteImport = () => {
    if (!pasteData.trim()) {
      setImportStatus({ type: 'error', message: '请输入要粘贴的表格内容' });
      return;
    }

    try {
      // Split by newlines then by tabs
      const lines = pasteData.trim().split(/\r?\n/);
      if (lines.length < 2) {
        setImportStatus({ type: 'error', message: '表格行数不足，请确保包含表头以及至少一行数据' });
        return;
      }

      const headers = lines[0].split('\t').map(h => h.trim());
      const rawData = [];

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const cells = lines[i].split('\t');
        const rowObject: any = {};
        headers.forEach((h, idx) => {
          rowObject[h] = cells[idx] ? cells[idx].trim() : '';
        });
        rawData.push(rowObject);
      }

      processImportedData(rawData);
    } catch (err) {
      setImportStatus({ type: 'error', message: '解析复制的数据失败，请确保格式正确' });
    }
  };

  const executeBatchImport = async () => {
    if (parsedImportRows.length === 0) return;
    setIsImporting(true);
    
    const successImports: UserAccount[] = [];
    const report: typeof importReport = [];
    let duplicatesCount = 0;

    for (const row of parsedImportRows) {
      const cleanedUser = row.username.trim().toLowerCase();
      const isDuplicate = users.some(u => u.username.toLowerCase() === cleanedUser) || 
                          successImports.some(u => u.username.toLowerCase() === cleanedUser);

      if (isDuplicate || !row.username) {
        duplicatesCount++;
        continue;
      }

      const salt = generateSalt();
      const tempPass = generateRandomPassword(8);
      const passwordHash = await hashPassword(tempPass, salt);

      const newUser: UserAccount = {
        id: `user-batch-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        username: cleanedUser,
        email: row.email || `${cleanedUser}@system.internal`,
        role: row.role,
        passwordHash,
        passwordSalt: salt,
        createdAt: new Date().toISOString(),
        mustResetPassword: true // Force imported users to change passwords on first login
      };

      successImports.push(newUser);
      report.push({
        username: newUser.username,
        email: newUser.email,
        role: newUser.role,
        tempPass
      });
    }

    if (successImports.length > 0) {
      onBatchAddUsers(successImports);
      setImportReport(report);
      setImportStatus({ 
        type: 'success', 
        message: `批量导入完成！成功创建 ${successImports.length} 个新用户（已过滤并跳过 ${duplicatesCount} 个重复用户名）。初始密码已随机生成，见下方凭证。` 
      });
      setParsedImportRows([]);
      setPasteData('');
    } else {
      setImportStatus({ 
        type: 'error', 
        message: `导入失败。所有包含的用户名均已存在（过滤了 ${duplicatesCount} 个重复项）。` 
      });
    }
    setIsImporting(false);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target?.result;
          const workbook = XLSX.read(bstr, { type: 'binary' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const data = XLSX.utils.sheet_to_json(worksheet);
          processImportedData(data);
        } catch (err) {
          setImportStatus({ type: 'error', message: '解析拖拽的文件失败，请重试' });
        }
      };
      reader.readAsBinaryString(file);
    }
  };

  // --- Handlers: Change User Role as Admin ---
  const handleRoleChange = (user: UserAccount, targetRole: UserRole) => {
    if (user.username === currentUsername) {
      alert('您不能更改自己当前处于登录态的权限角色');
      return;
    }
    const updated = { ...user, role: targetRole };
    onUpdateUser(updated);
  };

  const handleDeleteClick = (userId: string, username: string) => {
    if (username === currentUsername) {
      alert('无法删除您自己当前登录的账户');
      return;
    }
    if (window.confirm(`确定要彻底删除用户 "${username}" 吗？该操作不可撤销。`)) {
      onDeleteUser(userId);
    }
  };

  // Filter list
  const filteredUsers = users.filter(user => {
    const matchesSearch = user.username.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6" id="user-management-module">
      {/* 1. Header with Info banner */}
      <div className="bg-white rounded-xl border border-slate-250 p-6 shadow-3xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
            <Users className="text-indigo-600 w-5 h-5" />
            企业人员与账户权限管理
          </h2>
          <p className="text-slate-500 text-xs mt-1">
            管理员专属模块。支持快速增加单个员工账户、利用 Excel 表格进行万级用户批量导入、强制重置用户密码以及按需动态配置角色访问权限。
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200/60 self-start md:self-auto shrink-0">
          <button
            onClick={() => setActiveSubTab('list')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'list'
                ? 'bg-white text-slate-950 shadow-3xs border border-slate-200/50'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            人员名册 ({users.length})
          </button>
          {isAdmin && (
            <>
              <button
                onClick={() => setActiveSubTab('add')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeSubTab === 'add'
                    ? 'bg-white text-slate-950 shadow-3xs border border-slate-200/50'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                新增单条账户
              </button>
              <button
                onClick={() => setActiveSubTab('batch')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeSubTab === 'batch'
                    ? 'bg-white text-slate-950 shadow-3xs border border-slate-200/50'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel批量导入
              </button>
            </>
          )}
        </div>
      </div>

      {/* Warning if current user is not admin but viewing tab */}
      {!isAdmin && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-amber-800 text-xs leading-relaxed shadow-3xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">只读名册：</span>您当前正以 <span className="capitalize font-bold">【{currentRole}】</span> 权限访问系统。非超级管理员无权添加新成员、修改其角色权限或重置密码。如有变动需要，请联系系统管理员。
          </div>
        </div>
      )}

      {/* TAB 1: USER LIST */}
      {activeSubTab === 'list' && (
        <div className="bg-white rounded-xl border border-slate-250 p-6 shadow-3xs space-y-6">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="搜索用户名、邮箱..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-medium focus:outline-hidden transition-colors"
              />
            </div>

            {/* Role Filter tabs */}
            <div className="flex items-center gap-2 self-stretch sm:self-auto overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs text-slate-500 font-medium whitespace-nowrap flex items-center gap-1">
                <Filter className="w-3 h-3" />
                角色筛选:
              </span>
              {(['all', 'admin', 'developer', 'guest'] as const).map(role => (
                <button
                  key={role}
                  onClick={() => setRoleFilter(role)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors border whitespace-nowrap ${
                    roleFilter === role
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-3xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {role === 'all' ? '全部人员' : 
                   role === 'admin' ? '系统管理员' : 
                   role === 'developer' ? '开发测试员' : '访客审计员'}
                </button>
              ))}
            </div>
          </div>

          {/* Users Table */}
          <div className="border border-slate-200/80 rounded-xl overflow-hidden shadow-3xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/60 border-b border-slate-200 text-slate-700 text-xs font-bold">
                    <th className="p-4">用户名 (Username)</th>
                    <th className="p-4">电子邮箱 (Email)</th>
                    <th className="p-4">系统授权角色 (Role)</th>
                    <th className="p-4">创建时间 (Created At)</th>
                    <th className="p-4">强制重置密码</th>
                    {isAdmin && <th className="p-4 text-right">操作</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredUsers.length > 0 ? (
                    filteredUsers.map((user) => {
                      const isSelf = user.username === currentUsername;
                      return (
                        <tr 
                          key={user.id} 
                          className={`hover:bg-slate-50/50 transition-colors ${
                            isSelf ? 'bg-indigo-50/10' : ''
                          }`}
                        >
                          {/* Username */}
                          <td className="p-4">
                            <div className="flex items-center gap-2">
                              <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 uppercase">
                                {user.username.substring(0, 2)}
                              </div>
                              <div>
                                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                  {user.username}
                                  {isSelf && (
                                    <span className="text-[9px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-sm border border-indigo-200">
                                      您本人
                                    </span>
                                  )}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono block mt-0.5">ID: {user.id}</span>
                              </div>
                            </div>
                          </td>

                          {/* Email */}
                          <td className="p-4 font-medium text-slate-600">{user.email}</td>

                          {/* Role selector */}
                          <td className="p-4">
                            {isAdmin && !isSelf ? (
                              <div className="relative inline-block w-36">
                                <select
                                  value={user.role}
                                  onChange={(e) => handleRoleChange(user, e.target.value as UserRole)}
                                  className="w-full bg-slate-50 hover:bg-slate-100/70 border border-slate-200 focus:border-indigo-500 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-hidden cursor-pointer transition-colors"
                                >
                                  <option value="admin">系统管理员</option>
                                  <option value="developer">开发测试员</option>
                                  <option value="guest">访客审计员</option>
                                </select>
                              </div>
                            ) : (
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                user.role === 'admin' 
                                  ? 'bg-red-50 text-red-700 border-red-250' 
                                  : user.role === 'developer'
                                  ? 'bg-blue-50 text-blue-700 border-blue-250'
                                  : 'bg-slate-50 text-slate-700 border-slate-250'
                              }`}>
                                <Shield className="w-3 h-3" />
                                {user.role === 'admin' ? '系统管理员' : 
                                 user.role === 'developer' ? '开发测试员' : '访客审计员'}
                              </span>
                            )}
                          </td>

                          {/* Created date */}
                          <td className="p-4 text-slate-500 font-mono">
                            {new Date(user.createdAt).toLocaleDateString('zh-CN', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </td>

                          {/* Force Reset Indicator */}
                          <td className="p-4">
                            {user.mustResetPassword ? (
                              <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-semibold">
                                <AlertTriangle className="w-3 h-3 text-amber-500" />
                                待重置 (登录强制)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                                <Check className="w-3 h-3 text-slate-400" />
                                状态正常
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          {isAdmin && (
                            <td className="p-4 text-right whitespace-nowrap">
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleResetPasswordClick(user)}
                                  className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 rounded-lg hover:bg-slate-50 transition-colors shadow-3xs cursor-pointer flex items-center gap-1 text-[10px] font-semibold"
                                  title="重置用户密码"
                                >
                                  <Key className="w-3 h-3 text-slate-500 hover:text-indigo-600" />
                                  密码重置
                                </button>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteClick(user.id, user.username)}
                                    className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 rounded-lg hover:bg-slate-50 transition-colors shadow-3xs cursor-pointer"
                                    title="注销账户"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-400 font-medium">
                        未能筛选到任何匹配的人员账户
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MANUAL ADD USER */}
      {activeSubTab === 'add' && isAdmin && (
        <div className="bg-white rounded-xl border border-slate-250 p-6 shadow-3xs">
          <div className="pb-4 border-b border-slate-100 mb-6">
            <h3 className="text-sm font-bold text-slate-900">配置新用户系统访问凭证</h3>
            <p className="text-slate-500 text-xs mt-0.5">为本企业人员发放系统账户。创建成功后，对方可在登录页使用此账密进行登录。</p>
          </div>

          <form onSubmit={handleCreateUserSubmit} className="space-y-5 max-w-lg">
            {/* Error & Success Messages */}
            {singleAddError && (
              <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span className="font-semibold">{singleAddError}</span>
              </div>
            )}
            
            {singleAddSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-250 text-slate-900 text-xs rounded-xl flex flex-col gap-2.5 animate-in fade-in duration-200 shadow-3xs">
                <div className="flex items-start gap-2 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="font-bold">{singleAddSuccess.split('！')[0]}！</span>
                </div>
                <div className="bg-white border border-slate-150 p-3 rounded-lg font-mono text-[11px] leading-relaxed select-all">
                  <div className="flex justify-between items-center pb-1.5 border-b border-slate-100 mb-1.5 text-[10px] text-slate-400">
                    <span>🔑 初始身份凭证凭条：</span>
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-600">已生成安全哈希存储</span>
                  </div>
                  <div><span className="text-slate-400 font-sans">用户名:</span> {newUsername || '已生成'}</div>
                  <div><span className="text-slate-400 font-sans">临时密码:</span> {singleAddSuccess.split('初始密码为: ')[1]}</div>
                  <div className="text-[9px] text-amber-600 font-sans mt-1.5 flex items-center gap-1">
                    <Info className="w-3 h-3 text-amber-500" />
                    建议管理员复制并私发给对应人员
                  </div>
                </div>
              </div>
            )}

            {/* Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">用户名 (Username)</label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value.replace(/\s+/g, ''))}
                  placeholder="e.g. zhangsan"
                  className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">电子邮箱 (Email)</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. zhangsan@company.com"
                  className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">授权访问角色 (System Role)</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-bold focus:outline-hidden transition-colors cursor-pointer"
                >
                  <option value="developer">开发测试员 (Developer)</option>
                  <option value="admin">系统管理员 (Admin)</option>
                  <option value="guest">访客审计员 (Guest / Reporter)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">账户登录密码</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="请输入密码（最少 6 位）"
                    className="w-full pl-3 pr-20 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors"
                  />
                  <div className="absolute right-1.5 top-1 flex gap-1">
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-500 hover:text-slate-700 cursor-pointer text-[10px] font-bold"
                    >
                      {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateRandomPass}
                      className="px-1.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[10px] font-bold cursor-pointer"
                    >
                      随机密码
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow-md cursor-pointer transition-all flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                立即派发账户凭证
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: BATCH ADD USERS VIA EXCEL / CSV */}
      {activeSubTab === 'batch' && isAdmin && (
        <div className="bg-white rounded-xl border border-slate-250 p-6 shadow-3xs space-y-6">
          <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">通过 Excel / CSV 表格批量创建用户</h3>
              <p className="text-slate-500 text-xs mt-0.5 font-medium">使用预存的员工通讯录，一键在本地化存储中注册并分发系统控制槽位。</p>
            </div>

            {/* Template Download / Copy Helper */}
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  // Generate an Excel sheet template dynamically using xlsx!
                  const ws = XLSX.utils.json_to_sheet([
                    { '用户名 (Username)': 'li_hua', '电子邮箱 (Email)': 'lihua@company.com', '角色 (Role)': 'developer' },
                    { '用户名 (Username)': 'wang_wu', '电子邮箱 (Email)': 'wangwu@company.com', '角色 (Role)': 'guest' },
                    { '用户名 (Username)': 'zhao_liu', '电子邮箱 (Email)': 'zhaoliu@company.com', '角色 (Role)': 'admin' }
                  ]);
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'Template');
                  XLSX.writeFile(wb, 'OmniCI_Users_Import_Template.xlsx');
                }}
                className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:text-indigo-600 hover:border-indigo-150 text-[11px] font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1.5 shadow-3xs"
              >
                <Download className="w-3.5 h-3.5" />
                下载 Excel 模版
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Import Area Left (File Drag/Drop & Text Area fallbacks) */}
            <div className="space-y-4">
              <label className="block text-xs font-bold text-slate-800">
                方式 A：上传 Excel 或 CSV 文件 (Upload file)
              </label>

              <div 
                className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                  dragActive 
                    ? 'border-indigo-500 bg-indigo-50/30' 
                    : 'border-slate-300 hover:border-slate-400 bg-slate-50/40 hover:bg-slate-50'
                }`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="p-3 bg-indigo-100 text-indigo-700 rounded-full mb-3 shadow-3xs">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <span className="text-xs font-extrabold text-slate-800">点击此处或拖拽 Excel/CSV 文件至此</span>
                <span className="text-[10px] text-slate-400 mt-1 font-medium">支持标准扩展名 .xlsx, .xls 和 .csv 文件</span>
              </div>

              <div className="flex items-center gap-2 text-slate-300 py-1">
                <span className="h-px bg-slate-200 flex-1" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">或 (Or)</span>
                <span className="h-px bg-slate-200 flex-1" />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800 flex items-center justify-between">
                  <span>方式 B：直接贴入表格数据 (Direct Excel Row Copy-Paste)</span>
                  <span className="text-[9px] text-slate-400 font-sans">💡 提示：从 Excel 中框选多格并复制，即可直接贴入</span>
                </label>
                <textarea
                  value={pasteData}
                  onChange={(e) => setPasteData(e.target.value)}
                  placeholder={`用户名\t邮箱\t角色\nli_hua\tlihua@company.com\tdeveloper\nwang_wu\twangwu@company.com\tguest`}
                  rows={4}
                  className="w-full p-3 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-2xl text-xs font-mono focus:outline-hidden transition-colors"
                />
                <button
                  type="button"
                  onClick={handlePasteImport}
                  className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                >
                  <Clipboard className="w-3.5 h-3.5 text-slate-500" />
                  提交粘贴的数据进行解析
                </button>
              </div>
            </div>

            {/* Import Summary Right */}
            <div className="space-y-4">
              <label className="block text-xs font-bold text-slate-800">
                解析及操作状态 (Import Board)
              </label>

              {/* Status Indicator */}
              {importStatus.type !== 'idle' ? (
                <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs leading-relaxed ${
                  importStatus.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-950'
                }`}>
                  {importStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-bold">{importStatus.type === 'success' ? '解析成功' : '解析出现问题'}：</span>
                    {importStatus.message}
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl text-xs text-slate-500 text-center py-8">
                  等待导入源。通过左侧方式 A 上传文件或方式 B 直接复制粘贴，系统将即时解析预览。
                </div>
              )}

              {/* Parsed Rows Preview */}
              {parsedImportRows.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>📋 解析预览 ({parsedImportRows.length} 条待导入)</span>
                    <button
                      type="button"
                      onClick={() => setParsedImportRows([])}
                      className="text-red-500 hover:text-red-600 cursor-pointer font-bold"
                    >
                      清空预览
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[160px] overflow-y-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 sticky top-0 border-b border-slate-150">
                        <tr className="text-slate-600 font-bold">
                          <th className="p-2">用户名</th>
                          <th className="p-2">邮箱</th>
                          <th className="p-2">角色</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {parsedImportRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="p-2 font-bold">{row.username}</td>
                            <td className="p-2 font-medium">{row.email || '未填 (将自动补全)'}</td>
                            <td className="p-2 font-bold capitalize text-slate-500">{row.role}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    onClick={executeBatchImport}
                    disabled={isImporting}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold cursor-pointer transition-colors shadow-xs flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    {isImporting ? '正在批量哈希并加密导入中...' : '确认无误，一键导入测试集群'}
                  </button>
                </div>
              )}

              {/* Batch Success Import Report Credentials List */}
              {importReport.length > 0 && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4.5 space-y-3.5">
                  <div className="flex items-center justify-between pb-2 border-b border-indigo-200/50">
                    <span className="text-xs font-extrabold text-indigo-950 flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      已生成批次随机临时密码（待导出）
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        // Export generated credentials to .txt
                        const text = importReport.map(r => `用户名: ${r.username}\t邮箱: ${r.email}\t初始角色: ${r.role}\t初始临时密码: ${r.tempPass}`).join('\n');
                        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = `OmniCI_Batch_Users_Passwords_${Date.now()}.txt`;
                        link.click();
                      }}
                      className="text-[10px] bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-bold px-2 py-1 rounded cursor-pointer transition-colors flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      导出 TXT 文件
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    ⚠️ 提示：为了安全性，被导入的用户在其第一次登录时将被**强制限时修改密码**。请点击上方按钮导出或复制以下密码列表发放给对应测试或开发人员。
                  </p>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 max-h-[150px] overflow-y-auto font-mono text-[10px] leading-relaxed text-slate-700">
                    {importReport.map((u, i) => (
                      <div key={i} className="py-1 border-b border-slate-50 last:border-b-0 flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 truncate shrink-0 w-24">@{u.username}</span>
                        <span className="text-slate-400 truncate flex-1">{u.email}</span>
                        <span className="bg-indigo-50 border border-indigo-150 px-1.5 py-0.5 rounded text-indigo-700 shrink-0 font-bold select-all">{u.tempPass}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Password Reset Modal (Admin view) */}
      {resettingUser && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-250 rounded-2xl max-w-md w-full shadow-lg p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg border border-amber-200">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-950">
                    强制重置 [ @{resettingUser.username} ] 密码
                  </h3>
                  <p className="text-slate-400 text-[10px] mt-0.5">重置该人员的系统账户密码安全哈希</p>
                </div>
              </div>
              <button
                onClick={() => setResettingUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg border border-slate-100 hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {resetSuccessMessage ? (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 border border-emerald-250 rounded-xl text-slate-900 text-xs flex flex-col gap-3">
                  <div className="flex items-start gap-2 text-emerald-800 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>密码重置安全处理成功！</span>
                  </div>
                  <p className="text-[10px] text-slate-600 leading-normal">
                    已成功注销该用户原有的全部哈希盐信息并写入了全新的一对随机秘钥。对方账户在下一次登录时将**必须重设其密码**。
                  </p>
                  <div className="bg-white border border-indigo-100 p-3 rounded-lg font-mono text-center text-indigo-700 font-bold text-sm select-all tracking-wider shadow-3xs border-dashed">
                    {customResetPassword.trim() || generatedResetPassword}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setResettingUser(null)}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs"
                >
                  我知道了并关闭
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2 text-xs">
                  <label className="block font-bold text-slate-800">
                    自动生成的推荐安全密码 (推荐)
                  </label>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 select-all">
                    <span>{generatedResetPassword}</span>
                    <span className="text-[9px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-500 font-sans font-bold uppercase shrink-0">
                      随机临时码
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <label className="block font-bold text-slate-800">
                    或：手动指定新密码 (可留空，留空则自动应用随机码)
                  </label>
                  <input
                    type="text"
                    value={customResetPassword}
                    onChange={(e) => setCustomResetPassword(e.target.value)}
                    placeholder="不建议使用弱口令，至少需要 6 位"
                    className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors font-mono"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setResettingUser(null)}
                    className="px-4 py-2 bg-white border border-slate-200 text-slate-600 hover:text-slate-800 rounded-xl font-bold cursor-pointer transition-colors"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmResetPassword}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer transition-all shadow-xs"
                  >
                    确认应用新哈希
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
