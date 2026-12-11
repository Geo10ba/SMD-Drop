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
      const { data, error } = await client
        .from('products')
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
      const { data, error } = await client
        .from('materials')
        .select('*')
        .order('name', { ascending: true });

      if (!error && data && data.length > 0) return data;
    }
    return null;
  },

  // --- PEDIDOS & EXPEDIÇÃO ---
  async submitOrder(orderData) {
    const client = getSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from('orders')
        .insert([orderData])
        .select();

      if (error) throw error;
      return { success: true, orderId: data[0].id };
    }
    return { success: true, orderId: 'ORD-' + Date.now() };
  }
};
