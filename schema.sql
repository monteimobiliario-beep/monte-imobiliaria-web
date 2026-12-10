-- ==============================================================================
-- MONTE IMOBILIÁRIA ERP & PORTAL - SCRIPT SQL COMPLETO E FUNCIONAL (SUPABASE)
-- ==============================================================================
-- INSTRUÇÕES DE EXECUÇÃO:
-- 1. Acesse o painel do seu projeto Supabase:
--    https://supabase.com/dashboard/project/uchcjryqilncupgmxqay/sql/new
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

-- 2. CONCESSÃO DE PERMISSÕES BASE (RLS controla o acesso por linha e cargo)
DO $$
DECLARE
    schema_name TEXT;
BEGIN
    FOR schema_name IN SELECT unnest(ARRAY['public', 'hr', 'fleet', 'finance', 'catalog', 'core', 'marketing'])
    LOOP
        EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated, service_role', schema_name);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role', schema_name);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role', schema_name);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role', schema_name);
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
  status TEXT DEFAULT 'Ativo',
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
  gender TEXT,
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
  status TEXT DEFAULT 'Open',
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
  status TEXT DEFAULT 'Pendente',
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
  status TEXT DEFAULT 'Planejado',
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
  status TEXT DEFAULT 'Pendente',
  payment_method TEXT,
  beneficiary_id UUID REFERENCES finance.beneficiaries(id) ON DELETE SET NULL,
  project_id UUID REFERENCES finance.projects(id) ON DELETE SET NULL,
  client_supplier_name TEXT,
  is_recurring BOOLEAN DEFAULT false,
  recurrence_period TEXT,
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS core.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  completed BOOLEAN DEFAULT false,
  priority TEXT DEFAULT 'Média',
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
  status TEXT DEFAULT 'Disponível',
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
  type TEXT DEFAULT 'Casa',
  deal_type TEXT DEFAULT 'Venda',
  status TEXT DEFAULT 'Disponível',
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
  status TEXT DEFAULT 'Novo',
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
  status TEXT DEFAULT 'Published',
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
-- 10. VIEWS ESPELHADAS E AUTO-ATUALIZÁVEIS NO SCHEMA PUBLIC (SECURITY INVOKER)
-- ==============================================================================
-- IMPORTANTE: WITH (security_invoker = true) garante que as views executem
-- com as permissões do utilizador autenticado/anónimo, aplicando o RLS rigorosamente.
CREATE OR REPLACE VIEW public.properties WITH (security_invoker = true) AS SELECT * FROM catalog.properties;
ALTER VIEW public.properties ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.properties ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.properties ALTER COLUMN status SET DEFAULT 'Disponível';
ALTER VIEW public.properties ALTER COLUMN is_active SET DEFAULT true;

CREATE OR REPLACE VIEW public.services WITH (security_invoker = true) AS SELECT * FROM catalog.real_estate_services;
ALTER VIEW public.services ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.services ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.real_estate_services WITH (security_invoker = true) AS SELECT * FROM catalog.real_estate_services;
ALTER VIEW public.real_estate_services ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.real_estate_services ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.contact_requests WITH (security_invoker = true) AS SELECT * FROM catalog.contact_requests;
ALTER VIEW public.contact_requests ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.contact_requests ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.contact_requests ALTER COLUMN status SET DEFAULT 'Novo';

CREATE OR REPLACE VIEW public.partners WITH (security_invoker = true) AS SELECT * FROM catalog.partners;
ALTER VIEW public.partners ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.partners ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.tasks WITH (security_invoker = true) AS SELECT * FROM core.tasks;
ALTER VIEW public.tasks ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.tasks ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.tasks ALTER COLUMN completed SET DEFAULT false;

CREATE OR REPLACE VIEW public.roles WITH (security_invoker = true) AS SELECT * FROM core.roles;
ALTER VIEW public.roles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.roles ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.roles ALTER COLUMN is_deleted SET DEFAULT false;

CREATE OR REPLACE VIEW public.audit_logs WITH (security_invoker = true) AS SELECT * FROM core.audit_logs;
ALTER VIEW public.audit_logs ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.audit_logs ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.strategic_plans WITH (security_invoker = true) AS SELECT * FROM core.strategic_plans;
ALTER VIEW public.strategic_plans ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.strategic_plans ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.strategic_plans ALTER COLUMN progress SET DEFAULT 0;

CREATE OR REPLACE VIEW public.beneficiaries WITH (security_invoker = true) AS SELECT * FROM finance.beneficiaries;
ALTER VIEW public.beneficiaries ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.beneficiaries ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.transactions WITH (security_invoker = true) AS SELECT * FROM finance.transactions;
ALTER VIEW public.transactions ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.transactions ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.transactions ALTER COLUMN date SET DEFAULT CURRENT_DATE;
ALTER VIEW public.transactions ALTER COLUMN status SET DEFAULT 'Pendente';

CREATE OR REPLACE VIEW public.projects WITH (security_invoker = true) AS SELECT * FROM finance.projects;
ALTER VIEW public.projects ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.projects ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.projects ALTER COLUMN status SET DEFAULT 'Planejado';
ALTER VIEW public.projects ALTER COLUMN budget SET DEFAULT 0;
ALTER VIEW public.projects ALTER COLUMN spent SET DEFAULT 0;

CREATE OR REPLACE VIEW public.vehicles WITH (security_invoker = true) AS SELECT * FROM fleet.vehicles;
ALTER VIEW public.vehicles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.vehicles ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.vehicles ALTER COLUMN make SET DEFAULT 'Geral';
ALTER VIEW public.vehicles ALTER COLUMN status SET DEFAULT 'Disponível';
ALTER VIEW public.vehicles ALTER COLUMN fuel_level SET DEFAULT 100;
ALTER VIEW public.vehicles ALTER COLUMN odometer SET DEFAULT 0;

CREATE OR REPLACE VIEW public.employees WITH (security_invoker = true) AS SELECT * FROM hr.employees;
ALTER VIEW public.employees ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.employees ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.employees ALTER COLUMN status SET DEFAULT 'Ativo';
ALTER VIEW public.employees ALTER COLUMN join_date SET DEFAULT CURRENT_DATE;

CREATE OR REPLACE VIEW public.attendance_records WITH (security_invoker = true) AS SELECT * FROM hr.attendance_records;
ALTER VIEW public.attendance_records ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.attendance_records ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.contracts WITH (security_invoker = true) AS SELECT * FROM hr.contracts;
ALTER VIEW public.contracts ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.contracts ALTER COLUMN created_at SET DEFAULT now();

CREATE OR REPLACE VIEW public.job_applications WITH (security_invoker = true) AS SELECT * FROM hr.job_applications;
ALTER VIEW public.job_applications ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.job_applications ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.job_applications ALTER COLUMN status SET DEFAULT 'Pendente';

CREATE OR REPLACE VIEW public.job_vacancies WITH (security_invoker = true) AS SELECT * FROM hr.job_vacancies;
ALTER VIEW public.job_vacancies ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.job_vacancies ALTER COLUMN created_at SET DEFAULT now();
ALTER VIEW public.job_vacancies ALTER COLUMN status SET DEFAULT 'Open';

CREATE OR REPLACE VIEW public.posts WITH (security_invoker = true) AS SELECT * FROM marketing.posts;
ALTER VIEW public.posts ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER VIEW public.posts ALTER COLUMN created_at SET DEFAULT now();

-- Re-aplicar permissões SQL mínimas necessárias (RLS controla cada linha)
DO $$
DECLARE
    schema_name TEXT;
BEGIN
    FOR schema_name IN SELECT unnest(ARRAY['public', 'hr', 'fleet', 'finance', 'catalog', 'core', 'marketing'])
    LOOP
        EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM anon, authenticated', schema_name);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO anon, authenticated, service_role', schema_name);
        EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO anon, authenticated, service_role', schema_name);
    END LOOP;
END $$;

-- ==============================================================================
-- 11. POLÍTICAS RLS (Row Level Security - Zero-Trust & RBAC)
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

-- Funções auxiliares SECURITY DEFINER para verificação de identidade e permissões
CREATE OR REPLACE FUNCTION public.current_staff_email()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, hr, core
AS $$
  SELECT lower(trim(coalesce(auth.jwt() ->> 'email', '')));
$$;

CREATE OR REPLACE FUNCTION public.is_owner_email()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, hr, core
AS $$
  SELECT auth.role() = 'authenticated'
    AND coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND public.current_staff_email() IN ('info@monteimobiliaria.com', 'monteimobiliario@gmail.com');
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, hr, core
AS $$
  SELECT auth.role() = 'authenticated'
    AND coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND (
      public.is_owner_email()
      OR EXISTS (
        SELECT 1
        FROM hr.employees e
        WHERE lower(trim(e.email)) = public.current_staff_email()
          AND coalesce(e.status, 'Ativo') NOT IN ('Inativo', 'Suspenso')
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.has_staff_permission(required_perm TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, hr, core
AS $$
  SELECT auth.role() = 'authenticated'
    AND coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND (
      public.is_owner_email()
      OR EXISTS (
        SELECT 1
        FROM hr.employees e
        LEFT JOIN core.roles r
          ON r.name = e.role
         AND coalesce(r.is_deleted, false) = false
        WHERE lower(trim(e.email)) = public.current_staff_email()
          AND coalesce(e.status, 'Ativo') NOT IN ('Inativo', 'Suspenso')
          AND (
            CASE
              WHEN jsonb_typeof(e.permissions) = 'array' AND jsonb_array_length(e.permissions) > 0 THEN
                e.permissions ? required_perm
                OR e.permissions ? 'admin.access'
              ELSE
                e.role IN ('Administrador de Sistema', 'Director Executivo (CEO)')
                OR coalesce(r.permissions, '[]'::jsonb) ? required_perm
                OR coalesce(r.permissions, '[]'::jsonb) ? 'admin.access'
            END
          )
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, hr, core
AS $$
  SELECT public.has_staff_permission('admin.access');
$$;

GRANT EXECUTE ON FUNCTION public.current_staff_email() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_owner_email() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_staff_permission(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_staff() TO anon, authenticated, service_role;

DO $$
DECLARE
  pol RECORD;
BEGIN
  -- Limpar quaisquer políticas antigas/permissivas nestes schemas antes de aplicar as regras restritas
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname IN ('catalog', 'hr', 'finance', 'fleet', 'core', 'marketing')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

DO $$
BEGIN
  -- 1. Catálogo de Imóveis (leitura pública apenas imóveis ativos; escrita só staff com catalog.manage)
  CREATE POLICY "Public read properties" ON catalog.properties
    FOR SELECT USING (coalesce(is_active, true) = true OR public.is_active_staff());
  CREATE POLICY "Staff insert properties" ON catalog.properties
    FOR INSERT TO authenticated WITH CHECK (public.has_staff_permission('catalog.manage'));
  CREATE POLICY "Staff update properties" ON catalog.properties
    FOR UPDATE TO authenticated USING (public.has_staff_permission('catalog.manage')) WITH CHECK (public.has_staff_permission('catalog.manage'));
  CREATE POLICY "Staff delete properties" ON catalog.properties
    FOR DELETE TO authenticated USING (public.has_staff_permission('catalog.manage'));

  -- 2. Contact Requests / Leads (envio público no site; leitura/gestão apenas staff ativo)
  DROP POLICY IF EXISTS "Public insert contacts" ON catalog.contact_requests;
  DROP POLICY IF EXISTS "All access contacts" ON catalog.contact_requests;
  DROP POLICY IF EXISTS "Staff read contacts" ON catalog.contact_requests;
  DROP POLICY IF EXISTS "Staff update contacts" ON catalog.contact_requests;
  DROP POLICY IF EXISTS "Staff delete contacts" ON catalog.contact_requests;
  CREATE POLICY "Public insert contacts" ON catalog.contact_requests
    FOR INSERT TO anon, authenticated
    WITH CHECK (length(trim(coalesce(name, ''))) > 0 AND length(trim(coalesce(email, ''))) > 3);
  CREATE POLICY "Staff read contacts" ON catalog.contact_requests
    FOR SELECT TO authenticated USING (public.is_active_staff());
  CREATE POLICY "Staff update contacts" ON catalog.contact_requests
    FOR UPDATE TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
  CREATE POLICY "Staff delete contacts" ON catalog.contact_requests
    FOR DELETE TO authenticated USING (public.is_admin_staff());

  -- 3. Vagas (leitura pública de vagas abertas; gestão apenas RH/Admin)
  DROP POLICY IF EXISTS "Public read vacancies" ON hr.job_vacancies;
  DROP POLICY IF EXISTS "All access vacancies" ON hr.job_vacancies;
  DROP POLICY IF EXISTS "HR insert vacancies" ON hr.job_vacancies;
  DROP POLICY IF EXISTS "HR update vacancies" ON hr.job_vacancies;
  DROP POLICY IF EXISTS "HR delete vacancies" ON hr.job_vacancies;
  CREATE POLICY "Public read vacancies" ON hr.job_vacancies
    FOR SELECT USING (status = 'Open' OR public.is_active_staff());
  CREATE POLICY "HR insert vacancies" ON hr.job_vacancies
    FOR INSERT TO authenticated WITH CHECK (public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR update vacancies" ON hr.job_vacancies
    FOR UPDATE TO authenticated USING (public.has_staff_permission('hr.manage')) WITH CHECK (public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR delete vacancies" ON hr.job_vacancies
    FOR DELETE TO authenticated USING (public.has_staff_permission('hr.manage'));

  -- 4. Candidaturas (submissão pública no portal; leitura/gestão restrita a RH/Admin)
  DROP POLICY IF EXISTS "Public insert applications" ON hr.job_applications;
  DROP POLICY IF EXISTS "All access applications" ON hr.job_applications;
  DROP POLICY IF EXISTS "HR read applications" ON hr.job_applications;
  DROP POLICY IF EXISTS "HR update applications" ON hr.job_applications;
  DROP POLICY IF EXISTS "HR delete applications" ON hr.job_applications;
  CREATE POLICY "Public insert applications" ON hr.job_applications
    FOR INSERT TO anon, authenticated
    WITH CHECK (length(trim(coalesce(applicant_name, name, ''))) > 0 AND length(trim(coalesce(applicant_email, email, ''))) > 3);
  CREATE POLICY "HR read applications" ON hr.job_applications
    FOR SELECT TO authenticated USING (public.has_staff_permission('hr.view') OR public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR update applications" ON hr.job_applications
    FOR UPDATE TO authenticated USING (public.has_staff_permission('hr.manage')) WITH CHECK (public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR delete applications" ON hr.job_applications
    FOR DELETE TO authenticated USING (public.has_staff_permission('hr.manage'));

  -- 5. Parceiros e Serviços (leitura pública; gestão apenas staff ativo)
  DROP POLICY IF EXISTS "Public read partners" ON catalog.partners;
  DROP POLICY IF EXISTS "All access partners" ON catalog.partners;
  DROP POLICY IF EXISTS "Staff manage partners" ON catalog.partners;
  CREATE POLICY "Public read partners" ON catalog.partners FOR SELECT USING (true);
  CREATE POLICY "Staff manage partners" ON catalog.partners
    FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

  DROP POLICY IF EXISTS "Public read services" ON catalog.real_estate_services;
  DROP POLICY IF EXISTS "All access services" ON catalog.real_estate_services;
  DROP POLICY IF EXISTS "Staff manage services" ON catalog.real_estate_services;
  CREATE POLICY "Public read services" ON catalog.real_estate_services FOR SELECT USING (true);
  CREATE POLICY "Staff manage services" ON catalog.real_estate_services
    FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

  -- 6. Colaboradores (cada staff lê o seu próprio perfil; RH/Admin lêem todos; escrita apenas RH/Admin)
  DROP POLICY IF EXISTS "All access employees" ON hr.employees;
  DROP POLICY IF EXISTS "HR read employees" ON hr.employees;
  DROP POLICY IF EXISTS "HR insert employees" ON hr.employees;
  DROP POLICY IF EXISTS "HR update employees" ON hr.employees;
  DROP POLICY IF EXISTS "HR delete employees" ON hr.employees;
  CREATE POLICY "HR read employees" ON hr.employees
    FOR SELECT TO authenticated
    USING (
      public.has_staff_permission('hr.view')
      OR public.has_staff_permission('hr.manage')
      OR (public.is_active_staff() AND lower(trim(email)) = public.current_staff_email())
    );
  CREATE POLICY "HR insert employees" ON hr.employees
    FOR INSERT TO authenticated WITH CHECK (public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR update employees" ON hr.employees
    FOR UPDATE TO authenticated USING (public.has_staff_permission('hr.manage')) WITH CHECK (public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR delete employees" ON hr.employees
    FOR DELETE TO authenticated USING (public.has_staff_permission('hr.manage'));

  -- 7. Assiduidade e Contratos (restritos a RH/Admin)
  DROP POLICY IF EXISTS "All access attendance" ON hr.attendance_records;
  DROP POLICY IF EXISTS "HR read attendance" ON hr.attendance_records;
  DROP POLICY IF EXISTS "HR write attendance" ON hr.attendance_records;
  CREATE POLICY "HR read attendance" ON hr.attendance_records
    FOR SELECT TO authenticated USING (public.has_staff_permission('hr.view') OR public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR write attendance" ON hr.attendance_records
    FOR ALL TO authenticated USING (public.has_staff_permission('hr.manage')) WITH CHECK (public.has_staff_permission('hr.manage'));

  DROP POLICY IF EXISTS "All access contracts" ON hr.contracts;
  DROP POLICY IF EXISTS "HR read contracts" ON hr.contracts;
  DROP POLICY IF EXISTS "HR write contracts" ON hr.contracts;
  CREATE POLICY "HR read contracts" ON hr.contracts
    FOR SELECT TO authenticated USING (public.has_staff_permission('hr.view') OR public.has_staff_permission('hr.manage'));
  CREATE POLICY "HR write contracts" ON hr.contracts
    FOR ALL TO authenticated USING (public.has_staff_permission('hr.manage')) WITH CHECK (public.has_staff_permission('hr.manage'));

  -- 8. Financeiro e Projetos (restritos às permissões finance.* / projects.*)
  DROP POLICY IF EXISTS "All access transactions" ON finance.transactions;
  DROP POLICY IF EXISTS "Finance read transactions" ON finance.transactions;
  DROP POLICY IF EXISTS "Finance write transactions" ON finance.transactions;
  CREATE POLICY "Finance read transactions" ON finance.transactions
    FOR SELECT TO authenticated USING (public.has_staff_permission('finance.view') OR public.has_staff_permission('finance.manage'));
  CREATE POLICY "Finance write transactions" ON finance.transactions
    FOR ALL TO authenticated USING (public.has_staff_permission('finance.manage') OR public.has_staff_permission('finance.view'))
    WITH CHECK (public.has_staff_permission('finance.manage') OR public.has_staff_permission('finance.view'));

  DROP POLICY IF EXISTS "All access beneficiaries" ON finance.beneficiaries;
  DROP POLICY IF EXISTS "Finance read beneficiaries" ON finance.beneficiaries;
  DROP POLICY IF EXISTS "Finance write beneficiaries" ON finance.beneficiaries;
  CREATE POLICY "Finance read beneficiaries" ON finance.beneficiaries
    FOR SELECT TO authenticated USING (public.is_active_staff());
  CREATE POLICY "Finance write beneficiaries" ON finance.beneficiaries
    FOR ALL TO authenticated USING (public.has_staff_permission('finance.manage') OR public.has_staff_permission('finance.view') OR public.has_staff_permission('projects.manage'))
    WITH CHECK (public.has_staff_permission('finance.manage') OR public.has_staff_permission('finance.view') OR public.has_staff_permission('projects.manage'));

  DROP POLICY IF EXISTS "All access projects" ON finance.projects;
  DROP POLICY IF EXISTS "Projects read" ON finance.projects;
  DROP POLICY IF EXISTS "Projects write" ON finance.projects;
  CREATE POLICY "Projects read" ON finance.projects
    FOR SELECT TO authenticated USING (public.has_staff_permission('projects.view') OR public.has_staff_permission('projects.manage') OR public.has_staff_permission('finance.view'));
  CREATE POLICY "Projects write" ON finance.projects
    FOR ALL TO authenticated USING (public.has_staff_permission('projects.manage') OR public.has_staff_permission('finance.manage'))
    WITH CHECK (public.has_staff_permission('projects.manage') OR public.has_staff_permission('finance.manage'));

  -- 9. Frota (restrita a fleet.view / fleet.manage)
  DROP POLICY IF EXISTS "All access vehicles" ON fleet.vehicles;
  DROP POLICY IF EXISTS "Fleet read" ON fleet.vehicles;
  DROP POLICY IF EXISTS "Fleet write" ON fleet.vehicles;
  CREATE POLICY "Fleet read" ON fleet.vehicles
    FOR SELECT TO authenticated USING (public.has_staff_permission('fleet.view') OR public.has_staff_permission('fleet.manage'));
  CREATE POLICY "Fleet write" ON fleet.vehicles
    FOR ALL TO authenticated USING (public.has_staff_permission('fleet.manage') OR public.has_staff_permission('fleet.view'))
    WITH CHECK (public.has_staff_permission('fleet.manage') OR public.has_staff_permission('fleet.view'));

  -- 10. Core: Cargos, Tarefas, Plano Estratégico e Auditoria Imutável
  DROP POLICY IF EXISTS "All access roles" ON core.roles;
  DROP POLICY IF EXISTS "Staff read roles" ON core.roles;
  DROP POLICY IF EXISTS "Admin manage roles" ON core.roles;
  CREATE POLICY "Staff read roles" ON core.roles
    FOR SELECT TO authenticated USING (public.is_active_staff());
  CREATE POLICY "Admin manage roles" ON core.roles
    FOR ALL TO authenticated USING (public.is_admin_staff()) WITH CHECK (public.is_admin_staff());

  DROP POLICY IF EXISTS "All access tasks" ON core.tasks;
  DROP POLICY IF EXISTS "Staff manage tasks" ON core.tasks;
  CREATE POLICY "Staff manage tasks" ON core.tasks
    FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());

  DROP POLICY IF EXISTS "All access strategic_plans" ON core.strategic_plans;
  DROP POLICY IF EXISTS "Plans read" ON core.strategic_plans;
  DROP POLICY IF EXISTS "Plans write" ON core.strategic_plans;
  CREATE POLICY "Plans read" ON core.strategic_plans
    FOR SELECT TO authenticated USING (public.has_staff_permission('plans.view') OR public.has_staff_permission('plans.manage'));
  CREATE POLICY "Plans write" ON core.strategic_plans
    FOR ALL TO authenticated USING (public.has_staff_permission('plans.manage') OR public.has_staff_permission('plans.view'))
    WITH CHECK (public.has_staff_permission('plans.manage') OR public.has_staff_permission('plans.view'));

  DROP POLICY IF EXISTS "All access audit_logs" ON core.audit_logs;
  DROP POLICY IF EXISTS "Admin read audit_logs" ON core.audit_logs;
  DROP POLICY IF EXISTS "Staff insert audit_logs" ON core.audit_logs;
  CREATE POLICY "Admin read audit_logs" ON core.audit_logs
    FOR SELECT TO authenticated USING (public.is_admin_staff());
  CREATE POLICY "Staff insert audit_logs" ON core.audit_logs
    FOR INSERT TO authenticated WITH CHECK (public.is_active_staff());
  -- Sem políticas UPDATE/DELETE em audit_logs: trilha de auditoria imutável.

  -- 11. Marketing
  DROP POLICY IF EXISTS "All access posts" ON marketing.posts;
  DROP POLICY IF EXISTS "Public read posts" ON marketing.posts;
  DROP POLICY IF EXISTS "Staff manage posts" ON marketing.posts;
  CREATE POLICY "Public read posts" ON marketing.posts FOR SELECT USING (true);
  CREATE POLICY "Staff manage posts" ON marketing.posts
    FOR ALL TO authenticated USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
END $$;

-- ==============================================================================
-- 12. CONFIGURAÇÃO INICIAL ESSENCIAL (BASE LIMPA / ZERO DADOS FICTÍCIOS)
-- ==============================================================================

-- 12.1. Cargos e Permissões do Sistema (core.roles)
INSERT INTO core.roles (name, permissions) VALUES 
  ('Administrador de Sistema', '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access", "system.repair"]'::jsonb),
  ('Director Executivo (CEO)', '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access"]'::jsonb),
  ('Director Financeiro', '["dashboard.view", "finance.view", "finance.manage", "projects.view", "plans.view"]'::jsonb),
  ('Gestor de Recursos Humanos', '["dashboard.view", "hr.view", "hr.manage", "plans.view"]'::jsonb),
  ('Chefe de Vendas', '["dashboard.view", "catalog.view", "catalog.manage", "plans.view"]'::jsonb),
  ('Consultor Imobiliário', '["dashboard.view", "catalog.view"]'::jsonb),
  ('Gestor Geral Operacional', '["dashboard.view", "catalog.view", "fleet.view", "fleet.manage", "projects.view", "projects.manage"]'::jsonb)
ON CONFLICT (name) DO UPDATE SET permissions = EXCLUDED.permissions;

-- 12.2. Contas Administrativas Principais (hr.employees)
INSERT INTO hr.employees (name, email, role, department, salary, status, phone, permissions)
VALUES
  (
    'Administrador Geral',
    'info@monteimobiliaria.com',
    'Administrador de Sistema',
    'Direcção Executiva & TI',
    0,
    'Ativo',
    '',
    '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access", "system.repair"]'::jsonb
  ),
  (
    'Direcção Monte Imobiliária',
    'monteimobiliario@gmail.com',
    'Director Executivo (CEO)',
    'Direcção Geral',
    0,
    'Ativo',
    '',
    '["dashboard.view", "catalog.view", "catalog.manage", "finance.view", "finance.manage", "projects.view", "projects.manage", "hr.view", "hr.manage", "fleet.view", "fleet.manage", "plans.view", "plans.manage", "admin.access", "system.repair"]'::jsonb
  )
ON CONFLICT (email) DO NOTHING;

-- Demais tabelas (catalog.properties, finance.*, fleet.*, core.tasks, etc.)
-- iniciam 100% vazias para cadastro real do zero.


-- ==============================================================================
-- 13. STORAGE BUCKETS & POLÍTICAS DE UPLOAD (Imagens de Imóveis & Branding)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('monte-assets', 'monte-assets', true),
  ('public', 'public', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public read monte-assets" ON storage.objects;
  DROP POLICY IF EXISTS "Public upload monte-assets" ON storage.objects;
  DROP POLICY IF EXISTS "Public update monte-assets" ON storage.objects;
  DROP POLICY IF EXISTS "Public delete monte-assets" ON storage.objects;

  CREATE POLICY "Public read monte-assets"
    ON storage.objects FOR SELECT
    USING (bucket_id IN ('monte-assets', 'public'));

  CREATE POLICY "Public upload monte-assets"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id IN ('monte-assets', 'public') AND public.is_active_staff());

  CREATE POLICY "Public update monte-assets"
    ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id IN ('monte-assets', 'public') AND public.is_active_staff())
    WITH CHECK (bucket_id IN ('monte-assets', 'public') AND public.is_active_staff());

  CREATE POLICY "Public delete monte-assets"
    ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id IN ('monte-assets', 'public') AND public.is_active_staff());
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Aviso Storage: Configure as políticas de bucket pelo painel se necessário.';
END $$;

-- ==============================================================================
-- 14. REALTIME (Notificações em Tempo Real no Header & RH)
-- ==============================================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE catalog.properties;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE hr.job_applications;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE catalog.contact_requests;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE core.tasks;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE finance.transactions;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ==============================================================================
-- 15. RECARREGAR CACHE DO POSTGREST
-- ==============================================================================
NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
