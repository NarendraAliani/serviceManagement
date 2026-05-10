"use client";

import { useState } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tenantId, setTenantId] = useState("");

  return (
    <form className="space-y-3">
      <label className="block space-y-1">
        <div className="text-sm">Tenant ID (UUID)</div>
        <input
          className="w-full rounded-md border px-3 py-2"
          value={tenantId}
          onChange={(e) => setTenantId(e.target.value)}
          placeholder="x-tenant-id header value"
        />
      </label>
      <label className="block space-y-1">
        <div className="text-sm">Email</div>
        <input
          className="w-full rounded-md border px-3 py-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          inputMode="email"
          autoComplete="email"
        />
      </label>
      <label className="block space-y-1">
        <div className="text-sm">Password</div>
        <input
          className="w-full rounded-md border px-3 py-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          autoComplete="current-password"
        />
      </label>
      <button
        className="w-full rounded-md bg-primary px-4 py-2 text-primary-foreground"
        type="button"
        onClick={() => {
          // UI-only stub. Next step: server action that calls API login and stores access token securely.
          alert("Wire-up pending: call /v1/identity/login with x-tenant-id and set cookies.");
        }}
      >
        Sign in
      </button>
      <p className="text-xs text-muted-foreground">
        Phase-2 UI scaffold only. API wiring comes next.
      </p>
    </form>
  );
}

