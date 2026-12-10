import React from 'react';
import { X, Award, Shield, RotateCcw, CheckCircle2, Loader2, Save } from 'lucide-react';
import { ACCESS_POINT_PRESETS, PermissionDefinition } from './permissionsCatalog';

interface AdminPermissionModalProps {
  editingUser: any;
  editingRole: any;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  onTogglePermission: (id: string) => void;
  onSetPermissions?: (perms: string[]) => void;
  onChangeUserStatus?: (status: 'Ativo' | 'Inativo' | 'Suspenso') => void;
  onResetToDefault: () => void;
  groupedPermissions: Record<string, PermissionDefinition[]>;
  meshStyle: React.CSSProperties;
}

export const AdminPermissionModal: React.FC<AdminPermissionModalProps> = ({
  editingUser,
  editingRole,
  onClose,
  onSave,
  saving,
  onTogglePermission,
  onSetPermissions,
  onChangeUserStatus,
  onResetToDefault,
  groupedPermissions,
  meshStyle,
}) => {
  if (!editingUser && !editingRole) return null;

  const currentPerms: string[] = editingUser
    ? editingUser.permissions || []
    : editingRole?.permissions || [];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-market-navy/90 backdrop-blur-2xl animate-in fade-in duration-300">
      <div
        className="bg-white rounded-[3rem] w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl relative border-t-[14px] border-market-blue overflow-hidden"
        style={meshStyle}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-6 right-6 p-3.5 bg-slate-50 text-slate-400 hover:text-market-navy rounded-2xl border border-slate-100 transition-colors"
        >
          <X size={22} />
        </button>

        <div className="p-8 md:p-10 border-b border-slate-100 flex flex-col md:flex-row md:items-center gap-6 bg-white">
          <div className="w-20 h-20 bg-market-navy rounded-3xl flex items-center justify-center text-white overflow-hidden shrink-0 shadow-lg">
            {editingUser ? (
              editingUser.avatar ? (
                <img src={editingUser.avatar} alt={editingUser.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-black">
                  {(editingUser.name || 'U').charAt(0).toUpperCase()}
                </span>
              )
            ) : (
              <Award size={36} />
            )}
          </div>
          <div className="flex-1 min-w-0 pr-10">
            <h3 className="text-2xl md:text-3xl font-black tracking-tight text-market-navy truncate">
              {editingUser ? editingUser.name : `Matriz: ${editingRole?.name}`}
            </h3>
            <div className="flex flex-wrap items-center gap-4 mt-2">
              <p className="text-[11px] font-bold text-market-blue uppercase tracking-[0.25em] flex items-center gap-2">
                <Shield size={16} /> Pontos de Acesso ({currentPerms.length})
              </p>
              {editingUser && (
                <>
                  <button
                    type="button"
                    onClick={onResetToDefault}
                    className="text-[10px] font-bold text-market-slate hover:text-market-blue uppercase flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw size={13} /> Padrão ({editingUser.role})
                  </button>
                  {onChangeUserStatus && (
                    <select
                      value={editingUser.status || 'Ativo'}
                      onChange={(e) => onChangeUserStatus(e.target.value as any)}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] font-bold text-market-navy outline-none focus:border-market-blue"
                    >
                      <option value="Ativo">Conta: Ativa</option>
                      <option value="Suspenso">Conta: Suspensa</option>
                      <option value="Inativo">Conta: Inativa</option>
                    </select>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-10 space-y-10 custom-scrollbar">
          {editingUser && onSetPermissions && (
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/70 space-y-2.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Restringir Rapidamente a um Ponto de Acesso:
              </p>
              <div className="flex flex-wrap gap-2">
                {ACCESS_POINT_PRESETS.map((preset) => {
                  const isExact =
                    preset.permissions.length === currentPerms.length &&
                    preset.permissions.every((p) => currentPerms.includes(p));
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSetPermissions([...preset.permissions])}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all ${
                        isExact
                          ? 'bg-market-blue text-white border-market-blue shadow-sm'
                          : 'bg-white text-market-navy border-slate-200 hover:border-market-blue/40'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onSetPermissions([])}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-600 hover:text-white transition-all"
                >
                  Limpar
                </button>
              </div>
            </div>
          )}

          {Object.entries(groupedPermissions).map(([category, perms]) => (
            <div key={category} className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-px flex-1 bg-slate-100"></div>
                <h4 className="text-[11px] font-black uppercase tracking-[0.35em] text-market-slate">
                  {category}
                </h4>
                <div className="h-px flex-1 bg-slate-100"></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(perms as PermissionDefinition[]).map((p) => {
                  const isActive = currentPerms.includes(p.id);

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onTogglePermission(p.id)}
                      className={`p-5 rounded-3xl border-2 text-left transition-all duration-300 group relative overflow-hidden ${
                        isActive
                          ? 'bg-market-blue border-market-blue text-white shadow-xl'
                          : 'bg-white border-slate-100 text-market-navy hover:border-market-blue/30'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className={`p-2.5 rounded-xl ${isActive ? 'bg-white/20' : 'bg-slate-50 text-market-blue'}`}>
                          {p.icon}
                        </div>
                        {isActive && <CheckCircle2 size={18} className="animate-in zoom-in" />}
                      </div>
                      <p className="text-xs font-black uppercase tracking-tight mb-1">{p.label}</p>
                      <p className={`text-[11px] leading-relaxed ${isActive ? 'text-white/80' : 'text-market-slate'}`}>
                        {p.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-6 md:px-10 bg-white border-t border-slate-100 space-y-3">
          {editingUser && currentPerms.length === 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              Atenção: com 0 pontos selecionados, este utilizador herdará as permissões padrão do cargo ({editingUser.role}). Selecione pelo menos 1 ponto acima para restringir o acesso.
            </div>
          )}
          <div className="flex gap-4">
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="market-button market-button-primary flex-1 py-4 text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3"
            >
              {saving ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                <>
                  <Save size={20} /> Guardar Pontos de Acesso
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="market-button market-button-outline px-8 py-4 text-xs uppercase tracking-widest"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
