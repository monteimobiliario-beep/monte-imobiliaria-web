
import React from 'react';
import { 
  LayoutDashboard, 
  Wallet, 
  Users, 
  Briefcase, 
  Target, 
  BarChart3, 
  ShieldCheck, 
  Paintbrush, 
  Droplets, 
  Wind, 
  FileText, 
  Building, 
  Key, 
  LayoutTemplate, 
  Truck, 
  BookOpen,
  Contact2 // Novo ícone para beneficiários
} from 'lucide-react';
import { UserRole, Transaction, Employee, Project, StrategicPlan, Property, RealEstateService, Contract, AttendanceRecord, MarketingPost, Partner, NavItem } from './types';

// Todos os papéis têm acesso a todas as rotas por padrão, mas filtrado por permissões granulares
const ALL_ROLES = Object.values(UserRole);

export const ERP_NAVIGATION: NavItem[] = [
  { name: 'Dashboard', icon: <LayoutDashboard size={20} />, path: 'dashboard', roles: ALL_ROLES, permission: 'dashboard.view' },
  { name: 'Gestão de Catálogo', icon: <LayoutTemplate size={20} />, path: 'catalog', roles: ALL_ROLES, permission: 'catalog.view' },
  { name: 'Financeiro', icon: <Wallet size={20} />, path: 'finance', roles: ALL_ROLES, permission: 'finance.view' },
  { name: 'Entidades & Contactos', icon: <Contact2 size={20} />, path: 'beneficiaries', roles: ALL_ROLES, permission: 'finance.view' },
  { name: 'Recursos Humanos', icon: <Users size={20} />, path: 'hr', roles: ALL_ROLES, permission: 'hr.view' },
  { name: 'Carreiras', icon: <Briefcase size={20} />, path: 'carreira', roles: ALL_ROLES }, // Acesso público permitido
  { name: 'Gestão de Frota', icon: <Truck size={20} />, path: 'fleet', roles: ALL_ROLES, permission: 'fleet.view' },
  { name: 'Projetos & Obras', icon: <Briefcase size={20} />, path: 'projects', roles: ALL_ROLES, permission: 'projects.view' },
  { name: 'Estratégia Monte Imobiliária', icon: <Target size={20} />, path: 'plans', roles: ALL_ROLES, permission: 'plans.view' },
  { name: 'Guia do Sistema', icon: <BookOpen size={20} />, path: 'overview', roles: ALL_ROLES, permission: 'dashboard.view' },
  { name: 'Administração TI', icon: <ShieldCheck size={20} />, path: 'admin', roles: ALL_ROLES, permission: 'admin.access' },
];

export const MOCK_PARTNERS: Partner[] = [];

export const MOCK_POSTS: MarketingPost[] = [];

export const MOCK_EMPLOYEES: Employee[] = [];

export const MOCK_ATTENDANCE: AttendanceRecord[] = [];

export const MOCK_CONTRACTS: Contract[] = [];

export const DEFAULT_PROPERTIES: Property[] = [
  {
    id: '1',
    title: 'Vivenda de Luxo T4 Sommerschield',
    description: 'Exclusiva vivenda com acabamentos de luxo, piscina privativa, jardim paisagístico e vista privilegiada em Sommerschield, Maputo.',
    price: 25000000,
    old_price: 28000000,
    location: 'Sommerschield, Maputo',
    bathrooms: 4,
    bedrooms: 4,
    area: 450,
    image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&q=80&w=1200',
    gallery: [
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&q=80&w=1200',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&q=80&w=1200',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&q=80&w=1200'
    ],
    type: 'Casa',
    deal_type: 'Venda',
    featured: true,
    is_promo: true,
    is_active: true,
    amenities: ['Piscina', 'Garagem Privativa', 'Segurança 24h', 'Ar Condicionado', 'Gerador', 'Jardim'],
    nearby: [
      { label: 'Praia de Maputo', distance: '1.2 km' },
      { label: 'Hospital Central', distance: '2.5 km' },
      { label: 'Escola Francesa', distance: '800 m' }
    ],
    status: 'Disponível'
  },
  {
    id: '2',
    title: 'Apartamento T3 Premium Polana',
    description: 'Apartamento moderno com suíte master, varanda panorâmica e localização nobre no coração da Polana, Maputo.',
    price: 150000,
    location: 'Polana Cimento, Maputo',
    bathrooms: 3,
    bedrooms: 3,
    area: 180,
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=1200',
    gallery: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=1200',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&q=80&w=1200'
    ],
    type: 'Apartamento',
    deal_type: 'Aluguel',
    featured: true,
    is_active: true,
    amenities: ['Elevador', 'Estacionamento Subterrâneo', 'Ginásio', 'Vista Mar', 'Segurança 24h'],
    nearby: [
      { label: 'Polana Shopping', distance: '400 m' },
      { label: 'Restaurantes', distance: '200 m' }
    ],
    status: 'Disponível'
  },
  {
    id: '3',
    title: 'Moradia T3 Contemporânea Costa do Sol',
    description: 'Arquitetura moderna com pé direito duplo, cozinha equipada em open space e área de lazer a minutos da praia da Costa do Sol.',
    price: 18500000,
    old_price: 21000000,
    location: 'Costa do Sol, Maputo',
    bathrooms: 3,
    bedrooms: 3,
    area: 320,
    image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&q=80&w=1200',
    gallery: [
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&q=80&w=1200',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&q=80&w=1200'
    ],
    type: 'Casa',
    deal_type: 'Venda',
    featured: true,
    is_promo: true,
    is_active: true,
    amenities: ['Piscina', 'Churrasqueira', 'Portão Automático', 'Cozinha Equipada'],
    nearby: [
      { label: 'Marginal da Costa do Sol', distance: '600 m' }
    ],
    status: 'Disponível'
  },
  {
    id: '4',
    title: 'Escritório Corporativo Sky Tower',
    description: 'Espaço corporativo de alto padrão no centro financeiro de Maputo, pronto a ocupar com infraestrutura completa de rede e climatização.',
    price: 95000,
    location: 'Av. 24 de Julho, Maputo',
    bathrooms: 2,
    bedrooms: 1,
    area: 120,
    image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200',
    gallery: [
      'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200'
    ],
    type: 'Escritório',
    deal_type: 'Aluguel',
    featured: true,
    is_active: true,
    amenities: ['Fibra Óptica', 'Controlo de Acesso', 'Recepção Central', 'Estacionamento'],
    nearby: [
      { label: 'Bancos e Serviços', distance: '100 m' }
    ],
    status: 'Disponível'
  }
];

export const DEFAULT_FEATURED_PROPERTIES: Property[] = DEFAULT_PROPERTIES.filter(p => p.featured);

export const MOCK_PROPERTIES: Property[] = DEFAULT_PROPERTIES;

export const MOCK_SERVICES: RealEstateService[] = [];

export const MOCK_TRANSACTIONS: Transaction[] = [];

export const MOCK_PROJECTS: Project[] = [];

export const MOCK_PLANS: StrategicPlan[] = [];

