'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { cookieUtils } from '@/lib/cookieUtils';
import Loading from '../components/Loading';

import {
  Mail,
  CheckCircle,
  AlertTriangle,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";

const InputIcon = ({ icon: Icon, position = "left", className = "" }) => (
  <Icon
    size={20}
    className={`absolute top-1/2 -translate-y-1/2 text-zinc-500 ${
      position === "left" ? "left-3" : "right-3"
    } ${className}`}
  />
);

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('');
    setLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });

      const text = await res.text();
      const data = JSON.parse(text);

      if (!res.ok) {
        setStatus(`❌ ${data.error || 'Login failed.'}`);
        setLoading(false);
      } else {
        cookieUtils.setToken(data.token);
        cookieUtils.setUser(data.user);
        // setStatus('✅ Login successful! Redirecting...');
        setTimeout(() => router.push('/chatbot'), 1200);
      }
    } catch (err) {
      console.error(err);
      setStatus('❌ Network error. Check connection or server URL.');
      setLoading(false);
    }
  };

  return (
    <>
      {/* 🔵 Fullscreen Loading Overlay */}
      {loading && <Loading />}

      <main className="flex items-center justify-center min-h-screen bg-[#0f0f0f] text-zinc-100 p-4">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="fixed inset-0 w-full h-full object-cover z-10"
        >
          <source src="/taliobk.avif" type="video/mp4" />
        </video>

        <div className="fixed inset-0 bg-black opacity-50 z-20"></div>

        <div className="flex flex-col items-center gap-4 z-30">
          <div className="bg-zinc-900/90 backdrop-blur-md rounded-xl shadow-2xl border border-zinc-800 p-8 w-full max-w-md">
            <h2 className="text-2xl font-semibold mb-6 text-center text-blue-500">
              Sign in to your account
            </h2>

            <form onSubmit={handleLogin} className="space-y-5">
              {/* Email */}
              <div className="relative">
                <InputIcon icon={Mail} />
                <input
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-zinc-800/50 border border-zinc-700 p-3 pl-10 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              {/* Password */}
              <div className="relative">
                <InputIcon icon={Lock} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-zinc-800/50 border border-zinc-700 p-3 pl-10 pr-10 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-3 text-zinc-500 hover:text-blue-500"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
              >
                Sign In
              </button>
            </form>

            {status && (
              <div
                className={`mt-6 p-3 rounded-lg flex items-center gap-2 ${
                  status.startsWith("✅")
                    ? "bg-blue-900/50 text-blue-300"
                    : "bg-red-900/50 text-red-300"
                }`}
              >
                {status.startsWith("✅") ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
                <p className="text-sm">{status}</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
