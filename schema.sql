-- =============================================================================
-- BANCO DE DADOS: SMD DROP PLATAFORMA FABRIL & DROPSHIPPING
-- Compatibilidade: PostgreSQL / Supabase
-- =============================================================================

-- 1. TABELA DE USUÁRIOS E REVENDEDORES
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    phone VARCHAR(32) NOT NULL,
    cnpj VARCHAR(32) NOT NULL,
    role VARCHAR(32) DEFAULT 'reseller', -- 'reseller' ou 'admin'
    status VARCHAR(32) DEFAULT 'aprovado', -- 'aprovado', 'pendente', 'bloqueado'
    tier VARCHAR(32) DEFAULT 'Bronze', -- 'Bronze', 'Prata', 'Ouro'
    discount_percent NUMERIC(5,2) DEFAULT 0.00,
    wallet_balance NUMERIC(10,2) DEFAULT 0.00,
    total_orders INT DEFAULT 0,
    total_spent NUMERIC(10,2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABELA DE CATEGORIAS DE PRODUTOS
CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    slug VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. TABELA DE MATÉRIAS-PRIMAS DA FÁBRICA (R$/m²)
CREATE TABLE IF NOT EXISTS materials (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    factory_cost_per_m2 NUMERIC(10,2) NOT NULL DEFAULT 180.00, -- Custo de Produção da Fábrica (Matéria-prima + Mão de Obra) [EXCLUSIVO ADMIN]
    wholesale_price_per_m2 NUMERIC(10,2) NOT NULL, -- Valor Atacado pago pelo revendedor à fábrica
    suggested_price_per_m2 NUMERIC(10,2) NOT NULL, -- Valor sugerido de venda ao cliente final
    style VARCHAR(64) DEFAULT 'dourado', -- 'dourado', 'prata', 'rose', 'preto', 'madeira', 'neon_yellow', 'neon_blue'
    lead_time_days INT DEFAULT 3,
    description TEXT,
    is_custom_edited BOOLEAN DEFAULT FALSE,
    stock_m2 NUMERIC(10,2) DEFAULT 20.00,
    min_stock_m2 NUMERIC(10,2) DEFAULT 4.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. TABELA DE PRODUTOS DO CATÁLOGO OFICIAL DA FÁBRICA
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category_name VARCHAR(255) REFERENCES categories(name) ON UPDATE CASCADE ON DELETE SET NULL,
    pricing_type VARCHAR(32) DEFAULT 'fixed', -- 'fixed' ou 'custom_m2'
    wholesale_price NUMERIC(10,2) DEFAULT 0.00,
    suggested_retail_price NUMERIC(10,2) DEFAULT 0.00,
    factory_stock INT DEFAULT 100,
    price_per_m2 NUMERIC(10,2) DEFAULT 0.00,
    suggested_price_per_m2 NUMERIC(10,2) DEFAULT 0.00,
    min_width INT DEFAULT 20,
    max_width INT DEFAULT 300,
    min_height INT DEFAULT 20,
    max_height INT DEFAULT 200,
    lead_time_days INT DEFAULT 3,
    description TEXT,
    image_url TEXT,
    ncm VARCHAR(32) DEFAULT '3926.90.90',
    ean VARCHAR(32),
    status VARCHAR(32) DEFAULT 'approved', -- 'approved', 'pending_approval'
    reseller_email VARCHAR(255),
    variations JSONB DEFAULT '[]'::jsonb,
    images JSONB DEFAULT '[]'::jsonb,
    dimensions JSONB DEFAULT '{"width":0,"height":0,"depth":0}'::jsonb,
    weight_kg NUMERIC(8,3) DEFAULT 0.500,
    cest VARCHAR(32),
    measure_unit VARCHAR(32) DEFAULT 'UN (UNIDADE)',
    cfop_same VARCHAR(16) DEFAULT '5101',
    cfop_diff VARCHAR(16) DEFAULT '6101',
    csosn VARCHAR(128) DEFAULT '102 - Tributada pelo Simples Nacional sem permissão de crédito',
    origin VARCHAR(128) DEFAULT '0 - Nacional, exceto as indicadas nos códigos 3 a 5',
    shopee_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABELA DE PEDIDOS DA EXPEDIÇÃO FÁBRICA
CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    reseller_name VARCHAR(255) NOT NULL,
    reseller_email VARCHAR(255) NOT NULL,
    dispatch_mode VARCHAR(64) NOT NULL, -- 'marketplace_label' ou 'direct_blind'
    marketplace VARCHAR(64), -- 'Mercado Livre', 'Shopee', 'Amazon'
    label_pdf_url TEXT,
    vector_file_url TEXT,
    customer_name VARCHAR(255) NOT NULL,
    customer_cpf VARCHAR(32),
    customer_address TEXT NOT NULL,
    customer_city VARCHAR(128) NOT NULL,
    customer_state VARCHAR(8) NOT NULL,
    customer_zip VARCHAR(16) NOT NULL,
    wholesale_total NUMERIC(10,2) NOT NULL,
    shipping_total NUMERIC(10,2) DEFAULT 0.00,
    total NUMERIC(10,2) NOT NULL,
    status VARCHAR(64) DEFAULT 'aguardando_impressao', -- 'aguardando_impressao', 'em_producao', 'despachado', 'entregue'
    tracking_code VARCHAR(64),
    payment_method VARCHAR(64) DEFAULT 'pix',
    payment_status VARCHAR(32) DEFAULT 'pending',
    paid_at TIMESTAMP WITH TIME ZONE,
    mercado_pago_fee NUMERIC(10,2) DEFAULT 0.00,
    items JSONB DEFAULT '[]'::jsonb,
    timeline JSONB DEFAULT '[]'::jsonb,
    fiscal_data JSONB,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. TABELA DE ITENS DOS PEDIDOS (SOB MEDIDA / FIXO)
CREATE TABLE IF NOT EXISTS order_items (
    id VARCHAR(64) PRIMARY KEY,
    order_id VARCHAR(64) REFERENCES orders(id) ON DELETE CASCADE,
    product_id VARCHAR(64) REFERENCES products(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    pricing_type VARCHAR(32) NOT NULL,
    material_name VARCHAR(255),
    width_cm NUMERIC(8,2),
    height_cm NUMERIC(8,2),
    calculated_m2 NUMERIC(8,3),
    unit_wholesale_price NUMERIC(10,2) NOT NULL,
    suggested_retail_price NUMERIC(10,2) NOT NULL,
    custom_selling_price NUMERIC(10,2),
    finish_option VARCHAR(255),
    vector_file_url TEXT,
    quantity INT DEFAULT 1
);

-- 7. TABELA DE TRANSAÇÕES DA CARTEIRA PRÉ-PAGA (EXTRATO / WALLET)
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    reseller_email VARCHAR(255) NOT NULL,
    txid VARCHAR(64) UNIQUE,
    type VARCHAR(32) NOT NULL, -- 'credit' ou 'debit'
    amount NUMERIC(10,2) NOT NULL,
    description TEXT,
    reference_order_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. TABELA DE CONFIGURAÇÕES DA FÁBRICA, RODAPÉ E JURÍDICO
CREATE TABLE IF NOT EXISTS company_settings (
    id INT PRIMARY KEY DEFAULT 1,
    name VARCHAR(255) DEFAULT 'SMD DROP PRODUTOS PERSONALIZADOS',
    subtitle TEXT,
    cnpj VARCHAR(32) DEFAULT '41.853.955/0001-79',
    phone VARCHAR(32) DEFAULT '(11) 98765-4321',
    email VARCHAR(255) DEFAULT 'geovancalado@gmail.com',
    address TEXT DEFAULT 'Rua Fabril do Acrílico, 500 - Distrito Industrial',
    city VARCHAR(128) DEFAULT 'São Paulo',
    state VARCHAR(8) DEFAULT 'SP',
    zip VARCHAR(16) DEFAULT '01310-200',
    pix_key VARCHAR(255) DEFAULT '41.853.955/0001-79',
    my_sites JSONB,
    social_links JSONB,
    hero_settings JSONB,
    items_per_row INT DEFAULT 4,
    items_per_page INT DEFAULT 12,
    legal_terms TEXT,
    legal_privacy TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Migrações incrementais seguras para bancos já existentes
ALTER TABLE materials ADD COLUMN IF NOT EXISTS is_custom_edited BOOLEAN DEFAULT FALSE;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS stock_m2 NUMERIC(10,2) DEFAULT 20.00;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS min_stock_m2 NUMERIC(10,2) DEFAULT 4.00;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR(32) DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS timeline JSONB DEFAULT '[]'::jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fiscal_data JSONB;

ALTER TABLE wallet_transactions ADD COLUMN IF NOT EXISTS txid VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_tx_txid ON wallet_transactions(txid) WHERE txid IS NOT NULL;

ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS subtitle TEXT;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS hero_settings JSONB;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS items_per_row INT DEFAULT 4;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS items_per_page INT DEFAULT 12;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS lumen_daily_limit INT DEFAULT 30;

-- =============================================================================
-- INSERÇÕES BÁSICAS INICIAIS
-- =============================================================================

INSERT INTO users (id, name, email, phone, cnpj, role, status, tier)
VALUES ('admin-geovan', 'Geovan Calado (Admin Fábrica)', 'geovancalado@gmail.com', '(11) 98765-4321', '45.109.892/0001-99', 'admin', 'aprovado', 'Administrador')
ON CONFLICT DO NOTHING;

INSERT INTO materials (id, name, factory_cost_per_m2, wholesale_price_per_m2, suggested_price_per_m2, style, lead_time_days, description)
VALUES 
    ('mat-mdf-cru', 'MDF Cru', 35.00, 85.00, 180.00, 'madeira', 2, 'Econômico / Básico para uso interno com acabamento natural.'),
    ('mat-pvc-branco', 'PVC Expandido (Branco)', 55.00, 140.00, 290.00, 'prata', 2, 'Leve e resistente à umidade, ideal para letras e placas decorativas.'),
    ('mat-mdf-pvc-pintado', 'MDF ou PVC Pintado', 65.00, 160.00, 340.00, 'preto', 3, 'Personalizado com acabamento fosco ou brilhante e alta durabilidade.'),
    ('mat-acm', 'ACM (Alumínio Composto)', 85.00, 195.00, 390.00, 'prata', 3, 'Metálico e moderno, para fachadas, letreiros externos e painéis.'),
    ('mat-acrilico-luxo', 'Acrílico Premium (Luxo)', 130.00, 280.00, 590.00, 'dourado', 3, 'Corte a laser de alta precisão em acrílico cast nobre espelhado.')
ON CONFLICT (id) DO UPDATE SET
    factory_cost_per_m2 = EXCLUDED.factory_cost_per_m2,
    wholesale_price_per_m2 = EXCLUDED.wholesale_price_per_m2,
    suggested_price_per_m2 = EXCLUDED.suggested_price_per_m2;

-- =============================================================================
-- ÍNDICES DE ALTA PERFORMANCE
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_reseller_email ON orders(reseller_email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_name);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_reseller ON wallet_transactions(reseller_email);

-- =============================================================================
-- STORAGE BUCKETS (ARQUIVOS, ETIQUETAS E VETORES LASER)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('labels', 'labels', false, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg', 'text/plain']),
  ('vectors', 'vectors', false, 52428800, ARRAY['application/pdf', 'image/svg+xml', 'application/postscript', 'application/illustrator', 'image/x-dxf', 'application/octet-stream', 'application/zip']),
  ('product-images', 'product-images', true, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- =============================================================================
-- POLÍTICAS DE SEGURANÇA AVANÇADA: ROW LEVEL SECURITY (RLS)
-- =============================================================================

-- 1. HABILITAR RLS EM TODAS AS TABELAS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;

-- 2. FUNÇÕES AUXILIARES: VERIFICAM PAPEL NO BANCO (SEM E-MAIL HARDCODED)
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM users
        WHERE (id = auth.uid()::text OR LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', '')))
          AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_approved_reseller()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM users
        WHERE (id = auth.uid()::text OR LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', '')))
          AND (role = 'admin' OR (role = 'reseller' AND status = 'aprovado'))
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. POLÍTICAS PARA A TABELA: USERS
DROP POLICY IF EXISTS "users_read_policy" ON users;
CREATE POLICY "users_read_policy" ON users
    FOR SELECT
    USING (
        id = auth.uid()::text 
        OR email = (auth.jwt() ->> 'email')
        OR is_admin()
    );

DROP POLICY IF EXISTS "users_insert_policy" ON users;
CREATE POLICY "users_insert_policy" ON users
    FOR INSERT
    WITH CHECK (
        (id = auth.uid()::text AND role = 'reseller' AND COALESCE(wallet_balance, 0) = 0)
        OR is_admin()
    );

DROP POLICY IF EXISTS "users_update_policy" ON users;
CREATE POLICY "users_update_policy" ON users
    FOR UPDATE
    USING (
        id = auth.uid()::text 
        OR email = (auth.jwt() ->> 'email') 
        OR is_admin()
    )
    WITH CHECK (
        (id = auth.uid()::text AND role = 'reseller')
        OR is_admin()
    );

-- Proteger campos sensíveis (role, status, tier, discount_percent, wallet_balance) contra edição direta pelo cliente
CREATE OR REPLACE FUNCTION protect_user_sensitive_fields()
RETURNS TRIGGER AS $$
BEGIN
    IF current_setting('role', true) = 'service_role' OR is_admin() THEN
        RETURN NEW;
    END IF;
    NEW.role := OLD.role;
    NEW.status := OLD.status;
    NEW.tier := OLD.tier;
    NEW.discount_percent := OLD.discount_percent;
    NEW.wallet_balance := OLD.wallet_balance;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_protect_user_sensitive_fields ON users;
CREATE TRIGGER trg_protect_user_sensitive_fields
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION protect_user_sensitive_fields();

DROP POLICY IF EXISTS "users_delete_policy" ON users;
CREATE POLICY "users_delete_policy" ON users
    FOR DELETE
    USING (is_admin());

-- 4. POLÍTICAS PARA A TABELA: PRODUCTS
-- Base table restringe wholesale_price/price_per_m2 exclusivamente a revendedores APROVADOS ou admin.
-- Visitantes anônimos e contas não aprovadas consultam apenas a view segura products_public.
DROP POLICY IF EXISTS "products_select_policy" ON products;
CREATE POLICY "products_select_policy" ON products
    FOR SELECT
    TO authenticated
    USING ((status = 'approved' AND is_approved_reseller()) OR is_admin());

DROP POLICY IF EXISTS "products_insert_policy" ON products;
CREATE POLICY "products_insert_policy" ON products
    FOR INSERT
    TO authenticated
    WITH CHECK (
        is_admin()
        OR (is_approved_reseller() AND status = 'pending_approval')
    );

DROP POLICY IF EXISTS "products_admin_modify_policy" ON products;
CREATE POLICY "products_admin_modify_policy" ON products
    FOR ALL
    TO authenticated
    USING (is_admin());

-- View pública segura: oculta wholesale_price, price_per_m2 e wholesalePrice/wholesale_price das variações
CREATE OR REPLACE VIEW products_public AS
SELECT
    p.id,
    p.title,
    p.category_name,
    p.pricing_type,
    p.suggested_retail_price,
    p.factory_stock,
    p.suggested_price_per_m2,
    p.min_width,
    p.max_width,
    p.min_height,
    p.max_height,
    p.lead_time_days,
    p.description,
    p.image_url,
    p.ncm,
    p.ean,
    p.status,
    COALESCE((
        SELECT jsonb_agg(v - 'wholesalePrice' - 'wholesale_price')
        FROM jsonb_array_elements(COALESCE(p.variations, '[]'::jsonb)) AS v
    ), '[]'::jsonb) AS variations,
    p.images,
    p.dimensions,
    p.weight_kg,
    p.cest,
    p.measure_unit,
    p.cfop_same,
    p.cfop_diff,
    p.csosn,
    p.origin,
    p.shopee_id,
    p.created_at
FROM products p
WHERE p.status = 'approved';

GRANT SELECT ON products_public TO anon, authenticated;

-- 5. POLÍTICAS PARA A TABELA: ORDERS (PEDIDOS & EXPEDIÇÃO)
DROP POLICY IF EXISTS "orders_select_policy" ON orders;
CREATE POLICY "orders_select_policy" ON orders
    FOR SELECT
    USING (
        reseller_email = (auth.jwt() ->> 'email')
        OR user_id = auth.uid()::text
        OR is_admin()
        OR auth.role() = 'service_role'
    );

-- Criação de pedidos por revendedores acontece EXCLUSIVAMENTE via RPC transacional create_reseller_order
DROP POLICY IF EXISTS "orders_insert_policy" ON orders;
CREATE POLICY "orders_insert_policy" ON orders
    FOR INSERT
    WITH CHECK (
        is_admin()
        OR auth.role() = 'service_role'
    );

DROP POLICY IF EXISTS "orders_update_policy" ON orders;
CREATE POLICY "orders_update_policy" ON orders
    FOR UPDATE
    USING (is_admin() OR auth.role() = 'service_role');

DROP POLICY IF EXISTS "orders_delete_policy" ON orders;
CREATE POLICY "orders_delete_policy" ON orders
    FOR DELETE
    USING (is_admin());

-- 6. POLÍTICAS PARA: ORDER_ITEMS
DROP POLICY IF EXISTS "order_items_policy" ON order_items;
CREATE POLICY "order_items_policy" ON order_items
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM orders
            WHERE orders.id = order_items.order_id
            AND (
                orders.reseller_email = (auth.jwt() ->> 'email')
                OR orders.user_id = auth.uid()::text
                OR is_admin()
            )
        )
    );

-- 7. POLÍTICAS PARA: WALLET_TRANSACTIONS
DROP POLICY IF EXISTS "wallet_tx_select_policy" ON wallet_transactions;
CREATE POLICY "wallet_tx_select_policy" ON wallet_transactions
    FOR SELECT
    TO authenticated
    USING (
        reseller_email = COALESCE(auth.jwt() ->> 'email', '')
        OR user_id = auth.uid()::text
        OR is_admin()
    );

DROP POLICY IF EXISTS "wallet_tx_insert_policy" ON wallet_transactions;
CREATE POLICY "wallet_tx_insert_policy" ON wallet_transactions
    FOR INSERT
    TO authenticated
    WITH CHECK (is_admin());

-- Funções RPC Atômicas para Crédito (Webhook/Admin) e Débito (Checkout Carteira)
CREATE OR REPLACE FUNCTION credit_reseller_wallet(
    p_email TEXT,
    p_amount NUMERIC,
    p_description TEXT DEFAULT 'Recarga PIX',
    p_txid TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_user_id VARCHAR(64);
BEGIN
    IF NOT (current_setting('role', true) = 'service_role' OR is_admin()) THEN
        RAISE EXCEPTION 'Operação não autorizada';
    END IF;
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RETURN FALSE;
    END IF;
    IF p_txid IS NOT NULL AND EXISTS (SELECT 1 FROM wallet_transactions WHERE txid = p_txid) THEN
        RETURN TRUE;
    END IF;

    SELECT id INTO v_user_id FROM users WHERE LOWER(email) = LOWER(p_email) LIMIT 1;
    IF v_user_id IS NULL THEN
        RETURN FALSE;
    END IF;

    UPDATE users SET wallet_balance = COALESCE(wallet_balance, 0) + p_amount WHERE id = v_user_id;

    INSERT INTO wallet_transactions (id, user_id, reseller_email, txid, type, amount, description)
    VALUES ('WTX-' || EXTRACT(EPOCH FROM NOW())::BIGINT || '-' || SUBSTRING(MD5(RANDOM()::TEXT), 1, 6), v_user_id, LOWER(p_email), p_txid, 'credit', p_amount, p_description);

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION debit_reseller_wallet(
    p_order_id TEXT,
    p_amount NUMERIC,
    p_description TEXT DEFAULT 'Pagamento de Pedido'
)
RETURNS NUMERIC AS $$
DECLARE
    v_user_id VARCHAR(64);
    v_email TEXT;
    v_balance NUMERIC;
BEGIN
    IF NOT (current_setting('role', true) = 'service_role' OR is_admin()) THEN
        RAISE EXCEPTION 'Débito direto não permitido; utilize create_reseller_order.';
    END IF;
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'Valor inválido';
    END IF;

    SELECT id, email, COALESCE(wallet_balance, 0)
    INTO v_user_id, v_email, v_balance
    FROM users
    WHERE id = auth.uid()::text OR LOWER(email) = LOWER(auth.jwt() ->> 'email')
    LIMIT 1
    FOR UPDATE;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Perfil de revendedor não encontrado';
    END IF;
    IF v_balance < p_amount THEN
        RAISE EXCEPTION 'Saldo insuficiente na carteira';
    END IF;

    UPDATE users SET wallet_balance = v_balance - p_amount WHERE id = v_user_id;

    INSERT INTO wallet_transactions (id, user_id, reseller_email, type, amount, description, reference_order_id)
    VALUES ('WTX-' || EXTRACT(EPOCH FROM NOW())::BIGINT || '-' || SUBSTRING(MD5(RANDOM()::TEXT), 1, 6), v_user_id, LOWER(v_email), 'debit', p_amount, p_description, p_order_id);

    RETURN v_balance - p_amount;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. POLÍTICAS PARA: CATEGORIES & MATERIALS
DROP POLICY IF EXISTS "categories_select_policy" ON categories;
CREATE POLICY "categories_select_policy" ON categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "categories_admin_policy" ON categories;
CREATE POLICY "categories_admin_policy" ON categories FOR ALL USING (is_admin());

DROP POLICY IF EXISTS "materials_select_policy" ON materials;
-- Tabela base materials (contém factory_cost_per_m2): leitura EXCLUSIVA de admin!
CREATE POLICY "materials_select_policy" ON materials
    FOR SELECT
    TO authenticated
    USING (is_admin());
DROP POLICY IF EXISTS "materials_admin_policy" ON materials;
CREATE POLICY "materials_admin_policy" ON materials FOR ALL USING (is_admin());

-- View pública de materiais: omite factory_cost_per_m2, wholesale_price_per_m2 e estoque interno
CREATE OR REPLACE VIEW materials_public AS
SELECT
    id,
    name,
    suggested_price_per_m2,
    style,
    lead_time_days,
    description,
    is_custom_edited,
    created_at
FROM materials;

GRANT SELECT ON materials_public TO anon, authenticated;

-- View para revendedor aprovado (sem factory_cost_per_m2 e sem estoque interno)
CREATE OR REPLACE VIEW materials_reseller AS
SELECT
    id,
    name,
    wholesale_price_per_m2,
    suggested_price_per_m2,
    style,
    lead_time_days,
    description,
    is_custom_edited,
    created_at
FROM materials
WHERE is_approved_reseller() OR is_admin();

GRANT SELECT ON materials_reseller TO authenticated;

-- 9. POLÍTICAS PARA: COMPANY_SETTINGS
DROP POLICY IF EXISTS "company_settings_select_policy" ON company_settings;
CREATE POLICY "company_settings_select_policy" ON company_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "company_settings_admin_policy" ON company_settings;
CREATE POLICY "company_settings_admin_policy" ON company_settings FOR ALL USING (is_admin());

-- 10. RPC TRANSAÇÃO DE PEDIDO (RECÁLCULO NO SERVIDOR + DÉBITO ATÔMICO)
CREATE OR REPLACE FUNCTION create_reseller_order(
    p_items JSONB,
    p_dispatch_mode TEXT DEFAULT 'marketplace_label',
    p_marketplace TEXT DEFAULT NULL,
    p_label_pdf_url TEXT DEFAULT NULL,
    p_vector_file_url TEXT DEFAULT NULL,
    p_customer_name TEXT DEFAULT 'Cliente Final',
    p_customer_cpf TEXT DEFAULT NULL,
    p_customer_address TEXT DEFAULT 'Endereço conforme etiqueta',
    p_customer_city TEXT DEFAULT 'São Paulo',
    p_customer_state TEXT DEFAULT 'SP',
    p_customer_zip TEXT DEFAULT '01000-000',
    p_shipping_total NUMERIC DEFAULT 0,
    p_payment_method TEXT DEFAULT 'wallet',
    p_fiscal_data JSONB DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_user users%ROWTYPE;
    v_item JSONB;
    v_prod products%ROWTYPE;
    v_mat_wholesale NUMERIC;
    v_qty INT;
    v_pricing_type TEXT;
    v_prod_id TEXT;
    v_var_id TEXT;
    v_finish TEXT;
    v_width_cm NUMERIC;
    v_height_cm NUMERIC;
    v_m2 NUMERIC;
    v_unit_wholesale NUMERIC;
    v_suggested_retail NUMERIC;
    v_discount_pct NUMERIC;
    v_wholesale_total NUMERIC := 0;
    v_shipping NUMERIC;
    v_base_total NUMERIC;
    v_mp_fee NUMERIC := 0;
    v_total NUMERIC;
    v_is_wallet BOOLEAN;
    v_is_mp BOOLEAN;
    v_new_balance NUMERIC;
    v_order_id VARCHAR(64);
    v_payment_status VARCHAR(32);
    v_order_status VARCHAR(64);
    v_paid_at TIMESTAMPTZ;
    v_timeline JSONB;
    v_normalized_items JSONB := '[]'::jsonb;
    v_order orders%ROWTYPE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Usuário não autenticado';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Carrinho vazio ou inválido';
    END IF;

    SELECT * INTO v_user
    FROM users
    WHERE id = auth.uid()::text OR LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    LIMIT 1
    FOR UPDATE;

    IF v_user.id IS NULL THEN
        RAISE EXCEPTION 'Perfil de revendedor não encontrado';
    END IF;

    IF COALESCE(v_user.status, '') <> 'aprovado' AND COALESCE(v_user.role, '') <> 'admin' THEN
        RAISE EXCEPTION 'Cadastro de revendedor aguardando aprovação';
    END IF;

    v_discount_pct := LEAST(GREATEST(COALESCE(v_user.discount_percent, 0), 0), 50);

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_prod_id := NULLIF(TRIM(COALESCE(v_item ->> 'productId', v_item ->> 'id', '')), '');
        v_qty := GREATEST(1, COALESCE((v_item ->> 'quantity')::INT, 1));
        v_pricing_type := COALESCE(v_item ->> 'pricingType', 'fixed');
        v_var_id := NULLIF(TRIM(COALESCE(v_item ->> 'variationId', '')), '');
        v_finish := NULLIF(TRIM(COALESCE(v_item ->> 'finishOption', '')), '');
        v_unit_wholesale := NULL;
        v_suggested_retail := 0;
        v_prod := NULL;

        IF v_prod_id IS NOT NULL THEN
            SELECT * INTO v_prod
            FROM products
            WHERE id = v_prod_id AND (status = 'approved' OR COALESCE(v_user.role, '') = 'admin')
            LIMIT 1;
        END IF;

        IF v_pricing_type = 'custom_m2' THEN
            v_width_cm := COALESCE((v_item ->> 'widthCm')::NUMERIC, 0);
            v_height_cm := COALESCE((v_item ->> 'heightCm')::NUMERIC, 0);
            IF v_width_cm <= 0 OR v_height_cm <= 0 THEN
                RAISE EXCEPTION 'Dimensões sob medida inválidas';
            END IF;
            v_m2 := ROUND(((v_width_cm * v_height_cm) / 10000.0)::NUMERIC, 4);

            SELECT wholesale_price_per_m2 INTO v_mat_wholesale
            FROM materials
            WHERE id = COALESCE(v_item ->> 'materialId', '')
            LIMIT 1;

            IF v_mat_wholesale IS NOT NULL AND v_mat_wholesale > 0 THEN
                v_unit_wholesale := ROUND((v_m2 * v_mat_wholesale)::NUMERIC, 2);
            ELSIF v_prod.id IS NOT NULL AND COALESCE(v_prod.price_per_m2, 0) > 0 THEN
                v_unit_wholesale := ROUND((v_m2 * v_prod.price_per_m2)::NUMERIC, 2);
            ELSE
                RAISE EXCEPTION 'Material ou produto sob medida não encontrado';
            END IF;
            v_suggested_retail := ROUND((v_unit_wholesale * 1.8)::NUMERIC, 2);
        ELSE
            IF v_prod.id IS NULL THEN
                RAISE EXCEPTION 'Produto não encontrado ou não aprovado: %', COALESCE(v_prod_id, 'desconhecido');
            END IF;

            IF v_var_id IS NOT NULL OR v_finish IS NOT NULL THEN
                SELECT (var_elem ->> 'wholesalePrice')::NUMERIC
                INTO v_unit_wholesale
                FROM jsonb_array_elements(COALESCE(v_prod.variations, '[]'::jsonb)) AS var_elem
                WHERE (v_var_id IS NOT NULL AND var_elem ->> 'id' = v_var_id)
                   OR (v_finish IS NOT NULL AND var_elem ->> 'name' = v_finish)
                LIMIT 1;
            END IF;

            IF v_unit_wholesale IS NULL OR v_unit_wholesale <= 0 THEN
                v_unit_wholesale := COALESCE(v_prod.wholesale_price, 0);
            END IF;
            v_suggested_retail := COALESCE(v_prod.suggested_retail_price, ROUND((v_unit_wholesale * 1.8)::NUMERIC, 2));
        END IF;

        IF v_unit_wholesale IS NULL OR v_unit_wholesale <= 0 THEN
            RAISE EXCEPTION 'Preço de atacado inválido para item %', COALESCE(v_prod.title, v_prod_id);
        END IF;

        IF v_discount_pct > 0 THEN
            v_unit_wholesale := ROUND((v_unit_wholesale * (1 - v_discount_pct / 100.0))::NUMERIC, 2);
        END IF;

        v_wholesale_total := ROUND((v_wholesale_total + (v_unit_wholesale * v_qty))::NUMERIC, 2);

        v_normalized_items := v_normalized_items || jsonb_build_array(
            v_item || jsonb_build_object(
                'productId', COALESCE(v_prod.id, v_prod_id),
                'title', COALESCE(v_prod.title, v_item ->> 'title', 'Produto Personalizado'),
                'quantity', v_qty,
                'pricingType', v_pricing_type,
                'unitWholesalePrice', v_unit_wholesale,
                'wholesalePrice', v_unit_wholesale,
                'suggestedRetailPrice', v_suggested_retail
            )
        );
    END LOOP;

    v_shipping := CASE
        WHEN LOWER(COALESCE(p_dispatch_mode, 'marketplace_label')) = 'marketplace_label' THEN 0
        ELSE GREATEST(0, ROUND(COALESCE(p_shipping_total, 0)::NUMERIC, 2))
    END;
    v_base_total := ROUND((v_wholesale_total + v_shipping)::NUMERIC, 2);
    v_is_wallet := LOWER(COALESCE(p_payment_method, '')) LIKE '%wallet%' OR LOWER(COALESCE(p_payment_method, '')) LIKE '%carteira%';
    v_is_mp := LOWER(COALESCE(p_payment_method, '')) LIKE '%mercado pago%' OR LOWER(COALESCE(p_payment_method, '')) = 'mercadopago';
    v_mp_fee := CASE WHEN v_is_mp THEN ROUND((v_base_total * 0.05)::NUMERIC, 2) ELSE 0 END;
    v_total := ROUND((v_base_total + v_mp_fee)::NUMERIC, 2);

    v_order_id := 'ORD-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8));

    IF v_is_wallet THEN
        IF COALESCE(v_user.wallet_balance, 0) < v_total THEN
            RAISE EXCEPTION 'Saldo insuficiente na carteira';
        END IF;
        v_new_balance := ROUND((COALESCE(v_user.wallet_balance, 0) - v_total)::NUMERIC, 2);
        UPDATE users
        SET wallet_balance = v_new_balance,
            total_orders = COALESCE(total_orders, 0) + 1,
            total_spent = COALESCE(total_spent, 0) + v_total
        WHERE id = v_user.id;

        INSERT INTO wallet_transactions (id, user_id, reseller_email, type, amount, description, reference_order_id)
        VALUES (
            'WTX-' || EXTRACT(EPOCH FROM NOW())::BIGINT || '-' || SUBSTRING(MD5(RANDOM()::TEXT), 1, 6),
            v_user.id,
            LOWER(v_user.email),
            'debit',
            v_total,
            'Débito Pedido ' || v_order_id || COALESCE(' (' || p_marketplace || ')', ''),
            v_order_id
        );

        v_payment_status := 'paid';
        v_order_status := 'pagamento_confirmado';
        v_paid_at := NOW();
        v_timeline := jsonb_build_array(
            jsonb_build_object(
                'stage', 'pagamento_confirmado',
                'label', '1. Pagamento Confirmado',
                'timestamp', NOW(),
                'note', 'Saldo debitado atomicamente na carteira pré-paga.'
            )
        );
    ELSE
        v_new_balance := COALESCE(v_user.wallet_balance, 0);
        v_payment_status := CASE WHEN v_is_mp THEN 'pending' ELSE 'pending' END;
        v_order_status := 'aguardando_impressao';
        v_paid_at := NULL;
        v_timeline := jsonb_build_array(
            jsonb_build_object(
                'stage', 'pagamento_confirmado',
                'label', '1. Pedido Registrado',
                'timestamp', NOW(),
                'note', 'Aguardando confirmação/compensação financeira na fábrica.'
            )
        );
    END IF;

    INSERT INTO orders (
        id, user_id, reseller_name, reseller_email, dispatch_mode, marketplace,
        label_pdf_url, vector_file_url, customer_name, customer_cpf,
        customer_address, customer_city, customer_state, customer_zip,
        wholesale_total, shipping_total, total, status, payment_method,
        payment_status, paid_at, mercado_pago_fee, items, timeline, fiscal_data, notes
    )
    VALUES (
        v_order_id, v_user.id, v_user.name, LOWER(v_user.email),
        COALESCE(NULLIF(TRIM(p_dispatch_mode), ''), 'marketplace_label'),
        p_marketplace, p_label_pdf_url, p_vector_file_url,
        COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Cliente Final'),
        p_customer_cpf,
        COALESCE(NULLIF(TRIM(p_customer_address), ''), 'Endereço'),
        COALESCE(NULLIF(TRIM(p_customer_city), ''), 'São Paulo'),
        COALESCE(NULLIF(TRIM(p_customer_state), ''), 'SP'),
        COALESCE(NULLIF(TRIM(p_customer_zip), ''), '01000-000'),
        v_wholesale_total, v_shipping, v_total, v_order_status,
        COALESCE(NULLIF(TRIM(p_payment_method), ''), 'pix'),
        v_payment_status, v_paid_at, v_mp_fee, v_normalized_items,
        v_timeline, p_fiscal_data, p_notes
    )
    RETURNING * INTO v_order;

    RETURN jsonb_build_object(
        'order', row_to_json(v_order)::jsonb,
        'walletBalance', v_new_balance
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION create_reseller_order TO authenticated;

-- 11. RPC PÚBLICO DE RASTREAMENTO (SEM EXPOR DADOS PESSOAIS / PII)
CREATE OR REPLACE FUNCTION track_order_public(p_code TEXT)
RETURNS TABLE (
    id VARCHAR(64),
    status VARCHAR(64),
    tracking_code VARCHAR(64),
    marketplace VARCHAR(64),
    dispatch_mode VARCHAR(64),
    created_at TIMESTAMPTZ,
    timeline JSONB
) AS $$
DECLARE
    v_clean TEXT;
BEGIN
    v_clean := UPPER(TRIM(COALESCE(p_code, '')));
    IF LENGTH(v_clean) < 3 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        o.id,
        o.status,
        o.tracking_code,
        o.marketplace,
        o.dispatch_mode,
        o.created_at,
        o.timeline
    FROM orders o
    WHERE UPPER(TRIM(o.id)) = v_clean
       OR UPPER(TRIM(COALESCE(o.tracking_code, ''))) = v_clean
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION track_order_public(TEXT) TO anon, authenticated;

-- 12. POLÍTICAS PARA STORAGE DE OBJETOS (LABELS E VECTORS PRIVADOS POR USUÁRIO/ADMIN)
DROP POLICY IF EXISTS "Public Access SMD Drop" ON storage.objects;
DROP POLICY IF EXISTS "Allow Uploads SMD Drop" ON storage.objects;

DROP POLICY IF EXISTS "product_images_public_select" ON storage.objects;
CREATE POLICY "product_images_public_select" ON storage.objects
    FOR SELECT TO public USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "product_images_admin_write" ON storage.objects;
CREATE POLICY "product_images_admin_write" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images' AND is_admin());

DROP POLICY IF EXISTS "product_images_admin_delete" ON storage.objects;
CREATE POLICY "product_images_admin_delete" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'product-images' AND is_admin());

DROP POLICY IF EXISTS "private_docs_owner_select" ON storage.objects;
CREATE POLICY "private_docs_owner_select" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id IN ('labels', 'vectors')
        AND ((storage.foldername(name))[1] = auth.uid()::text OR is_admin())
    );

DROP POLICY IF EXISTS "private_docs_owner_insert" ON storage.objects;
CREATE POLICY "private_docs_owner_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id IN ('labels', 'vectors')
        AND (is_approved_reseller() OR is_admin())
        AND ((storage.foldername(name))[1] = auth.uid()::text OR is_admin())
    );

DROP POLICY IF EXISTS "private_docs_owner_delete" ON storage.objects;
CREATE POLICY "private_docs_owner_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id IN ('labels', 'vectors')
        AND ((storage.foldername(name))[1] = auth.uid()::text OR is_admin())
    );

-- 13. AUDITORIA & CACHE DE CONVERSAS DO AGENTE LUMEN IA
CREATE TABLE IF NOT EXISTS lumen_conversations (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    user_email VARCHAR(255),
    session_key VARCHAR(128),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    intent VARCHAR(64) DEFAULT 'general',
    product_ids JSONB DEFAULT '[]'::jsonb,
    answer_source VARCHAR(32) DEFAULT 'deterministic',
    handoff_triggered BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lumen_conv_user_created ON lumen_conversations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lumen_conv_session_created ON lumen_conversations(session_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lumen_conv_created ON lumen_conversations(created_at DESC);

ALTER TABLE lumen_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lumen_conv_admin_select" ON lumen_conversations;
CREATE POLICY "lumen_conv_admin_select" ON lumen_conversations
    FOR SELECT TO authenticated
    USING (is_admin());

DROP POLICY IF EXISTS "lumen_conv_self_insert" ON lumen_conversations;
CREATE POLICY "lumen_conv_self_insert" ON lumen_conversations
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid()::text OR is_admin());
