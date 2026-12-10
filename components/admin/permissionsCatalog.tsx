import React from 'react';
import {
  Shield,
  Edit,
  Wallet,
  LayoutDashboard,
  LayoutTemplate,
  Users as UsersIcon,
  UserCog,
  Briefcase,
  Hammer,
  Truck,
  Wrench,
  Target,
  TrendingUp,
} from 'lucide-react';

export interface PermissionDefinition {
  id: string;
  label: string;
  category: string;
  description: string;
  icon: React.ReactNode;
}

export const GRANULAR_PERMISSIONS: PermissionDefinition[] = [
  {
    id: 'dashboard.view',
    label: 'Ver Dashboard Geral',
    category: 'Geral & Estratégia',
    description: 'Visualizar painel executivo, resumo geral e tarefas.',
    icon: <LayoutDashboard size={15} />,
  },
  {
    id: 'plans.view',
    label: 'Ver Planos Estratégicos',
    category: 'Geral & Estratégia',
    description: 'Consultar metas, prazos e KPIs estratégicos.',
    icon: <Target size={15} />,
  },
  {
    id: 'plans.manage',
    label: 'Gerir Planos Estratégicos',
    category: 'Geral & Estratégia',
    description: 'Criar, editar e atualizar metas e progresso.',
    icon: <TrendingUp size={15} />,
  },
  {
    id: 'catalog.view',
    label: 'Ver Imóveis & Leads',
    category: 'Imóveis & Catálogo',
    description: 'Consultar imóveis, clientes interessados e pedidos.',
    icon: <LayoutTemplate size={15} />,
  },
  {
    id: 'catalog.manage',
    label: 'Gerir Imóveis',
    category: 'Imóveis & Catálogo',
    description: 'Publicar, editar, destacar e remover imóveis.',
    icon: <Edit size={15} />,
  },
  {
    id: 'finance.view',
    label: 'Ver Financeiro',
    category: 'Financeiro & Tesouraria',
    description: 'Consultar balanços, receitas, despesas e beneficiários.',
    icon: <Wallet size={15} />,
  },
  {
    id: 'finance.manage',
    label: 'Gerir Financeiro',
    category: 'Financeiro & Tesouraria',
    description: 'Lançar receitas/despesas e gerir beneficiários.',
    icon: <Wallet size={15} />,
  },
  {
    id: 'projects.view',
    label: 'Ver Projetos & Obras',
    category: 'Projetos & Obras',
    description: 'Acompanhar estado, orçamentos e álbuns de obras.',
    icon: <Briefcase size={15} />,
  },
  {
    id: 'projects.manage',
    label: 'Gerir Projetos & Obras',
    category: 'Projetos & Obras',
    description: 'Criar projetos, atualizar obras e carregar fotos.',
    icon: <Hammer size={15} />,
  },
  {
    id: 'hr.view',
    label: 'Ver RH & Candidaturas',
    category: 'Recursos Humanos',
    description: 'Consultar equipa, vagas e candidaturas recebidas.',
    icon: <UsersIcon size={15} />,
  },
  {
    id: 'hr.manage',
    label: 'Gerir RH & Entrevistas',
    category: 'Recursos Humanos',
    description: 'Registar staff, publicar vagas e gerir entrevistas.',
    icon: <UserCog size={15} />,
  },
  {
    id: 'fleet.view',
    label: 'Ver Frota',
    category: 'Frota & Logística',
    description: 'Consultar viaturas, quilometragem e manutenções.',
    icon: <Truck size={15} />,
  },
  {
    id: 'fleet.manage',
    label: 'Gerir Frota',
    category: 'Frota & Logística',
    description: 'Adicionar viaturas, atribuir motoristas e manutenções.',
    icon: <Wrench size={15} />,
  },
  {
    id: 'admin.access',
    label: 'Administração Total',
    category: 'Sistema & Segurança',
    description: 'Gerir utilizadores, acessos, marca e auditoria.',
    icon: <Shield size={15} />,
  },
];

export interface AccessPointPreset {
  id: string;
  label: string;
  description: string;
  permissions: string[];
}

export const ACCESS_POINT_PRESETS: AccessPointPreset[] = [
  {
    id: 'only_catalog',
    label: 'Ponto: Imóveis',
    description: 'Acesso apenas a Imóveis (ver e gerir imóveis)',
    permissions: ['catalog.view', 'catalog.manage'],
  },
  {
    id: 'only_catalog_view',
    label: 'Ponto: Consulta Imóveis',
    description: 'Apenas visualizar imóveis e leads',
    permissions: ['catalog.view'],
  },
  {
    id: 'only_hr',
    label: 'Ponto: Recursos Humanos',
    description: 'Acesso apenas a RH, vagas e candidaturas',
    permissions: ['hr.view', 'hr.manage'],
  },
  {
    id: 'only_finance',
    label: 'Ponto: Financeiro',
    description: 'Acesso apenas à tesouraria e lançamentos',
    permissions: ['finance.view', 'finance.manage'],
  },
  {
    id: 'only_projects',
    label: 'Ponto: Projetos & Obras',
    description: 'Acesso apenas a obras, projetos e fotos',
    permissions: ['projects.view', 'projects.manage'],
  },
  {
    id: 'only_fleet',
    label: 'Ponto: Frota',
    description: 'Acesso apenas a viaturas e logística',
    permissions: ['fleet.view', 'fleet.manage'],
  },
];

export const PERMISSION_LABEL_MAP: Record<string, string> = GRANULAR_PERMISSIONS.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<string, string>
);

export function getPermissionLabel(permId: string): string {
  return PERMISSION_LABEL_MAP[permId] || permId;
}

export function groupPermissionsByCategory(): Record<string, PermissionDefinition[]> {
  return GRANULAR_PERMISSIONS.reduce((acc, curr) => {
    if (!acc[curr.category]) acc[curr.category] = [];
    acc[curr.category].push(curr);
    return acc;
  }, {} as Record<string, PermissionDefinition[]>);
}
