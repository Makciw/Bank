import React, { useEffect, useState } from "react";
import { api } from "../api";
import { useError } from "../ErrorContext";

type Row = {
  id: number;
  created_at: string;
  actor_username: string;
  action: string;
  details: string;
};

export default function Audit() {
  const { setError } = useError();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await api.listAudit(200);
      setRows(data.items || []);
    } catch (e: any) {
      setError(e?.message || "Не удалось загрузить журнал");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div style={{ maxWidth: 1100, margin: "20px auto", padding: "0 12px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>Журнал действий</h2>
        <button onClick={load} disabled={loading} style={{ marginLeft: "auto" }}>
          Обновить
        </button>
      </div>

      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "170px 140px 170px 1fr", gap: 0, padding: "10px 12px", background: "#f8fafc", fontWeight: 700 }}>
          <div>Дата</div>
          <div>Кто</div>
          <div>Действие</div>
          <div>Описание</div>
        </div>
        {rows.map((r) => (
          <div key={r.id} style={{ display: "grid", gridTemplateColumns: "170px 140px 170px 1fr", gap: 0, padding: "10px 12px", borderTop: "1px solid #e2e8f0" }}>
            <div style={{ color: "#334155", fontSize: 13 }}>{r.created_at}</div>
            <div style={{ fontSize: 13 }}>{r.actor_username || "-"}</div>
            <div style={{ fontSize: 13, fontFamily: "monospace" }}>{r.action}</div>
            <div style={{ fontSize: 13, color: "#334155" }}>{r.details}</div>
          </div>
        ))}
        {!rows.length && (
          <div style={{ padding: 12, color: "#64748b" }}>{loading ? "Загрузка..." : "Записей пока нет"}</div>
        )}
      </div>
    </div>
  );
}
