import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useLeadQStore } from '../../store/useLeadQStore';
import type { User } from '../../types';

interface LoginFormProps {
  onSwitchToSignup: (email?: string) => void;
}

interface LoginResponse {
  access_token?: string;
  user: User & { access_token?: string };
}

export function LoginForm({ onSwitchToSignup }: LoginFormProps) {
  const setAuth = useLeadQStore((s) => s.setAuth);

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data } = await api.post<LoginResponse>('/api/v1/auth/login', {
        email,
        password,
        device_type: 'web',
      });
      // Token may be top-level or nested inside user
      const token = data.access_token ?? data.user?.access_token;
      if (!token) throw new Error('Authentication succeeded but no token was returned.');
      setAuth(token, data.user);
    } catch (err) {
      const msg = (err as Error).message;
      // "Account not found" → backend explicitly says the user doesn't exist → send to signup
      const isNotFound = msg.toLowerCase().includes('account not found') ||
        msg.toLowerCase().includes('sign up') ||
        msg.toLowerCase().includes('please sign up');
      if (isNotFound) {
        onSwitchToSignup(email);
        return;
      }
      // All other errors (wrong password, rate limit, server error) → show in-form
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-8">
      <div className="mb-6 text-center">
        <span className="text-2xl font-bold text-green-400">LeadQ</span>
        <p className="mt-1 text-sm text-gray-400">Sign in to continue</p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-xs space-y-3">
        <div>
          <label className="mb-1 block text-xs text-gray-400">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            placeholder="you@example.com"
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-gray-400">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="••••••••"
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
          />
        </div>

        {error && (
          <p className="rounded-lg bg-red-900/40 px-3 py-2 text-xs text-red-400">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="text-center text-xs text-gray-500">
          No account?{' '}
          <button
            type="button"
            onClick={() => onSwitchToSignup(email)}
            className="text-green-400 hover:underline"
          >
            Sign up
          </button>
        </p>
      </form>
    </div>
  );
}
