import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useLeadQStore } from '../../store/useLeadQStore';
import type { User } from '../../types';

interface SignupFormProps {
  initialEmail?: string;
  onSwitchToLogin: () => void;
}

interface SignupResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export function SignupForm({ initialEmail = '', onSwitchToLogin }: SignupFormProps) {
  const setAuth = useLeadQStore((s) => s.setAuth);

  const [firstName, setFirstName] = useState('');
  const [email, setEmail]         = useState(initialEmail);
  const [password, setPassword]   = useState('');
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data } = await api.post<SignupResponse>('/api/v1/auth/signup', {
        email,
        password,
        first_name: firstName,
        device_type: 'web',
      });
      setAuth(data.access_token, data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-8">
      <div className="mb-6 text-center">
        <span className="text-2xl font-bold text-green-400">LeadQ</span>
        <p className="mt-1 text-sm text-gray-400">Create your account</p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-xs space-y-3">
        <div>
          <label className="mb-1 block text-xs text-gray-400">First Name</label>
          <input
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
            autoFocus
            placeholder="Your name"
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-gray-400">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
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
            minLength={8}
            placeholder="At least 8 characters"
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
          {loading ? 'Creating account…' : 'Create account'}
        </button>

        <p className="text-center text-xs text-gray-500">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="text-green-400 hover:underline"
          >
            Sign in
          </button>
        </p>
      </form>
    </div>
  );
}
