import React, { useEffect, useState } from "react";
import { api } from "../api";
import { useError } from "../ErrorContext";

type Me = { id: number; username: string; role: string };
type UserRow = { id: number; username: string; role: string; is_active: boolean };

const th: React.CSSProperties = { textAlign: "left", padding: "10px 8px", borderBottom: "1px solid #e5e7eb" };
const td: React.CSSProperties = { padding: "10px 8px", borderBottom: "1px solid #f1f5f9", verticalAlign: "top" };

const btn: React.CSSProperties = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid #e5e7eb",
  background: "#111827",
  color: "white",
  cursor: "pointer",
};

const btnSecondary: React.CSSProperties = {
  ...btn,
  background: "white",
  color: "#111827",
};

const btnDanger: React.CSSProperties = {
  ...btn,
  background: "#b91c1c",
  borderColor: "#b91c1c",
};

export default function Users() {
  const { setError } = useError();

  const [me, setMe] = useState<Me | null>(null);
  const [items, setItems] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");

  async function refresh() {
    setLoading(true);
    try {
      const m = await api.me();
      setMe(m);
      const data = await api.listUsers();
      setItems(data.items || []);
    } catch (e: any) {
      setError(e?.message || "Не удалось загрузить список пользователей");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createUser(username.trim(), password, role);
      setUsername("");
      setPassword("");
      setRole("user");
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Ошибка создания пользователя");
    }
  }

  function canDelete(target: UserRow) {
    if (!me) return false;
    if (target.id === me.id) return false;
    if (target.role === "superadmin") return false;

    if (me.role === "superadmin") {
      // superadmin может удалять user/admin
      return target.role === "user" || target.role === "admin";
    }
    if (me.role === "admin") {
      // админ может удалять только пользователей
      return target.role === "user";
    }
    return false;
  }

  async function onDelete(id: number) {
    if (!confirm("Удалить пользователя?")) return;
    try {
      setBusyId(id);
      await api.deleteUser(id);
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Ошибка удаления пользователя");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, margin: "8px 0 12px" }}>Пользователи</h1>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <div style={{ padding: "10px 12px", border: "1px solid #e5e7eb", borderRadius: 14 }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>Вы вошли как</div>
          <div style={{ fontWeight: 700 }}>
            {me ? `${me.username} (${me.role})` : loading ? "загрузка..." : "—"}
          </div>
        </div>

        <button style={btnSecondary} onClick={refresh} disabled={loading}>
          Обновить
        </button>
      </div>

      {me && (me.role === "admin" || me.role === "superadmin") && (
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 16, padding: 14, marginBottom: 14 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>Создать пользователя</div>
          <form onSubmit={onCreate} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input
              style={{ padding: 10, borderRadius: 12, border: "1px solid #e5e7eb", minWidth: 220 }}
              placeholder="Логин"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              style={{ padding: 10, borderRadius: 12, border: "1px solid #e5e7eb", minWidth: 220 }}
              placeholder="Пароль (8–16 символов)"
              value={password}
              maxLength={16}
              onChange={(e) => setPassword(e.target.value)}
            />
            <select
              style={{ padding: 10, borderRadius: 12, border: "1px solid #e5e7eb" }}
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
            >
              <option value="user">user</option>
              {me.role === "superadmin" && <option value="admin">admin</option>}
            </select>

            <button style={btn} type="submit" disabled={!username.trim() || !password}>
              Создать
            </button>
          </form>
          {me.role === "admin" && (
            <div style={{ marginTop: 8, fontSize: 12, color: "#64748b" }}>
              Администратор может создавать только пользователей.
            </div>
          )}
        </div>
      )}

      <div style={{ border: "1px solid #e5e7eb", borderRadius: 16, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8fafc" }}>
            <tr>
              <th style={th}>ID</th>
              <th style={th}>Логин</th>
              <th style={th}>Роль</th>
              <th style={th}>Активен</th>
              <th style={th}>Действия</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td style={td} colSpan={5}>
                  Загрузка...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td style={td} colSpan={5}>
                  Нет пользователей
                </td>
              </tr>
            ) : (
              items.map((u) => (
                <tr key={u.id}>
                  <td style={td}>{u.id}</td>
                  <td style={td}>{u.username}</td>
                  <td style={td}>{u.role}</td>
                  <td style={td}>{u.is_active ? "да" : "нет"}</td>
                  <td style={td}>
                    {canDelete(u) ? (
                      <button style={btnDanger} disabled={busyId === u.id} onClick={() => onDelete(u.id)}>
                        Удалить
                      </button>
                    ) : (
                      <span style={{ color: "#94a3b8" }}>—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
