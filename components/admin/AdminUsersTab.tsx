import React from 'react';
import { Search, UserCog, UserPlus, ShieldCheck, Mail } from 'lucide-react';
import { Employee } from '../../types';
import { getPermissionLabel } from './permissionsCatalog';

interface AdminUsersTabProps {
  users: Employee[];
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onEditUser: (user: Employee) => void;
  onAddUserClick: () => void;
  meshStyle: React.CSSProperties;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  users,
  searchTerm,
  setSearchTerm,
  onEditUser,
  onAddUserClick,
  meshStyle,
}) => {
  const filteredUsers = users.filter((u) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.role || '').toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q)
    );
  });

  const getStatusBadge = (status?: string) => {
    if (status === 'Suspenso') {
      return 'bg-rose-50 text-rose-600 border-rose-200';
    }
    if (status === 'Inativo') {
      return 'bg-slate-100 text-slate-500 border-slate-200';
    }
    return 'bg-emerald-50 text-emerald-600 border-emerald-200';
  };

  return (
    <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl overflow-hidden" style={meshStyle}>
      <div className="p-6 md:p-10 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-market-slate" size={18} />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Localizar por nome, e-mail ou cargo..."
            className="w-full pl-14 pr-5 py-4 bg-slate-50 rounded-2xl border border-slate-200 font-medium text-sm outline-none focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
          />
        </div>

        <button
          type="button"
          onClick={onAddUserClick}
          className="market-button market-button-primary px-6 py-4 text-xs uppercase tracking-widest flex items-center justify-center gap-2.5 shadow-xl shrink-0"
        >
          <UserPlus size={18} /> Adicionar Utilizador
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50/50 text-[10px] font-bold text-market-slate uppercase tracking-widest border-b border-slate-100">
              <th className="px-6 md:px-10 py-6">Utilizador / Cargo</th>
              <th className="px-6 md:px-10 py-6">Pontos de Acesso Atribuídos</th>
              <th className="px-6 md:px-10 py-6 text-center">Estado</th>
              <th className="px-6 md:px-10 py-6 text-right">Gerir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.length > 0 ? (
              filteredUsers.map((user) => {
                const perms = Array.isArray(user.permissions) ? user.permissions : [];
                const isActiveStatus = user.status !== 'Inativo' && user.status !== 'Suspenso';

                return (
                  <tr key={user.id} className="hover:bg-slate-50/60 transition-all group">
                    <td className="px-6 md:px-10 py-6">
                      <div className="flex items-center gap-4">
                        <div className="relative shrink-0">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              className="w-14 h-14 rounded-2xl object-cover ring-4 ring-slate-100 shadow-sm"
                              alt={user.name}
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl bg-market-blue/10 text-market-blue flex items-center justify-center font-black text-lg ring-4 ring-slate-100">
                              {(user.name || 'U').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div
                            className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-[3px] border-white shadow-sm ${
                              isActiveStatus ? 'bg-market-accent' : 'bg-rose-500'
                            }`}
                          ></div>
                        </div>

                        <div className="min-w-0">
                          <p className="text-base font-bold text-market-navy leading-tight mb-1 group-hover:text-market-blue transition-colors truncate">
                            {user.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-bold text-market-blue bg-market-blue/5 px-2.5 py-0.5 rounded-lg uppercase tracking-wider">
                              {user.role}
                            </span>
                            {user.email && (
                              <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1 truncate">
                                <Mail size={11} /> {user.email}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 md:px-10 py-6">
                      <div className="flex flex-wrap gap-1.5 max-w-md">
                        {perms.length > 0 ? (
                          <>
                            {perms.slice(0, 4).map((p) => (
                              <span
                                key={p}
                                className="text-[10px] font-bold bg-market-blue/10 text-market-blue border border-market-blue/20 px-2.5 py-1 rounded-lg"
                              >
                                {getPermissionLabel(p)}
                              </span>
                            ))}
                            {perms.length > 4 && (
                              <span className="text-[10px] font-black bg-market-navy text-white px-2.5 py-1 rounded-lg">
                                +{perms.length - 4} mais
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[10px] font-bold bg-slate-100 text-market-slate px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
                            <ShieldCheck size={12} /> Padrão do Cargo ({user.role})
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-6 md:px-10 py-6 text-center">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${getStatusBadge(
                          user.status
                        )}`}
                      >
                        {user.status || 'Ativo'}
                      </span>
                    </td>

                    <td className="px-6 md:px-10 py-6 text-right">
                      <button
                        type="button"
                        onClick={() => onEditUser({ ...user })}
                        title="Editar Pontos de Acesso & Estado"
                        className="px-4 py-3 bg-market-navy text-white rounded-xl shadow-md transition-all hover:bg-market-blue active:scale-95 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-wider"
                      >
                        <UserCog size={16} /> Acessos
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={4} className="px-10 py-16 text-center text-slate-400 text-sm font-bold">
                  Nenhum utilizador encontrado para "{searchTerm}".
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
