import { getSupabaseClient, signInWithSupabase, signUpWithSupabase } from '../lib/supabase';

export const apiService = {
  // --- USUÁRIOS & AUTENTICAÇÃO ---
  async loginUser(email, password) {
    if (!email || !password) {
      throw new Error('E-mail e senha são obrigatórios.');
    }
    const res = await signInWithSupabase({ email, password });
    if (!res.success || !res.user) {
      throw new Error(res.error || 'E-mail ou senha inválidos.');
    }
    return res.user;
  },

  async registerUser(userData) {
    const res = await signUpWithSupabase({
      email: userData.email,
      password: userData.password,
      metadata: {
        storeName: userData.name || userData.storeName,
        phone: userData.phone,
        cnpj: userData.cnpj
      }
    });
    if (!res.success) {
      throw new Error(res.error || 'Falha ao registrar usuário.');
    }
    return res.user;
  },

  // --- CATÁLOGO & PRODUTOS ---
  async fetchProducts() {
    const client = getSupabaseClient();
    if (client) {
      const { data: { session } } = await client.auth.getSession();
      const source = session?.user ? 'products' : 'products_public';
      const { data, error } = await client
        .from(source)
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) return data;
    }
    return null;
  },

  // --- MATÉRIAS-PRIMAS DA FÁBRICA ---
  async fetchMaterials() {
    const client = getSupabaseClient();
    if (client) {
      const { data: { session } } = await client.auth.getSession();
      const source = session?.user ? 'materials_reseller' : 'materials_public';
      const { data, error } = await client
        .from(source)
        .select('*')
        .order('name', { ascending: true });

      if (!error && data && data.length > 0) return data;
    }
    return null;
  },

  // --- PEDIDOS & EXPEDIÇÃO (transacional via RPC no servidor) ---
  async submitOrder(orderData) {
    const client = getSupabaseClient();
    if (client) {
      const { data, error } = await client.rpc('create_reseller_order', {
        p_items: orderData.items || [],
        p_dispatch_mode: orderData.dispatchMode || 'marketplace_label',
        p_marketplace: orderData.marketplace || null,
        p_label_pdf_url: orderData.labelPdf || null,
        p_vector_file_url: orderData.vectorFileUrl || null,
        p_shipping_total: Number(orderData.shippingTotal) || 0,
        p_payment_method: orderData.paymentMethod || 'pix',
        p_fiscal_data: orderData.fiscalData || null,
        p_notes: orderData.notes || null
      });

      if (error) throw error;
      return { success: true, orderId: data?.order?.id };
    }
    throw new Error('Supabase não configurado para criar pedidos.');
  }
};
