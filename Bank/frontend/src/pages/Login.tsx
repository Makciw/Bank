import React, { useMemo, useState } from "react";

function validatePassword(p: string): string {
  if (!/^[A-Za-z0-9]{8,16}$/.test(p)) {
    return "Пароль должен быть 8–16 символов и содержать только буквы и цифры.";
  }
  return "";
}

function validateUsername(u: string): string {
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(u)) {
    return "Логин должен быть 3–32 символа и содержать только буквы/цифры/._-";
  }
  return "";
}

export default function Login({
  onLogin,
  onRegister,
  error,
}: {
  onLogin: (u: string, p: string) => Promise<void>;
  onRegister: (u: string, p: string) => Promise<void>;
  error?: string;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [localErr, setLocalErr] = useState("");

  const usernameErr = useMemo(() => validateUsername(username), [username]);
  const passwordErr = useMemo(() => validatePassword(password), [password]);

  const disabled = loading || !!usernameErr || !!passwordErr;

  return (
    <div style={{ fontFamily: "system-ui", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 420, border: "1px solid #ddd", borderRadius: 12, padding: 16 }}>
        <h3 style={{ marginTop: 0 }}>{mode === "login" ? "Вход" : "Регистрация"}</h3>

        <label style={{ display: "block", marginBottom: 10 }}>
          Логин
          <input maxLength={32} value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: "100%", padding: 8, marginTop: 4 }} />
          {usernameErr && <div style={{ color: "crimson", fontSize: 12 }}>{usernameErr}</div>}
        </label>

        <label style={{ display: "block", marginBottom: 10 }}>
          Пароль
          <input maxLength={16} minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: "100%", padding: 8, marginTop: 4 }} />
          {passwordErr && <div style={{ color: "crimson", fontSize: 12 }}>{passwordErr}</div>}
        </label>

        <button
          disabled={disabled}
          onClick={async () => {
            setLoading(true);
            setLocalErr("");
            try {
              if (mode === "login") await onLogin(username, password);
              else await onRegister(username, password);
            } catch (e: any) {
              setLocalErr(e.message || "Ошибка");
            } finally {
              setLoading(false);
            }
          }}
          style={{ width: "100%", padding: 10 }}
        >
          {mode === "login" ? "Войти" : "Зарегистрироваться"}
        </button>

        {(localErr || error) && <p style={{ color: "crimson" }}>{localErr || error}</p>}

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
          <button
            style={{ padding: 6 }}
            onClick={() => {
              setLocalErr("");
              setMode(mode === "login" ? "register" : "login");
            }}
          >
            {mode === "login" ? "Нет аккаунта? Регистрация" : "Уже есть аккаунт? Вход"}
          </button>
        </div>

        <p style={{ fontSize: 12, color: "#555", marginTop: 10 }}>
          Политика пароля: <b>8–16 символов</b>, только <b>буквы и цифры</b>.
        </p>
      </div>
    </div>
  );
}
