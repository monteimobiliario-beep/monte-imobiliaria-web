import React, { useState, useEffect, useMemo } from 'react';
import { Database, UserCheck, Award, Palette, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { db, registerAuthUserWithoutSessionSwitch } from '../supabaseClient';
import { Employee, User } from '../types';
import { useBranding } from '../BrandingContext';

// Import Modular Components
import { AdminHeader } from '../components/admin/AdminHeader';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import { AdminRolesTab } from '../components/admin/AdminRolesTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { AdminHealthTab } from '../components/admin/AdminHealthTab';
import { AdminAuditModal } from '../components/admin/AdminAuditModal';
import { AdminPermissionModal } from '../components/admin/AdminPermissionModal';
import { AdminCreateUserModal, CreateUserPayload } from '../components/admin/AdminCreateUserModal';
import { getPermissionLabel, groupPermissionsByCategory } from '../components/admin/permissionsCatalog';

const AdminView: React.FC<{ currentUser: User | null }> = ({ currentUser }) => {
  const [users, setUsers] = useState<Employee[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingUser, setEditingUser] = useState<Employee | null>(null);
  const [editingRole, setEditingRole] = useState<any>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showAudit, setShowAudit] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'settings' | 'health'>('users');
  const [dbHealth, setDbHealth] = useState<any[]>([]);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [logFilters, setLogFilters] = useState({ admin: '', target: '', action: '' });
  const [logSort, setLogSort] = useState<'desc' | 'asc'>('desc');

  const { settings, updateSettings } = useBranding();
  const [tempSettings, setTempSettings] = useState(settings);
  const [isBrandingSaving, setIsBrandingSaving] = useState(false);

  const meshStyle = { backgroundImage: `radial-gradient(rgba(0,0,0,0.03) 1px, transparent 1px)`, backgroundSize: '24px 24px' };

  useEffect(() => {
    setTempSettings(settings);
  }, [settings]);

  useEffect(() => {
    fetchInitialData();
  }, []);

  async function fetchInitialData() {
    setLoading(true);
    try {
      const { data: userData } = await db.hr('employees').select('*').order('name');
      const { data: roleData } = await db.core('roles').select('*').order('name');
      setUsers(userData || []);
      setRoles(roleData || []);
    } catch (e) {
      console.warn('Aviso ao carregar dados administrativos:', e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchAuditLogs() {
    setLoadingLogs(true);
    try {
      const { data, error } = await db.core('audit_logs')
        .select('*')
        .order('created_at', { ascending: logSort === 'asc' })
        .limit(100);
      if (!error && data) {
        setAuditLogs(data);
      }
    } catch (e) {
      console.warn('Aviso ao carregar logs de auditoria:', e);
    } finally {
      setLoadingLogs(false);
    }
  }

  useEffect(() => {
    if (showAudit) {
      fetchAuditLogs();
    }
  }, [showAudit, logSort]);

  async function logAction(action: string, target: string, details: string) {
    if (!currentUser) return;
    try {
      await db.core('audit_logs').insert([{
        admin_id: currentUser.id,
        admin_name: currentUser.name,
        target_user_name: target,
        action_type: action,
        change_details: details
      }]);
    } catch (e) {}
  }

  async function checkHealth() {
    setIsCheckingHealth(true);
    const tables = [
      { n: 'properties', s: 'catalog' },
      { n: 'contact_requests', s: 'catalog' },
      { n: 'employees', s: 'hr' },
      { n: 'job_vacancies', s: 'hr' },
      { n: 'transactions', s: 'finance' },
      { n: 'projects', s: 'finance' },
      { n: 'vehicles', s: 'fleet' },
      { n: 'roles', s: 'core' }
    ];
    const results = await Promise.all(tables.map(async t => {
      try {
        // @ts-ignore
        const { count, error } = await db[t.s](t.n).select('*', { count: 'exact', head: true });
        return { table: `${t.s}.${t.n}`, status: error ? 'error' : 'ok', count: count || 0 };
      } catch {
        return { table: `${t.s}.${t.n}`, status: 'error', count: 0 };
      }
    }));
    setDbHealth(results as any);
    setIsCheckingHealth(false);
    logAction('HEALTH_CHECK', 'Sistema', 'Verificação de integridade concluída');
  }

  const handleCreateUser = async (payload: CreateUserPayload) => {
    setCreatingUser(true);
    setCreateError(null);
    setAdminFeedback(null);

    try {
      const cleanEmail = payload.email.trim().toLowerCase();
      const alreadyInList = users.some(
        (u) => (u.email || '').trim().toLowerCase() === cleanEmail
      );
      if (alreadyInList) {
        setCreateError(`Já existe um utilizador registado no sistema com o e-mail "${cleanEmail}". Edite os pontos de acesso na lista.`);
        setCreatingUser(false);
        return;
      }

      const { error: insertError } = await db.hr('employees').insert([{
        name: payload.name,
        email: cleanEmail,
        role: payload.role,
        department: payload.department,
        phone: payload.phone,
        status: payload.status,
        salary: 0,
        avatar: '',
        permissions: payload.permissions,
      }]);

      if (insertError) {
        throw insertError;
      }

      let authNote = 'O utilizador poderá ativar a sua senha em /login → Criar Conta usando este e-mail.';
      if (payload.createAuthAccount && payload.password) {
        const authResult = await registerAuthUserWithoutSessionSwitch({
          email: cleanEmail,
          password: payload.password,
          name: payload.name,
        });
        if (!authResult.ok) {
          authNote = `Utilizador adicionado no sistema, mas houve um aviso ao criar a senha no Auth: ${authResult.message}`;
        } else {
          authNote = authResult.message;
        }
      }

      const accessSummary = payload.permissions.map(getPermissionLabel).join(', ');
      await logAction(
        'USER_CREATE',
        payload.name,
        `Criado (${cleanEmail}) com acesso restrito a: ${accessSummary}`
      );

      setShowCreateModal(false);
      await fetchInitialData();
      setAdminFeedback({
        type: 'success',
        text: `Utilizador "${payload.name}" criado com ${payload.permissions.length} ponto(s) de acesso! ${authNote}`,
      });
    } catch (err: any) {
      setCreateError(err?.message || 'Não foi possível criar o utilizador na base de dados.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleSavePerms = async () => {
    setSaving(true);
    setAdminFeedback(null);
    try {
      const target = editingUser || editingRole;
      if (!target) {
        setSaving(false);
        return;
      }
      if (editingUser) {
        const { error } = await db.hr('employees')
          .update({
            permissions: editingUser.permissions || [],
            status: editingUser.status || 'Ativo',
          })
          .eq('id', editingUser.id);
        if (error) throw error;
        const accessSummary = (editingUser.permissions || []).length > 0
          ? (editingUser.permissions || []).map(getPermissionLabel).join(', ')
          : `Padrão do cargo (${editingUser.role})`;
        await logAction(
          'PERM_SYNC',
          editingUser.name,
          `Estado: ${editingUser.status || 'Ativo'} | Pontos de acesso: ${accessSummary}`
        );
      } else if (editingRole) {
        const { error } = await db.core('roles')
          .update({ permissions: editingRole.permissions || [] })
          .eq('id', editingRole.id);
        if (error) throw error;
        await logAction('PERM_SYNC', editingRole.name || 'Role', 'Permissões padrão do cargo atualizadas');
      }

      setEditingUser(null);
      setEditingRole(null);
      await fetchInitialData();
      setAdminFeedback({
        type: 'success',
        text: 'Pontos de acesso atualizados e sincronizados com sucesso!',
      });
    } catch (err: any) {
      setAdminFeedback({
        type: 'error',
        text: err?.message || 'Falha ao guardar alterações de acesso.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBrandingSaving(true);
    try {
      await updateSettings(tempSettings);
      await logAction('BRANDING_UPDATE', 'Identidade Visual', 'Configurações visuais atualizadas');
    } finally {
      setIsBrandingSaving(false);
    }
  };

  const groupedPermissions = useMemo(() => groupPermissionsByCategory(), []);

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log: any) => {
      const matchAdmin = !logFilters.admin || (log.admin_name || '').toLowerCase().includes(logFilters.admin.toLowerCase());
      const matchTarget = !logFilters.target || (log.target_user_name || '').toLowerCase().includes(logFilters.target.toLowerCase());
      const matchAction = !logFilters.action || log.action_type === logFilters.action;
      return matchAdmin && matchTarget && matchAction;
    });
  }, [auditLogs, logFilters]);

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20 max-w-[1600px] mx-auto">
      <AdminHeader loading={loading} meshStyle={meshStyle} onAuditClick={() => setShowAudit(true)} onRefresh={fetchInitialData} />

      {adminFeedback && (
        <div
          className={`p-4 md:p-5 rounded-2xl border flex items-center justify-between gap-4 text-xs font-bold shadow-sm ${
            adminFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-3">
            {adminFeedback.type === 'success' ? <CheckCircle2 size={18} className="shrink-0" /> : <AlertCircle size={18} className="shrink-0" />}
            <span>{adminFeedback.text}</span>
          </div>
          <button type="button" onClick={() => setAdminFeedback(null)} className="p-1 opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex p-2 bg-white rounded-[2.5rem] border border-slate-100 w-full max-w-2xl mx-auto shadow-xl">
         {[
           { id: 'users', label: 'Utilizadores', icon: <UserCheck size={16} className="inline mr-2" /> },
           { id: 'roles', label: 'Cargos Base', icon: <Award size={16} className="inline mr-2" /> },
           { id: 'settings', label: 'Marca', icon: <Palette size={16} className="inline mr-2" /> },
           { id: 'health', label: 'Sistema', icon: <Database size={16} className="inline mr-2" /> },
         ].map((tab: any) => (
           <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex-1 py-4 rounded-[2rem] text-[10px] font-bold uppercase tracking-widest transition-all ${activeTab === tab.id ? 'bg-market-blue text-white shadow-lg' : 'text-market-slate'}`}>
             {tab.icon}
             {tab.label}
           </button>
         ))}
      </div>

      {activeTab === 'users' && (
        <AdminUsersTab
          users={users}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onEditUser={setEditingUser}
          onAddUserClick={() => {
            setCreateError(null);
            setShowCreateModal(true);
          }}
          meshStyle={meshStyle}
        />
      )}
      {activeTab === 'roles' && <AdminRolesTab roles={roles} rolesLoading={loading} onEditRole={setEditingRole} meshStyle={meshStyle} />}
      {activeTab === 'settings' && <AdminSettingsTab tempSettings={tempSettings} setTempSettings={setTempSettings} isBrandingSaving={isBrandingSaving} handleSaveBranding={handleSaveBranding} meshStyle={meshStyle} />}
      {activeTab === 'health' && <AdminHealthTab dbHealth={dbHealth} isCheckingHealth={isCheckingHealth} checkSystemHealth={checkHealth} meshStyle={meshStyle} />}

      <AdminAuditModal show={showAudit} onClose={() => setShowAudit(false)} loading={loadingLogs} logs={filteredAuditLogs} filters={logFilters} setFilters={setLogFilters} sortOrder={logSort} setSortOrder={setLogSort} meshStyle={meshStyle} />

      <AdminCreateUserModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateUser}
        roles={roles}
        saving={creatingUser}
        errorMessage={createError}
        meshStyle={meshStyle}
      />

      <AdminPermissionModal 
        editingUser={editingUser} 
        editingRole={editingRole} 
        onClose={() => { setEditingUser(null); setEditingRole(null); }}
        onSave={handleSavePerms}
        saving={saving}
        onTogglePermission={(id) => {
          const target = editingUser || editingRole;
          const currentPerms = target?.permissions || [];
          const next = currentPerms.includes(id) ? currentPerms.filter((p: any) => p !== id) : [...currentPerms, id];
          editingUser ? setEditingUser({...editingUser, permissions: next}) : setEditingRole({...editingRole, permissions: next});
        }}
        onSetPermissions={(next) => {
          if (editingUser) {
            setEditingUser({ ...editingUser, permissions: next });
          } else if (editingRole) {
            setEditingRole({ ...editingRole, permissions: next });
          }
        }}
        onChangeUserStatus={(nextStatus) => {
          if (editingUser) {
            setEditingUser({ ...editingUser, status: nextStatus });
          }
        }}
        onResetToDefault={() => {
          if (editingUser) {
            const matchingRole = roles.find(r => r.name === editingUser.role);
            setEditingUser({ ...editingUser, permissions: matchingRole?.permissions || [] });
          }
        }}
        groupedPermissions={groupedPermissions}
        meshStyle={meshStyle}
      />
    </div>
  );
};

export default AdminView;
