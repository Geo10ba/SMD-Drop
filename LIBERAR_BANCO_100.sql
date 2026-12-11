-- =============================================================================
-- SCRIPT DE REFORÇO DE SEGURANÇA (RLS ATIVO) — SMD DROP
-- =============================================================================
-- ATENÇÃO: Nunca desabilite o Row Level Security (RLS) em produção.
-- Este script garante que o RLS esteja ATIVO em todas as tabelas e que
-- apenas usuários autenticados e o Admin (via Supabase Auth JWT) acessem seus dados.
-- Para aplicar as políticas completas e RPCs atômicas, execute schema.sql.
-- =============================================================================

ALTER TABLE IF EXISTS public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.wallet_transactions ENABLE ROW LEVEL SECURITY;

SELECT 'RLS ativo e protegido em todas as tabelas do SMD Drop!' AS status;
