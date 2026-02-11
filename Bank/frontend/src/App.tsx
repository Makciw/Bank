import React, { useEffect, useState } from "react";
import { HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { api, clearToken, getToken, setToken } from "./api";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Clients from "./pages/Clients";
import Reports from "./pages/Reports";
import Users from "./pages/Users";
import Audit from "./pages/Audit";
import ClientProfile from "./pages/ClientProfile";
import { ErrorProvider, useError } from "./ErrorContext";
import ErrorBoundary from "./ErrorBoundary";

type Me = { id: number; username: string; role: string };

function Layout({ me, onLogout }: { me: Me; onLogout: () => Promise<void> }) {
  const nav = [
    { to: "/", label: "Главная", adminOnly: false },
    { to: "/clients", label: "Клиенты", adminOnly: false },
    { to: "/reports", label: "Отчёты", adminOnly: false },
    { to: "/users", label: "Пользователи", adminOnly: true },
    { to: "/audit", label: "Журнал", adminOnly: true },
  ].filter((x) => !x.adminOnly || me.role === "admin" || me.role === "superadmin");

  const loc = useLocation();

  return (
    <div style={{ fontFamily: "system-ui", minHeight: "100vh" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: 16 }}>
        <header
          style={{
            display: "flex",
            gap: 12,
            alignItems: "center",
            justifyContent: "space-between",
            padding: 14,
            borderRadius: 16,
            background: "rgba(255,255,255,0.9)",
            border: "1px solid #eaeaf2",
            boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
            position: "sticky",
            top: 12,
            backdropFilter: "blur(8px)",
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: "linear-gradient(135deg, #e0e7ff, #fff)",
                border: "1px solid #e6e6ef",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
              }}
            >
              SB
            </div>
            <div>
              <div style={{ fontWeight: 800, lineHeight: 1.1 }}>Sberbank • Клиентская база</div>
              <div style={{ fontSize: 12, color: "#475569" }}>Создание и обработка персональных данных клиентов</div>
            </div>
          </div>

          <nav style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {nav.map((r) => {
              const active = loc.pathname === r.to;
              return (
                <Link
                  key={r.to}
                  to={r.to}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    textDecoration: "none",
                    background: active ? "white" : "transparent",
                    border: active ? "1px solid #e6e6ef" : "1px solid transparent",
                    boxShadow: active ? "0 6px 18px rgba(15, 23, 42, 0.06)" : "none",
                  }}
                >
                  {r.label}
                </Link>
              );
            })}
          </nav>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{ fontSize: 12, color: "#334155", textAlign: "right" }}>
              <div>
                Вы: <b>{me.username}</b>
              </div>
              <div style={{ opacity: 0.8 }}>роль: {me.role}</div>
            </div>
            <button
              onClick={() => void onLogout()}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid #e6e6ef",
                background: "white",
                cursor: "pointer",
              }}
            >
              Выйти
            </button>
          </div>
        </header>

        <main style={{ marginTop: 16 }}>
          <Routes>
            <Route path="/" element={<Dashboard me={me} />} />
            <Route path="/clients" element={<Clients me={me} />} />
            <Route path="/clients/:accountNo" element={<ClientProfile me={me} />} />
            <Route path="/reports" element={<Reports me={me} />} />
            <Route path="/audit" element={(me.role === "admin" || me.role === "superadmin") ? <Audit /> : <Navigate to="/" replace />} />
            <Route path="/users" element={(me.role === "admin" || me.role === "superadmin") ? <Users me={me} /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function AppInner() {
  const { setError } = useError();
  const [me, setMe] = useState<Me | null>(null);

  async function loadMe() {
    try {
      if (!getToken()) {
        setMe(null);
        return;
      }
      const m = await api.me();
      setMe(m);
    } catch (e: any) {
      clearToken();
      setMe(null);
      setError(e.message || "Auth error");
    }
  }

  useEffect(() => {
    loadMe();
  }, []);

  if (!me) {
    return (
      <Login
        onLogin={async (u, p) => {
          const r = await api.login(u, p);
          setToken(r.token);
          await loadMe();
        }}
        onRegister={async (u, p) => {
          await api.register(u, p);
          const r = await api.login(u, p);
          setToken(r.token);
          await loadMe();
        }}
      />
    );
  }

  return (
    <HashRouter>
      <Layout
        me={me}
        onLogout={async () => {
          try {
            await api.logout();
          } catch {}
          clearToken();
          setMe(null);
        }}
      />
    </HashRouter>
  );
}

export default function App() {
  return (
    <ErrorProvider>
      <ErrorBoundary>
        <AppInner />
      </ErrorBoundary>
    </ErrorProvider>
  );
}