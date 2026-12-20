"use client";

import { FormEvent, useState } from "react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível entrar.");
      window.location.assign("/");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#F4F6F9", padding: 16 }}>
      <form onSubmit={submit} style={{ width: "min(420px, 100%)", background: "#FFFFFF", border: "1px solid #D8DDE8", borderRadius: 12, padding: 24, color: "#2D3277" }}>
        <h1 style={{ marginTop: 0 }}>Acesso administrativo</h1>
        <p style={{ color: "#4B556B" }}>Mercado Deals AI</p>
        <label style={{ display: "block", fontSize: 12 }}>
          Senha
          <input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} style={{ display: "block", width: "100%", marginTop: 8, padding: 12, border: "1px solid #D8DDE8", borderRadius: 8 }} />
        </label>
        {error && <p role="alert" style={{ color: "#8A1C13", fontSize: 12 }}>{error}</p>}
        <button type="submit" disabled={loading} style={{ width: "100%", marginTop: 16, padding: 12, border: 0, borderRadius: 8, background: "#FFE600", color: "#2D3277", fontWeight: 700 }}>
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}
