import React, { useState } from 'react';
import { Lock, ShieldAlert, CheckCircle2, AlertCircle, ArrowRight, Layers } from 'lucide-react';
import { UserAccount } from '../types';
import { hashPassword } from '../lib/crypto';

interface ForcePasswordResetProps {
  user: UserAccount;
  onPasswordResetComplete: (updatedUser: UserAccount) => void;
}

export const ForcePasswordReset: React.FC<ForcePasswordResetProps> = ({ 
  user, 
  onPasswordResetComplete 
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!newPassword || !confirmPassword) {
      setError('请输入并确认您的密码');
      return;
    }

    if (newPassword.length < 6) {
      setError('安全机制要求密码长度不得少于 6 位');
      return;
    }

    if (newPassword === 'admin123' || newPassword === 'dev123' || newPassword === 'guest125') {
      setError('处于安全考量，请勿设定默认演示密码作为您的专属密码');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('两次密码输入不匹配，请重新输入');
      return;
    }

    setIsLoading(true);
    try {
      const salt = user.passwordSalt; // Keep salt or generate new salt
      const newHash = await hashPassword(newPassword, salt);
      
      const updatedUser: UserAccount = {
        ...user,
        passwordHash: newHash,
        mustResetPassword: false // Clear the flag!
      };

      setSuccess(true);
      setTimeout(() => {
        onPasswordResetComplete(updatedUser);
      }, 1500);
    } catch (err) {
      setError('重置密码安全验证异常，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans relative overflow-hidden" id="force-password-reset-view">
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-900 to-slate-950 pointer-events-none" />
      
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-4 z-10 animate-in fade-in slide-in-from-top-6 duration-300">
        <div className="inline-flex p-3 bg-amber-600 text-white rounded-2xl shadow-lg border border-amber-500/30">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight">企业数据安全性校验</h2>
          <p className="text-slate-400 text-xs mt-1 font-medium">首次登录或管理员重置后，必须强制设定专属登录密码</p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10 animate-in fade-in zoom-in-95 duration-300">
        <div className="bg-white border border-slate-200/80 rounded-2xl py-8 px-6 sm:px-10 shadow-xl space-y-6">
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl flex items-start gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">安全提醒：</span>您当前的账户 [ <span className="font-bold">@{user.username}</span> ] 密码处于临时密码状态，为保障数据完整性，请在设定专属长效密码后方可正常进行流水线及节点管控。
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-750 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span className="font-semibold">{error}</span>
              </div>
            )}

            {success && (
              <div className="p-3 bg-emerald-50 border border-emerald-250 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="font-bold">密码重设已验证，正在建立安全会话...</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-indigo-500" />
                  设定专属新密码
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="长度最少 6 位，不推荐使用弱密码"
                  className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-indigo-500" />
                  再次输入以确认
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="确保两次密码输入完全相同"
                  className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-50/50 border border-slate-250 focus:border-indigo-500 rounded-xl text-xs font-semibold focus:outline-hidden transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || success}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow-md cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isLoading ? '正在进行安全哈希同步...' : '设定密码并登录系统'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
