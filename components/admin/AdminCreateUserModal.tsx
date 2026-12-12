import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  UserPlus,
  Mail,
  Lock,
  Shield,
  CheckCircle2,
  Loader2,
  Phone,
  Briefcase,
  Building2,
  KeyRound,
  AlertCircle,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { UserRole } from '../../types';
import {
  ACCESS_POINT_PRESETS,
  PermissionDefinition,
  getPermissionLabel,
  groupPermissionsByCategory,
} from './permissionsCatalog';

export interface CreateUserPayload {
  name: string;
  email: string;
  role: UserRole;
  department: string;
  phone: string;
  status: 'Ativo' | 'Inativo' | 'Suspenso';
  permissions: string[];
  createAuthAccount: boolean;
  password: string;
}

interface AdminCreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: CreateUserPayload) => Promise<void>;
  roles: { id: string; name: string; permissions?: string[] }[];
  saving: boolean;
  errorMessage: string | null;
  meshStyle: React.CSSProperties;
}

const DEPARTMENTS = [
  'Comercial & Vendas',
  'Financeiro & Tesouraria',
  'Recursos Humanos',
  'Projetos & Obras',
  'Frota & Logística',
  'Administração & TI',
  'Marketing & Comunicação',
  'Direcção Executiva',
  'Atendimento / Recepção',
];

export const AdminCreateUserModal: React.FC<AdminCreateUserModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  roles,
  saving,
  errorMessage,
  meshStyle,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.SALES);
  const [department, setDepartment] = useState('Comercial & Vendas');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<'Ativo' | 'Inativo' | 'Suspenso'>('Ativo');
  const [permissions, setPermissions] = useState<string[]>(['catalog.view', 'catalog.manage']);
  const [createAuthAccount, setCreateAuthAccount] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const groupedPermissions = useMemo(() => groupPermissionsByCategory(), []);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setEmail('');
      setRole(UserRole.SALES);
      setDepartment('Comercial & Vendas');
      setPhone('');
      setStatus('Ativo');
      setPermissions(['catalog.view', 'catalog.manage']);
      setCreateAuthAccount(true);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setLocalError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const togglePermission = (id: string) => {
    setLocalError(null);
    setPermissions((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const applyRoleDefaults = (selectedRole: string) => {
    setLocalError(null);
    const matched = roles.find((r) => r.name === selectedRole);
    if (matched && Array.isArray(matched.permissions) && matched.permissions.length > 0) {
      setPermissions([...matched.permissions]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!name.trim()) {
      setLocalError('Informe o nome completo do utilizador.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setLocalError('Informe um endereço de e-mail válido.');
      return;
    }

    if (permissions.length === 0) {
      setLocalError('Selecione pelo menos 1 Ponto de Acesso para definir os limites deste utilizador.');
      return;
    }

    if (createAuthAccount) {
      if (password.length < 6) {
        setLocalError('A senha inicial deve ter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('As senhas digitadas não coincidem.');
        return;
      }
    }

    await onCreate({
      name: name.trim(),
      email: cleanEmail,
      role,
      department,
      phone: phone.trim(),
      status,
      permissions,
      createAuthAccount,
      password,
    });
  };

  const displayedError = localError || errorMessage;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-market-navy/90 backdrop-blur-xl animate-in fade-in duration-300">
      <div
        className="bg-white rounded-[2.5rem] w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl relative border-t-[12px] border-market-blue overflow-hidden"
        style={meshStyle}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Fechar modal"
          className="absolute top-6 right-6 p-3.5 bg-slate-50 text-slate-400 hover:text-market-navy rounded-2xl border border-slate-100 transition-colors z-10"
        >
          <X size={22} />
        </button>

        {/* Header */}
        <div className="p-8 md:p-10 border-b border-slate-100 flex items-center gap-5 bg-white">
          <div className="w-16 h-16 bg-gradient-to-br from-market-blue to-market-navy text-white rounded-2xl flex items-center justify-center shadow-lg shrink-0">
            <UserPlus size={28} />
          </div>
          <div className="pr-12">
            <h3 className="text-2xl md:text-3xl font-black text-market-navy tracking-tight">
              Adicionar Novo Utilizador
            </h3>
            <p className="text-xs font-bold text-market-slate mt-1">
              Crie o utilizador diretamente no sistema e defina exatamente a quais pontos de acesso terá permissão.
            </p>
          </div>
        </div>

        {/* Form Body */}
        <form
          id="create-system-user-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 md:p-10 space-y-8 custom-scrollbar"
        >
          {displayedError && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-3">
              <AlertCircle size={18} className="shrink-0" />
              <span>{displayedError}</span>
            </div>
          )}

          {/* Dados Pessoais & Cargo */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-5">
            <h4 className="text-[11px] font-black uppercase tracking-[0.25em] text-market-blue flex items-center gap-2">
              <Briefcase size={15} /> 1. Identificação & Perfil no Sistema
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                  Nome Completo *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Carlos Mondlane"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                  E-mail de Acesso *
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="utilizador@exemplo.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                  Telefone
                </label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+258 84 000 0000"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                  Cargo / Função
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                >
                  {Object.values(UserRole).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                  Departamento
                </label>
                <div className="relative">
                  <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                  >
                    {DEPARTMENTS.map((dep) => (
                      <option key={dep} value={dep}>
                        {dep}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                  Estado da Conta
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                >
                  <option value="Ativo">Ativo (Permitido Entrar)</option>
                  <option value="Inativo">Inativo (Bloqueado)</option>
                  <option value="Suspenso">Suspenso (Bloqueado)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Credenciais de Login */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h4 className="text-[11px] font-black uppercase tracking-[0.25em] text-market-blue flex items-center gap-2">
                <KeyRound size={15} /> 2. Credenciais de Entrada (Login)
              </h4>

              <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setCreateAuthAccount(true)}
                  className={`px-3.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                    createAuthAccount
                      ? 'bg-market-navy text-white shadow-sm'
                      : 'text-slate-500 hover:text-market-navy'
                  }`}
                >
                  Definir Senha Agora
                </button>
                <button
                  type="button"
                  onClick={() => setCreateAuthAccount(false)}
                  className={`px-3.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                    !createAuthAccount
                      ? 'bg-market-navy text-white shadow-sm'
                      : 'text-slate-500 hover:text-market-navy'
                  }`}
                >
                  Apenas Pré-Registo
                </button>
              </div>
            </div>

            {createAuthAccount ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                    Senha Inicial (mín. 6 caracteres) *
                  </label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required={createAuthAccount}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-market-navy"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                    Confirmar Senha *
                  </label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required={createAuthAccount}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-3.5 text-sm font-medium outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/70 text-xs font-medium text-slate-600">
                O e-mail será registado na base interna com os pontos de acesso selecionados abaixo. Como a criação pública de contas está desativada, utilize <strong className="text-market-navy">Definir Senha Agora</strong> ou configure as credenciais deste utilizador no painel de autenticação.
              </div>
            )}
          </div>

          {/* Pontos de Acesso Restritos */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h4 className="text-[11px] font-black uppercase tracking-[0.25em] text-market-blue flex items-center gap-2">
                  <Shield size={15} /> 3. Pontos de Acesso Permitidos ({permissions.length} selecionados)
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  O utilizador terá acesso <strong className="text-market-navy">estritamente limitado</strong> aos pontos abaixo atribuídos.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyRoleDefaults(role)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-market-blue hover:text-white text-market-navy text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all"
                >
                  <RotateCcw size={12} /> Padrão do Cargo
                </button>
                <button
                  type="button"
                  onClick={() => setPermissions([])}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 text-[10px] font-bold uppercase tracking-wider transition-all"
                >
                  Limpar
                </button>
              </div>
            </div>

            {/* Quick Restriction Presets */}
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Atalhos Rápidos de Restrição:
              </p>
              <div className="flex flex-wrap gap-2">
                {ACCESS_POINT_PRESETS.map((preset) => {
                  const isExactMatch =
                    preset.permissions.length === permissions.length &&
                    preset.permissions.every((p) => permissions.includes(p));
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setLocalError(null);
                        setPermissions([...preset.permissions]);
                      }}
                      title={preset.description}
                      className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all ${
                        isExactMatch
                          ? 'bg-market-blue text-white border-market-blue shadow-md'
                          : 'bg-slate-50 text-market-navy border-slate-200 hover:border-market-blue/40 hover:bg-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Granular Permission Cards */}
            <div className="space-y-6 pt-2">
              {Object.entries(groupedPermissions).map(([category, perms]) => (
                <div key={category} className="space-y-3">
                  <div className="flex items-center gap-4">
                    <span className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">
                      {category}
                    </span>
                    <div className="h-px flex-1 bg-slate-100"></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(perms as PermissionDefinition[]).map((perm) => {
                      const active = permissions.includes(perm.id);
                      return (
                        <button
                          key={perm.id}
                          type="button"
                          onClick={() => togglePermission(perm.id)}
                          className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 ${
                            active
                              ? 'bg-market-blue border-market-blue text-white shadow-lg'
                              : 'bg-slate-50/60 border-slate-100 text-market-navy hover:border-market-blue/30 hover:bg-white'
                          }`}
                        >
                          <div
                            className={`p-2 rounded-xl shrink-0 ${
                              active ? 'bg-white/20 text-white' : 'bg-white text-market-blue shadow-sm'
                            }`}
                          >
                            {perm.icon}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-black tracking-tight">{perm.label}</p>
                              {active && <CheckCircle2 size={15} className="shrink-0" />}
                            </div>
                            <p
                              className={`text-[11px] leading-snug mt-1 ${
                                active ? 'text-white/80' : 'text-slate-500'
                              }`}
                            >
                              {perm.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Access Summary */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <p className="text-[10px] font-black uppercase tracking-widest text-market-navy mb-2">
                Resumo da Restrição Atribuída:
              </p>
              {permissions.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {permissions.map((permId) => (
                    <span
                      key={permId}
                      className="px-2.5 py-1 rounded-lg bg-market-blue/10 text-market-blue text-[10px] font-bold border border-market-blue/20"
                    >
                      {getPermissionLabel(permId)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-rose-600 font-bold">
                  Nenhum ponto selecionado — escolha pelo menos 1 ponto de acesso acima.
                </p>
              )}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="p-6 md:px-10 bg-white border-t border-slate-100 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="market-button market-button-outline px-8 py-4 text-xs uppercase tracking-widest"
          >
            Cancelar
          </button>
          <button
            form="create-system-user-form"
            type="submit"
            disabled={saving}
            className="market-button market-button-primary flex-1 py-4 text-xs uppercase tracking-widest flex items-center justify-center gap-2.5 shadow-xl"
          >
            {saving ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <>
                <UserPlus size={18} /> Criar Utilizador & Aplicar Restrições
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
