import { describe, it, expect, vi } from 'vitest';
import { applyCors, requireSupabaseUser } from '../auth.js';

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    body: null,
    setHeader(k, v) {
      headers[k] = v;
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(data) {
      res.body = data;
      return res;
    },
  };
  return { res, headers };
}

describe('Serverless Auth & CORS Guard', () => {
  it('sets allowed origin instead of wildcard when origin is whitelisted', () => {
    const { res, headers } = createMockRes();
    applyCors({ headers: { origin: 'https://smd-drop.vercel.app' } }, res);
    expect(headers['Access-Control-Allow-Origin']).toBe('https://smd-drop.vercel.app');
    expect(headers['Access-Control-Allow-Origin']).not.toBe('*');
  });

  it('does not echo untrusted origins in Access-Control-Allow-Origin', () => {
    const { res, headers } = createMockRes();
    applyCors({ headers: { origin: 'https://evil-site.example' } }, res);
    expect(headers['Access-Control-Allow-Origin']).toBeUndefined();
  });

  it('rejects requests without Authorization Bearer token with 401', async () => {
    const { res } = createMockRes();
    const result = await requireSupabaseUser({ headers: {} }, res);
    expect(result).toBeNull();
    expect(res.statusCode).toBe(401);
  });

  it('rejects requests with invalid JWT against Supabase Auth', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-test-key';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Invalid JWT' }),
    });

    const { res } = createMockRes();
    const result = await requireSupabaseUser(
      { headers: { authorization: 'Bearer bad.jwt.token' } },
      res
    );

    expect(result).toBeNull();
    expect(res.statusCode).toBe(401);
    fetchSpy.mockRestore();
  });
});
