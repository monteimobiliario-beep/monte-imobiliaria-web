-- ==============================================================================
-- MONTE IMOBILIÁRIA ERP & PORTAL - SCRIPT SQL COMPLETO E FUNCIONAL (SUPABASE)
-- ==============================================================================
-- INSTRUÇÕES DE EXECUÇÃO:
-- 1. Acesse o painel do seu projeto Supabase:
--    https://supabase.com/dashboard/project/juqmiupwjdlkgysjhqhh/sql/new
-- 2. Cole TODO este script no SQL Editor e clique em "Run" (Ctrl+Enter).
-- 3. (Recomendado) Vá em "Project Settings" -> "Data API" -> "Exposed schemas"
--    e adicione: catalog, hr, finance, fleet, core, marketing
--    (Mesmo que não adicione manualmente, este script já cria Views espelhadas
--    auto-atualizáveis no schema 'public' para funcionamento imediato!)
-- ==============================================================================

-- 0. EXTENSÕES NECESSÁRIAS
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. CRIAÇÃO DOS ESQUEMAS CORPORATIVOS
CREATE SCHEMA IF NOT EXISTS hr;
CREATE SCHEMA IF NOT EXISTS fleet;
CREATE SCHEMA IF NOT EXISTS finance;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS marketing;

-- Tentativa automática de expor os schemas na API do PostgREST
DO $$
BEGIN
  EXECUTE 'ALTER ROLE authenticator SET pgrst.db_schemas = ''public, storage, graphql_public, catalog, hr, finance, fleet, core, marketing''';
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Aviso: Exposição automática via ALTER ROLE ignorada. As views no schema public garantirão funcionamento imediato.';
END $$;

-- 2. CONCESSÃO DE PERMISSÕES GLOBAIS (anon, authenticated, service_role)
DO $$
DECLARE
    schema_name TEXT;
BEGIN
    FOR schema_name IN SELECT unnest(ARRAY['public', 'hr', 'fleet', 'finance', 'catalog', 'core', 'marketing'])
    LOOP
        EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated, service_role', schema_name);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT ALL ON TABLES TO anon, authenticated, service_role', schema_name);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT ALL ON SEQUENCES TO anon, authenticated, service_role', schema_name);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role', schema_name);
    END LOOP;
END $$;

-- ==============================================================================
-- 3. ESQUEMA: CORE (Cargos, Auditoria, Tarefas e Plano Estratégico)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS core.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  permissions JSONB DEFAULT '[]'::jsonb,
  is_deleted BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS core.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id TEXT,
  admin_name TEXT,
  target_user_name TEXT,
  action_type TEXT NOT NULL,
  change_details TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS core.strategic_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal TEXT NOT NULL,
  kpi TEXT NOT NULL,
  progress NUMERIC DEFAULT 0,
  responsible TEXT NOT NULL,
  deadline DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- 4. ESQUEMA: HR (Colaboradores, Assiduidade, Contratos, Vagas e Candidaturas)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS hr.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'Colaborador Geral',
  department TEXT DEFAULT 'Operações',
  salary NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Férias', 'Inativo', 'Suspenso')),
  avatar TEXT,
  phone TEXT,
  join_date DATE DEFAULT CURRENT_DATE,
  nuit TEXT,
  address TEXT,
  permissions JSONB DEFAULT '[]'::jsonb,
  document_type TEXT,
  document_number TEXT,
  document_expiry DATE,
  payment_method TEXT,
  contract_start DATE,
  niss TEXT,
  emergency_contact TEXT,
  gender TEXT CHECK (gender IN ('M', 'F', 'O')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hr.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES hr.employees(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in TIME,
  check_out TIME,
  status TEXT DEFAULT 'Presente',
  location TEXT DEFAULT 'Sede Maputo',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hr.contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES hr.employees(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'Tempo Indeterminado',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  salary_base NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Ativo',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hr.job_vacancies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  area TEXT,
  type TEXT DEFAULT 'Full-Time',
  location TEXT DEFAULT 'Maputo',
  salary TEXT DEFAULT 'Compatível com a função',
  description TEXT,
  image TEXT,
  status TEXT DEFAULT 'Open' CHECK (status IN ('Open', 'Closed')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hr.job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES hr.job_vacancies(id) ON DELETE SET NULL,
  vacancy_id UUID REFERENCES hr.job_vacancies(id) ON DELETE SET NULL,
  job_title TEXT DEFAULT 'Candidatura Geral',
  applicant_name TEXT,
  name TEXT,
  applicant_email TEXT,
  email TEXT,
  applicant_phone TEXT,
  phone TEXT,
  applicant_linkedin TEXT,
  cv_url TEXT,
  resume_url TEXT,
  cover_letter_url TEXT,
  message TEXT,
  status TEXT DEFAULT 'Pendente' CHECK (status IN ('Pendente', 'Aprovado', 'Rejeitado')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- 5. ESQUEMA: FINANCE (Beneficiários, Projetos, Transações e Tarefas)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS finance.beneficiaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Fornecedor',
  phone TEXT,
  email TEXT,
  nuit TEXT,
  bank_account TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS finance.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  title TEXT,
  description TEXT,
  status TEXT DEFAULT 'Planejado' CHECK (status IN ('Planejado', 'Em Andamento', 'Concluído')),
  budget NUMERIC DEFAULT 0,
  spent NUMERIC DEFAULT 0,
  deadline DATE,
  team TEXT[] DEFAULT '{}',
  image TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS finance.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  type TEXT CHECK (type IN ('RECEITA', 'DESPESA')),
  category TEXT DEFAULT 'Geral',
  date DATE DEFAULT CURRENT_DATE,
  due_date DATE,
  payment_date DATE,
  status TEXT DEFAULT 'Pendente' CHECK (status IN ('Pago', 'Pendente', 'Vencido', 'Cancelado')),
  payment_method TEXT CHECK (payment_method IN ('Banco', 'M-Pesa', 'e-Mola', 'Dinheiro', 'Cartão', 'Cheque')),
  beneficiary_id UUID REFERENCES finance.beneficiaries(id) ON DELETE SET NULL,
  project_id UUID REFERENCES finance.projects(id) ON DELETE SET NULL,
  client_supplier_name TEXT,
  is_recurring BOOLEAN DEFAULT false,
  recurrence_period TEXT CHECK (recurrence_period IN ('Mensal', 'Anual', 'Semanal')),
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS core.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  completed BOOLEAN DEFAULT false,
  priority TEXT DEFAULT 'Média' CHECK (priority IN ('Baixa', 'Média', 'Alta')),
  due_date DATE,
  beneficiary_id UUID REFERENCES finance.beneficiaries(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- 6. ESQUEMA: FLEET (Gestão de Frota e Viaturas)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS fleet.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  make TEXT DEFAULT 'Geral',
  model TEXT NOT NULL,
  plate TEXT UNIQUE NOT NULL,
  year INTEGER DEFAULT 2024,
  type TEXT DEFAULT 'SUV',
  status TEXT DEFAULT 'Disponível' CHECK (status IN ('Disponível', 'Em Serviço', 'Manutenção', 'Lavagem')),
  current_driver TEXT,
  current_driver_id UUID REFERENCES hr.employees(id) ON DELETE SET NULL,
  last_maintenance DATE DEFAULT CURRENT_DATE,
  fuel_level INTEGER DEFAULT 100,
  odometer NUMERIC DEFAULT 0,
  image TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- 7. ESQUEMA: CATALOG (Imóveis, Contactos/Leads, Parceiros e Serviços)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS catalog.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL DEFAULT 0 CHECK (price >= 0),
  old_price NUMERIC DEFAULT NULL,
  is_promo BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  location TEXT NOT NULL,
  bathrooms INTEGER DEFAULT 1,
  bedrooms INTEGER DEFAULT 1,
  area NUMERIC DEFAULT 0,
  image TEXT,
  type TEXT DEFAULT 'Casa' CHECK (type IN ('Casa', 'Apartamento', 'Guest House', 'Hotel', 'Condomínio', 'Terreno', 'Escritório', 'Comercial')),
  deal_type TEXT DEFAULT 'Venda' CHECK (deal_type IN ('Venda', 'Aluguel')),
  status TEXT DEFAULT 'Disponível' CHECK (status IN ('Disponível', 'Reservado', 'Vendido', 'Arrendado')),
  featured BOOLEAN DEFAULT false,
  gallery JSONB DEFAULT '[]'::jsonb,
  amenities JSONB DEFAULT '[]'::jsonb,
  nearby JSONB DEFAULT '[]'::jsonb,
  video_url TEXT,
  map_coords JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS catalog.contact_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT DEFAULT 'Interesse em Imóvel',
  destination_email TEXT DEFAULT 'info@monteimobiliaria.com',
  message TEXT,
  property_id UUID REFERENCES catalog.properties(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'Novo' CHECK (status IN ('Novo', 'Pendente', 'Em Contacto', 'Fechado', 'Perdido')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS catalog.partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  logo TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS catalog.real_estate_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT DEFAULT 'Building',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- 8. ESQUEMA: MARKETING
-- ==============================================================================
CREATE TABLE IF NOT EXISTS marketing.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  platform TEXT NOT NULL,
  status TEXT DEFAULT 'Published' CHECK (status IN ('Published', 'Scheduled', 'Draft')),
  scheduled_date TIMESTAMPTZ DEFAULT now(),
  image TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- 9. ATUALIZAÇÃO DE COLUNAS (CASO AS TABELAS JÁ EXISTAM PARCIALMENTE)
-- ==============================================================================
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS document_type TEXT;
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS document_number TEXT;
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS document_expiry DATE;
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS contract_start DATE;
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS niss TEXT;
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS emergency_contact TEXT;
ALTER TABLE hr.employees ADD COLUMN IF NOT EXISTS gender TEXT;

ALTER TABLE hr.job_vacancies ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE hr.job_vacancies ADD COLUMN IF NOT EXISTS description TEXT;

ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS job_id UUID;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS vacancy_id UUID;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS job_title TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS applicant_name TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS applicant_email TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS applicant_phone TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS applicant_linkedin TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS cv_url TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS resume_url TEXT;
ALTER TABLE hr.job_applications ADD COLUMN IF NOT EXISTS cover_letter_url TEXT;

ALTER TABLE finance.projects ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE finance.projects ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE finance.projects ADD COLUMN IF NOT EXISTS image TEXT;

ALTER TABLE finance.transactions ADD COLUMN IF NOT EXISTS client_supplier_name TEXT;
ALTER TABLE finance.transactions ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT false;
ALTER TABLE finance.transactions ADD COLUMN IF NOT EXISTS recurrence_period TEXT;
ALTER TABLE finance.transactions ADD COLUMN IF NOT EXISTS receipt_url TEXT;

ALTER TABLE fleet.vehicles ADD COLUMN IF NOT EXISTS make TEXT DEFAULT 'Geral';
ALTER TABLE fleet.vehicles ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'SUV';
ALTER TABLE fleet.vehicles ADD COLUMN IF NOT EXISTS current_driver TEXT;
ALTER TABLE fleet.vehicles ADD COLUMN IF NOT EXISTS image TEXT;

ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS old_price NUMERIC DEFAULT NULL;
ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS is_promo BOOLEAN DEFAULT false;
ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS gallery JSONB DEFAULT '[]'::jsonb;
ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS amenities JSONB DEFAULT '[]'::jsonb;
ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS nearby JSONB DEFAULT '[]'::jsonb;
ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS video_url TEXT;
ALTER TABLE catalog.properties ADD COLUMN IF NOT EXISTS map_coords JSONB;

ALTER TABLE catalog.contact_requests ADD COLUMN IF NOT EXISTS subject TEXT DEFAULT 'Interesse em Imóvel';
ALTER TABLE catalog.contact_requests ADD COLUMN IF NOT EXISTS destination_email TEXT DEFAULT 'info@monteimobiliaria.com';
ALTER TABLE catalog.contact_requests ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE catalog.contact_requests ADD COLUMN IF NOT EXISTS property_id UUID;

-- ==============================================================================
-- 10. VIEWS ESPELHADAS E AUTO-ATUALIZÁVEIS NO SCHEMA PUBLIC (FALLBACK AUTOMÁTICO)
-- ==============================================================================
CREATE OR REPLACE VIEW public.properties AS SELECT * FROM catalog.properties;
ALTER VIEW public.properties ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.properties ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.properties ALTER COLUMN status SET DEFAULT 'Disponível';
ALTER VIEW public.properties ALTER COLUMN is_active SET DEFAULT true;

CREATE OR REPLACE VIEW public.services AS SELECT * FROM catalog.real_estate_services;
ALTER VIEW public.services ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.services ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.real_estate_services AS SELECT * FROM catalog.real_estate_services;
ALTER VIEW public.real_estate_services ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.real_estate_services ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.contact_requests AS SELECT * FROM catalog.contact_requests;
ALTER VIEW public.contact_requests ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.contact_requests ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.contact_requests ALTER COLUMN status SET DEFAULT 'Novo';

CREATE OR REPLACE VIEW public.partners AS SELECT * FROM catalog.partners;
ALTER VIEW public.partners ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.partners ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.tasks AS SELECT * FROM core.tasks;
ALTER VIEW public.tasks ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.tasks ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.tasks ALTER COLUMN completed SET DEFAULT false;

CREATE OR REPLACE VIEW public.roles AS SELECT * FROM core.roles;
ALTER VIEW public.roles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.roles ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.roles ALTER COLUMN is_deleted SET DEFAULT false;

CREATE OR REPLACE VIEW public.audit_logs AS SELECT * FROM core.audit_logs;
ALTER VIEW public.audit_logs ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.audit_logs ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.strategic_plans AS SELECT * FROM core.strategic_plans;
ALTER VIEW public.strategic_plans ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.strategic_plans ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.strategic_plans ALTER COLUMN progress SET DEFAULT 0;

CREATE OR REPLACE VIEW public.beneficiaries AS SELECT * FROM finance.beneficiaries;
ALTER VIEW public.beneficiaries ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.beneficiaries ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.transactions AS SELECT * FROM finance.transactions;
ALTER VIEW public.transactions ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.transactions ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.transactions ALTER COLUMN date SET DEFAULT CURRENT_DATE;
ALTER VIEW public.transactions ALTER COLUMN status SET DEFAULT 'Pendente';

CREATE OR REPLACE VIEW public.projects AS SELECT * FROM finance.projects;
ALTER VIEW public.projects ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.projects ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.projects ALTER COLUMN status SET DEFAULT 'Planejado';
ALTER VIEW public.projects ALTER COLUMN budget SET DEFAULT 0;
ALTER VIEW public.projects ALTER COLUMN spent SET DEFAULT 0;

CREATE OR REPLACE VIEW public.vehicles AS SELECT * FROM fleet.vehicles;
ALTER VIEW public.vehicles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.vehicles ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.vehicles ALTER COLUMN make SET DEFAULT 'Geral';
ALTER VIEW public.vehicles ALTER COLUMN status SET DEFAULT 'Disponível';
ALTER VIEW public.vehicles ALTER COLUMN fuel_level SET DEFAULT 100;
ALTER VIEW public.vehicles ALTER COLUMN odometer SET DEFAULT 0;

CREATE OR REPLACE VIEW public.employees AS SELECT * FROM hr.employees;
ALTER VIEW public.employees ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.employees ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.employees ALTER COLUMN status SET DEFAULT 'Ativo';
ALTER VIEW public.employees ALTER COLUMN join_date SET DEFAULT CURRENT_DATE;

CREATE OR REPLACE VIEW public.attendance_records AS SELECT * FROM hr.attendance_records;
ALTER VIEW public.attendance_records ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.attendance_records ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.contracts AS SELECT * FROM hr.contracts;
ALTER VIEW public.contracts ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.contracts ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.job_applications AS SELECT * FROM hr.job_applications;
ALTER VIEW public.job_applications ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.job_applications ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.job_applications ALTER COLUMN status SET DEFAULT 'Pendente';

CREATE OR REPLACE VIEW public.job_vacancies AS SELECT * FROM hr.job_vacancies;
ALTER VIEW public.job_vacancies ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.job_vacancies ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.job_vacancies ALTER COLUMN status SET DEFAULT 'Open';

CREATE OR REPLACE VIEW public.posts AS SELECT * FROM marketing.posts;
ALTER VIEW public.posts ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.posts ALTER COLUMN created_at SET DEFAULT now();

-- Re-aplicar permissões em todas as tabelas e views criadas
DO $$
DECLARE
    schema_name TEXT;
BEGIN
    FOR schema_name IN SELECT unnest(ARRAY['public', 'hr', 'fleet', 'finance', 'catalog', 'core', 'marketing'])
    LOOP
        EXECUTE format('GRANT ALL ON ALL TABLES IN SCHEMA %I TO anon, authenticated, service_role', schema_name);
        EXECUTE format('GRANT ALL ON ALL SEQUENCES IN SCHEMA %I TO anon, authenticated, service_role', schema_name);
    END LOOP;
END $$;

-- ==============================================================================
-- 11. POLÍTICAS RLS (Row Level Security)
-- ==============================================================================
ALTER TABLE hr.job_vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.contact_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog.real_estate_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance.beneficiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE fleet.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.strategic_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing.posts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- Catálogo de Imóveis
  DROP POLICY IF EXISTS "Public read properties" ON catalog.properties;
  DROP POLICY IF EXISTS "All access properties" ON catalog.properties;
  CREATE POLICY "Public read properties" ON catalog.properties FOR SELECT USING (true);
  CREATE POLICY "All access properties" ON catalog.properties FOR ALL USING (true) WITH CHECK (true);

  -- Contact Requests
  DROP POLICY IF EXISTS "Public insert contacts" ON catalog.contact_requests;
  DROP POLICY IF EXISTS "All access contacts" ON catalog.contact_requests;
  CREATE POLICY "Public insert contacts" ON catalog.contact_requests FOR INSERT WITH CHECK (true);
  CREATE POLICY "All access contacts" ON catalog.contact_requests FOR ALL USING (true) WITH CHECK (true);

  -- Vagas e Candidaturas
  DROP POLICY IF EXISTS "Public read vacancies" ON hr.job_vacancies;
  DROP POLICY IF EXISTS "All access vacancies" ON hr.job_vacancies;
  CREATE POLICY "Public read vacancies" ON hr.job_vacancies FOR SELECT USING (true);
  CREATE POLICY "All access vacancies" ON hr.job_vacancies FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Public insert applications" ON hr.job_applications;
  DROP POLICY IF EXISTS "All access applications" ON hr.job_applications;
  CREATE POLICY "Public insert applications" ON hr.job_applications FOR INSERT WITH CHECK (true);
  CREATE POLICY "All access applications" ON hr.job_applications FOR ALL USING (true) WITH CHECK (true);

  -- Parceiros e Serviços
  DROP POLICY IF EXISTS "Public read partners" ON catalog.partners;
  DROP POLICY IF EXISTS "All access partners" ON catalog.partners;
  CREATE POLICY "Public read partners" ON catalog.partners FOR SELECT USING (true);
  CREATE POLICY "All access partners" ON catalog.partners FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Public read services" ON catalog.real_estate_services;
  DROP POLICY IF EXISTS "All access services" ON catalog.real_estate_services;
  CREATE POLICY "Public read services" ON catalog.real_estate_services FOR SELECT USING (true);
  CREATE POLICY "All access services" ON catalog.real_estate_services FOR ALL USING (true) WITH CHECK (true);

  -- Módulos Internos ERP
  DROP POLICY IF EXISTS "All access employees" ON hr.employees;
  CREATE POLICY "All access employees" ON hr.employees FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access attendance" ON hr.attendance_records;
  CREATE POLICY "All access attendance" ON hr.attendance_records FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access contracts" ON hr.contracts;
  CREATE POLICY "All access contracts" ON hr.contracts FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access transactions" ON finance.transactions;
  CREATE POLICY "All access transactions" ON finance.transactions FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access beneficiaries" ON finance.beneficiaries;
  CREATE POLICY "All access beneficiaries" ON finance.beneficiaries FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access projects" ON finance.projects;
  CREATE POLICY "All access projects" ON finance.projects FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access vehicles" ON fleet.vehicles;
  CREATE POLICY "All access vehicles" ON fleet.vehicles FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access roles" ON core.roles;
  CREATE POLICY "All access roles" ON core.roles FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access tasks" ON core.tasks;
  CREATE POLICY "All access tasks" ON core.tasks FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access strategic_plans" ON core.strategic_plans;
  CREATE POLICY "All access strategic_plans" ON core.strategic_plans FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access audit_logs" ON core.audit_logs;
  CREATE POLICY "All access audit_logs" ON core.audit_logs FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "All access posts" ON marketing.posts;
  CREATE POLICY "All access posts" ON marketing.posts FOR ALL USING (true) WITH CHECK (true);
END $$;

-- ==============================================================================
-- 12. DADOS INICIAIS (SEED DATA COMPLETO PARA TODOS OS MÓDULOS)
-- ==============================================================================

-- 12.1. Cargos e Permissões (core.roles)
INSERT INTO core.roles (name, permissions) VALUES 
  ('Administrador de Sistema', '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access", "system.repair"]'::jsonb),
  ('Director Executivo (CEO)', '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access"]'::jsonb),
  ('Director Financeiro', '["dashboard.view", "finance.view", "finance.manage", "projects.view", "plans.view"]'::jsonb),
  ('Gestor de Recursos Humanos', '["dashboard.view", "hr.view", "hr.manage", "plans.view"]'::jsonb),
  ('Chefe de Vendas', '["dashboard.view", "catalog.view", "catalog.manage", "plans.view"]'::jsonb),
  ('Consultor Imobiliário', '["dashboard.view", "catalog.view"]'::jsonb),
  ('Gestor Geral Operacional', '["dashboard.view", "catalog.view", "fleet.view", "fleet.manage", "projects.view", "projects.manage"]'::jsonb)
ON CONFLICT (name) DO UPDATE SET permissions = EXCLUDED.permissions;

-- 12.2. Colaboradores e Administradores (hr.employees)
INSERT INTO hr.employees (name, email, role, department, salary, status, phone, avatar, permissions)
VALUES
  (
    'Administrador Geral',
    'info@monteimobiliaria.com',
    'Administrador de Sistema',
    'Direcção Executiva & TI',
    185000,
    'Ativo',
    '+258 84 000 0001',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
    '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access", "system.repair"]'::jsonb
  ),
  (
    'Direcção Monte Imobiliária',
    'monteimobiliario@gmail.com',
    'Director Executivo (CEO)',
    'Direcção Geral',
    220000,
    'Ativo',
    '+258 84 000 0002',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access", "system.repair"]'::jsonb
  ),
  (
    'Carlos Mondlane',
    'carlos.mondlane@monteimobiliaria.com',
    'Chefe de Vendas',
    'Comercial & Vendas',
    95000,
    'Ativo',
    '+258 84 321 4455',
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200',
    '["dashboard.view", "catalog.view", "catalog.manage"]'::jsonb
  ),
  (
    'Helena Matsinhe',
    'helena.matsinhe@monteimobiliaria.com',
    'Director Financeiro',
    'Finanças & Contabilidade',
    135000,
    'Ativo',
    '+258 82 456 7890',
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200',
    '["dashboard.view", "finance.view", "finance.manage", "projects.view"]'::jsonb
  )
ON CONFLICT (email) DO NOTHING;

-- 12.3. Imóveis do Catálogo (catalog.properties)
INSERT INTO catalog.properties (title, description, price, old_price, location, bathrooms, bedrooms, area, image, gallery, type, deal_type, featured, is_promo, is_active, amenities, nearby, status)
SELECT * FROM (VALUES
  (
    'Vivenda de Luxo T4 Sommerschield',
    'Exclusiva vivenda com acabamentos de luxo, piscina privativa, jardim paisagístico e vista privilegiada em Sommerschield, Maputo.',
    25000000::numeric,
    28000000::numeric,
    'Sommerschield, Maputo',
    4,
    4,
    450::numeric,
    'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&q=80&w=1200',
    '["https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&q=80&w=1200", "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&q=80&w=1200", "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&q=80&w=1200"]'::jsonb,
    'Casa',
    'Venda',
    true,
    true,
    true,
    '["Piscina", "Garagem Privativa", "Segurança 24h", "Ar Condicionado", "Gerador", "Jardim"]'::jsonb,
    '[{"label": "Praia de Maputo", "distance": "1.2 km"}, {"label": "Hospital Central", "distance": "2.5 km"}, {"label": "Escola Francesa", "distance": "800 m"}]'::jsonb,
    'Disponível'
  ),
  (
    'Apartamento T3 Premium Polana',
    'Apartamento moderno com suíte master, varanda panorâmica e localização nobre no coração da Polana, Maputo.',
    150000::numeric,
    NULL::numeric,
    'Polana Cimento, Maputo',
    3,
    3,
    180::numeric,
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=1200',
    '["https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=1200", "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&q=80&w=1200"]'::jsonb,
    'Apartamento',
    'Aluguel',
    true,
    false,
    true,
    '["Elevador", "Estacionamento Subterrâneo", "Ginásio", "Vista Mar", "Segurança 24h"]'::jsonb,
    '[{"label": "Polana Shopping", "distance": "400 m"}, {"label": "Restaurantes", "distance": "200 m"}]'::jsonb,
    'Disponível'
  ),
  (
    'Moradia T3 Contemporânea Costa do Sol',
    'Arquitetura moderna com pé direito duplo, cozinha equipada em open space e área de lazer a minutos da praia da Costa do Sol.',
    18500000::numeric,
    21000000::numeric,
    'Costa do Sol, Maputo',
    3,
    3,
    320::numeric,
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&q=80&w=1200',
    '["https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&q=80&w=1200", "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&q=80&w=1200"]'::jsonb,
    'Casa',
    'Venda',
    true,
    true,
    true,
    '["Piscina", "Churrasqueira", "Portão Automático", "Cozinha Equipada"]'::jsonb,
    '[{"label": "Marginal da Costa do Sol", "distance": "600 m"}]'::jsonb,
    'Disponível'
  ),
  (
    'Escritório Corporativo Sky Tower',
    'Espaço corporativo de alto padrão no centro financeiro de Maputo, pronto a ocupar com infraestrutura completa de rede e climatização.',
    95000::numeric,
    NULL::numeric,
    'Av. 24 de Julho, Maputo',
    2,
    1,
    120::numeric,
    'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200',
    '["https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200"]'::jsonb,
    'Escritório',
    'Aluguel',
    true,
    false,
    true,
    '["Fibra Óptica", "Controlo de Acesso", "Recepção Central", "Estacionamento"]'::jsonb,
    '[{"label": "Bancos e Serviços", "distance": "100 m"}]'::jsonb,
    'Disponível'
  )
) AS v(title, description, price, old_price, location, bathrooms, bedrooms, area, image, gallery, type, deal_type, featured, is_promo, is_active, amenities, nearby, status)
WHERE NOT EXISTS (SELECT 1 FROM catalog.properties LIMIT 1);

-- 12.4. Serviços Imobiliários (catalog.real_estate_services)
INSERT INTO catalog.real_estate_services (title, description, icon)
SELECT * FROM (VALUES
  ('Gestão de Patrimónios & Arrendamento', 'Administração integral de imóveis residenciais e corporativos com garantia de rentabilidade e manutenção preventiva.', 'Building'),
  ('Consultoria & Mediação de Luxo', 'Acompanhamento exclusivo na compra, venda e avaliação técnica de ativos imobiliários premium em Moçambique.', 'Key'),
  ('Engenharia, Reabilitação & Obras', 'Execução de projetos arquitetónicos, remodelação de interiores e manutenção técnica especializada.', 'Paintbrush')
) AS v(title, description, icon)
WHERE NOT EXISTS (SELECT 1 FROM catalog.real_estate_services LIMIT 1);

-- 12.5. Vagas de Carreira (hr.job_vacancies)
INSERT INTO hr.job_vacancies (title, area, type, location, salary, description, status)
SELECT * FROM (VALUES
  ('Consultor Imobiliário Sénior', 'Comercial & Vendas', 'Full-Time', 'Maputo - Sommerschield', 'Base + Comissões Atrativas', '<p>Procuramos um Consultor Imobiliário Sénior com forte capacidade de negociação e carteira de clientes no segmento premium em Maputo.</p>', 'Open'),
  ('Engenheiro Civil de Manutenção Predial', 'Engenharia & Obras', 'Full-Time', 'Maputo', '85.000 MZN - 110.000 MZN', '<p>Responsável pela supervisão técnica de obras, reabilitação de ativos imobiliários e gestão de equipas de manutenção.</p>', 'Open')
) AS v(title, area, type, location, salary, description, status)
WHERE NOT EXISTS (SELECT 1 FROM hr.job_vacancies LIMIT 1);

-- 12.6. Entidades e Beneficiários (finance.beneficiaries)
INSERT INTO finance.beneficiaries (name, category, phone, email, nuit)
SELECT * FROM (VALUES
  ('EDM - Electricidade de Moçambique', 'Utilidades Públicas', '+258 800 123 456', 'faturacao@edm.co.mz', '400112233'),
  ('Construtora Índico Lda', 'Empreiteiro / Obras', '+258 84 555 8899', 'contacto@construtoraindico.co.mz', '400998877'),
  ('Condomínio Sommerschield Prime', 'Cliente Corporativo', '+258 82 333 4411', 'admin@sommerschieldprime.co.mz', '400556677')
) AS v(name, category, phone, email, nuit)
WHERE NOT EXISTS (SELECT 1 FROM finance.beneficiaries LIMIT 1);

-- 12.7. Projetos & Obras (finance.projects)
INSERT INTO finance.projects (name, title, description, status, budget, spent, deadline, team, image)
SELECT * FROM (VALUES
  (
    'Reabilitação Vivenda Sommerschield II',
    'Reabilitação Vivenda Sommerschield II',
    'Modernização completa da fachada, climatização central e área de piscina.',
    'Em Andamento',
    4500000::numeric,
    2150000::numeric,
    (CURRENT_DATE + INTERVAL '60 days')::date,
    ARRAY['Carlos Mondlane', 'Equipa Técnica A'],
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&q=80&w=800'
  ),
  (
    'Edifício Corporativo Baía View',
    'Edifício Corporativo Baía View',
    'Adequação de escritórios inteligentes e infraestrutura de rede estruturada.',
    'Planejado',
    8200000::numeric,
    950000::numeric,
    (CURRENT_DATE + INTERVAL '150 days')::date,
    ARRAY['Helena Matsinhe', 'Engenharia Civil'],
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&q=80&w=800'
  )
) AS v(name, title, description, status, budget, spent, deadline, team, image)
WHERE NOT EXISTS (SELECT 1 FROM finance.projects LIMIT 1);

-- 12.8. Transações Financeiras (finance.transactions)
INSERT INTO finance.transactions (description, amount, type, category, date, status, payment_method, client_supplier_name)
SELECT * FROM (VALUES
  ('Arrendamento Mensal - Apartamento T3 Polana', 150000::numeric, 'RECEITA', 'Arrendamento', CURRENT_DATE, 'Pago', 'Banco', 'Cliente Corporativo Polana'),
  ('Sinal de Reserva - Moradia Costa do Sol', 1850000::numeric, 'RECEITA', 'Venda de Imóvel', CURRENT_DATE, 'Pago', 'Banco', 'Investidor Privado'),
  ('Manutenção Preventiva e Jardinagem dos Ativos', 45000::numeric, 'DESPESA', 'Manutenção', CURRENT_DATE, 'Pago', 'M-Pesa', 'Construtora Índico Lda')
) AS v(description, amount, type, category, date, status, payment_method, client_supplier_name)
WHERE NOT EXISTS (SELECT 1 FROM finance.transactions LIMIT 1);

-- 12.9. Frota de Viaturas (fleet.vehicles)
INSERT INTO fleet.vehicles (make, model, plate, year, type, status, current_driver, last_maintenance, fuel_level, odometer)
VALUES
  ('Toyota', 'Toyota Hilux GD-6 4x4', 'AAA-402-MC', 2023, 'Pick-up', 'Disponível', 'Carlos Mondlane', CURRENT_DATE - INTERVAL '15 days', 90, 18450),
  ('Toyota', 'Toyota Land Cruiser Prado', 'ALX-881-MP', 2024, 'SUV Executivo', 'Em Serviço', 'Direcção Executiva', CURRENT_DATE - INTERVAL '10 days', 100, 8200),
  ('Nissan', 'Nissan NP300 Hardbody', 'AGG-219-MC', 2022, 'Manutenção & Obras', 'Disponível', 'Equipa Técnica', CURRENT_DATE - INTERVAL '30 days', 75, 42300)
ON CONFLICT (plate) DO NOTHING;

-- 12.10. Plano Estratégico (core.strategic_plans)
INSERT INTO core.strategic_plans (goal, kpi, progress, responsible, deadline)
SELECT * FROM (VALUES
  ('Expansão da Carteira de Ativos Premium em Maputo', '25 Novos Imóveis Exclusivos Captados', 68::numeric, 'Carlos Mondlane', (CURRENT_DATE + INTERVAL '90 days')::date),
  ('Digitalização 100% dos Contratos e Cobranças ERP', 'Zero Atrasos de Faturação Mensal', 85::numeric, 'Helena Matsinhe', (CURRENT_DATE + INTERVAL '60 days')::date),
  ('Certificação de Excelência em Manutenção Predial', 'SLA de Atendimento < 4 Horas', 50::numeric, 'Administrador Geral', (CURRENT_DATE + INTERVAL '120 days')::date)
) AS v(goal, kpi, progress, responsible, deadline)
WHERE NOT EXISTS (SELECT 1 FROM core.strategic_plans LIMIT 1);

-- 12.11. Tarefas Operacionais (core.tasks)
INSERT INTO core.tasks (title, description, completed, priority, due_date)
SELECT * FROM (VALUES
  ('Vistoria Técnica - Vivenda Sommerschield', 'Realizar inspeção do sistema elétrico e gerador antes da entrega das chaves.', false, 'Alta', (CURRENT_DATE + INTERVAL '3 days')::date),
  ('Renovação de Contrato de Arrendamento Sky Tower', 'Enviar minuta atualizada para o cliente corporativo do 4º andar.', false, 'Média', (CURRENT_DATE + INTERVAL '7 days')::date)
) AS v(title, description, completed, priority, due_date)
WHERE NOT EXISTS (SELECT 1 FROM core.tasks LIMIT 1);

-- ==============================================================================
-- 13. RECARREGAR CACHE DO POSTGREST
-- ==============================================================================
NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
