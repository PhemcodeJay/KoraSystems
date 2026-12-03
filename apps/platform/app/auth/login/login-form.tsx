"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  // Start with a non-admin demo email; account picker will override it.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Demo@1234");

  return (
    <form className="max-w-md space-y-6">
      <div>
        <label className="block text-sm font-medium text-ink-700">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block w-full rounded-md border border-ink-200 px-3 py-2 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-brand-500 sm:text-sm"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-ink-700">Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 block w-full rounded-md border border-ink-200 px-3 py-2 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-brand-500 sm:text-sm"
          required
        />
      </div>
      <button type="submit" className="w-full rounded-md px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700">
        Sign In
      </button>
    </form>
  );
}