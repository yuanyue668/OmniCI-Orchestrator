import React, { useState } from 'react';
import { 
  Lock, User, Eye, EyeOff, ShieldAlert, Key, 
  CheckCircle2, AlertCircle, RefreshCw, Layers, ArrowRight 
} from 'lucide-react';
import { UserAccount, UserRole } from '../types';
import { hashPassword } from '../lib/crypto';

interface LoginProps {
  users: UserAccount[];
  onLoginSuccess: (user: UserAccount) => void;
  onResetPasswordRequest: (username: string, newPass: string) => Promise<boolean>;
}

export const Login: React.FC<LoginProps> = ({ 
  users, 
  onLoginSuccess,
  onResetPasswordRequest
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Password reset mode state
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetUsername, setResetUsername] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');
  const [resetError, setResetError] = useState('');

  // Standard pre-seeding credentials list for visual helpers (very easy testing!)
  const testAccounts = [
    { label: '系统管理员 (Admin)', username: 'admin', password: 'admin123', color: 'border-red-200 hover:border-red-400 bg-red-50/20 text-red-700' },
    { label: '开发测试员 (Dev)', username: 'developer', password: 'dev123', color: 'border-blue-200 hover:border-blue-400 bg-blue-50/20 text-blue-700' },
    { label: '访客审计员 (Guest)', username: 'guest', password: 'guest123', color: 'border-slate-200 hover:border-slate-400 bg-slate-50 text-slate-700' }
  ];

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    if (!username.trim() || !password) {
      setError('请输入用户名和密码');
      setIsLoading(false);
      return;
    }

    const cleanedUsername = username.trim().toLowerCase();
    const user = users.find(u => u.username.toLowerCase() === cleanedUsername);

    if (!user) {
      setError('未找到该用户名，请检查拼写');
      setIsLoading(false);
      return;
    }

    try {
      // Securely hash password using user's salt
      const enteredHash = await hashPassword(password, user.passwordSalt);
      
      if (enteredHash === user.passwordHash) {
        // Correct password
        onLoginSuccess(user);
      } else {
        setError('登录密码错误，请重新输入');
      }
    } catch (err) {
      setError('密码安全性校验失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickLogin = (uname: string, pass: string) => {
    setUsername(uname);
    setPassword(pass);
    setError('');
  };

  const handleSelfPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetSuccessMsg('');

    if (!resetUsername.trim() || !resetNewPass || !resetConfirmPass) {
      setResetError('所有字段均为必填项');
      return;
    }

    if (resetNewPass.length < 6) {
      setResetError('新密码不能少于 6 位');
      return;
    }

    if (resetNewPass !== resetConfirmPass) {
      setResetError('两次输入的新密码不一致');
      return;
    }

    const cleanedUsername = resetUsername.trim().toLowerCase();
    const exists = users.find(u => u.username.toLowerCase() === cleanedUsername);
    if (!exists) {
      setResetError('该用户名不存在，请核实用户名');
      return;
    }

    setIsLoading(true);
    const success = await onResetPasswordRequest(cleanedUsername, resetNewPass);
    setIsLoading(false);

    if (success) {
      setResetSuccessMsg(`已成功重置密码！现在可以使用新密码直接登录。`);
      // Prefill login
      setUsername(cleanedUsername);
      setPassword(resetNewPass);
      // Wait shortly then exit reset mode
      setTimeout(() => {
        setIsResetMode(false);
        setResetUsername('');
        setResetNewPass('');
        setResetConfirmPass('');
        setResetSuccessMsg('');
      }, 2500);
    } else {
      setResetError('系统密码重置过程出错，请重试');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans select-none relative overflow-hidden" id="login-screen-view">
      {/* Dynamic graphic backgrounds */}
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/25 via-slate-900 to-slate-950 pointer-events-none" />
      
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-4 z-10 animate-in fade-in slide-in-from-top-6 duration-300">
        <div className="inline-flex p-3 bg-indigo-600 text-white rounded-2xl shadow-lg border border-indigo-500/30">
          <Layers className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight">OmniCI Orchestrator</h2>
          <p className="text-slate-400 text-xs mt-1 font-medium">分布式自动化测试集群管理系统</p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10 animate-in fade-in zoom-in-95 duration-300">
        <div className="bg-white border border-slate-200/80 rounded-2xl py-8 px-6 sm:px-10 shadow-xl space-y-6">
          
          {/* STANDARD MODE: SIGN IN */}
          {!isResetMode ? (
            <div className="space-y-5">
              <div className="text-center">
                <h3 className="text-sm font-bold text-slate-900">用户身份鉴权登录</h3>
                <p className="text-slate-400 text-[10px] mt-0.5 font-medium">输入系统账户及密码以连接测试控制中枢</p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2 animate-in fade-in duration-200">
                  <AlertCircle className="w-4.5 h-4.5 text-red-500 shrink-0 mt-0.5" />
                  <span className="font-semibold leading-relaxed">{error}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {/* Username */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-indigo-500" />
                    用户名 (Username)
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="请输入您的系统用户名"
                    className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors"
                  />
                </div>

                {/* Password */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5 text-indigo-500" />
                      登录密码 (Password)
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsResetMode(true)}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer hover:underline"
                    >
                      忘记密码？
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="请输入密码"
                      className="w-full pl-3 pr-10 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isLoading ? '安全协议校验中...' : '建立安全通道并登录'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* QUICK LOGIN CARDS PANEL FOR DELIGHTFUL EVALUATION */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center">
                  ⚡ 体验控制台：点击一键快捷填充登录
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {testAccounts.map((acc, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleQuickLogin(acc.username, acc.password)}
                      className={`border rounded-xl p-2.5 cursor-pointer flex items-center justify-between transition-all hover:scale-[1.01] hover:shadow-2xs ${acc.color}`}
                    >
                      <div>
                        <span className="text-[10px] font-extrabold block leading-tight">{acc.label}</span>
                        <span className="text-[9px] text-slate-500 font-mono block mt-0.5">帐号: {acc.username}</span>
                      </div>
                      <span className="text-[9px] font-mono font-bold bg-white/70 px-1.5 py-0.5 rounded border border-slate-200">
                        {acc.password}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* RESET PASSWORD MODE */
            <div className="space-y-5">
              <div className="text-center">
                <h3 className="text-sm font-bold text-slate-900">自助密码安全重置</h3>
                <p className="text-slate-400 text-[10px] mt-0.5 font-medium">输入用户名和新密码完成密码安全恢复</p>
              </div>

              {resetError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <span className="font-semibold">{resetError}</span>
                </div>
              )}

              {resetSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-250 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="font-bold">{resetSuccessMsg}</span>
                </div>
              )}

              <form onSubmit={handleSelfPasswordReset} className="space-y-4">
                {/* Username */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">用户名 (Username)</label>
                  <input
                    type="text"
                    required
                    value={resetUsername}
                    onChange={(e) => setResetUsername(e.target.value)}
                    placeholder="请输入您要找回密码的用户名"
                    className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-255 rounded-xl text-xs font-semibold focus:outline-hidden focus:border-indigo-500"
                  />
                </div>

                {/* New Password */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">设定新密码</label>
                  <input
                    type="password"
                    required
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    placeholder="请输入新密码（最少 6 位）"
                    className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-255 rounded-xl text-xs font-semibold focus:outline-hidden focus:border-indigo-500"
                  />
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">再次输入新密码</label>
                  <input
                    type="password"
                    required
                    value={resetConfirmPass}
                    onChange={(e) => setResetConfirmPass(e.target.value)}
                    placeholder="确保与上方新密码相同"
                    className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-255 rounded-xl text-xs font-semibold focus:outline-hidden focus:border-indigo-500"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(false);
                      setResetError('');
                      setResetSuccessMsg('');
                    }}
                    className="w-1/3 py-2 bg-white border border-slate-200 text-slate-600 hover:text-slate-800 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                  >
                    返回登录
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-2/3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1"
                  >
                    {isLoading ? '哈希重新加密中...' : '提交重置密码'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
