import React, { useEffect, useState } from "react";
import { api } from "../api";
import { useError } from "../ErrorContext";

type Me = { id: number; username: string; role: string };

function Card({ title, value, subtitle }: { title: string; value: string; subtitle?: string }) {
  return (
    <div
      style={{
        background: "white",
        border: "1px solid #eaeaf2",
        borderRadius: 16,
        padding: 14,
        boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
      }}
    >
      <div style={{ color: "#64748b", fontSize: 12 }}>{title}</div>
      <div style={{ fontWeight: 800, fontSize: 24, marginTop: 6 }}>{value}</div>
      {subtitle && <div style={{ color: "#64748b", fontSize: 12, marginTop: 6 }}>{subtitle}</div>}
    </div>
  );
}

export default function Dashboard({ me }: { me: Me }) {
  const { setError } = useError();
  const [recordsCount, setRecordsCount] = useState<number>(0);
  const [usersCount, setUsersCount] = useState<number>(0);

  useEffect(() => {
    (async () => {
      try {
        const rec = await api.listRecords();
        setRecordsCount((rec.items || []).length);
        if (me.role === "admin" || me.role === "superadmin") {
          const u = await api.listUsers();
          setUsersCount((u.items || []).length);
        }
      } catch (e: any) {
        setError(e.message || "Ошибка загрузки");
      }
    })();
  }, [me.role, setError]);

  return (
    <div>
      <h2 style={{ margin: "6px 0 12px" }}>Главная</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
        <Card title="Записей клиентов" value={String(recordsCount)} subtitle="Вкладчики, счета, суммы по месяцам" />
        <Card title="Ваши права" value={me.role === "superadmin" ? "Суперадминистратор" : (me.role === "admin" ? "Администратор" : "Пользователь")}/>
        <Card title="Пользователей" value={me.role === "admin" ? String(usersCount) : (me.role === "superadmin" ? String(usersCount) : "-")} subtitle="Доступно admin/superadmin" />
      </div>

      <div
        style={{
          marginTop: 12,
          background: "white",
          border: "1px solid #eaeaf2",
          borderRadius: 16,
          padding: 14,
          boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
        }}
      >
      </div>
    </div>
  );
}
