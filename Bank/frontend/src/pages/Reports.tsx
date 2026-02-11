import React, { useState } from "react";
import { api } from "../api";
import { saveMonthReportPdf, saveTotalsReportPdf } from "../pdf";
import { useError } from "../ErrorContext";

type Me = { id: number; username: string; role: string };

const inp: React.CSSProperties = { width: "100%", padding: 10, marginTop: 6, borderRadius: 10, border: "1px solid #e5e7eb" };
const btn: React.CSSProperties = { padding: "10px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" };

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "white", border: "1px solid #eaeaf2", borderRadius: 16, padding: 14, boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)" }}>
      <div style={{ fontWeight: 800, marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

export default function Reports({ me }: { me: Me }) {
  const { setError } = useError();
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(1);

  const [monthRes, setMonthRes] = useState<any | null>(null);
  const [totalsRes, setTotalsRes] = useState<any | null>(null);

  return (
    <div>
      <h2 style={{ margin: "6px 0 12px" }}>Отчёты</h2>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "start" }}>
        <Panel title="П.3 — Вкладчики с вкладом > 0 за месяц + общая сумма">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={{ fontSize: 12, color: "#475569" }}>
              Год
              <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value || "0", 10))} style={inp} />
            </label>
            <label style={{ fontSize: 12, color: "#475569" }}>
              Месяц (1-12)
              <input type="number" value={month} onChange={(e) => setMonth(parseInt(e.target.value || "1", 10))} style={inp} />
            </label>
          </div>
          <button
            style={{ ...btn, marginTop: 10 }}
            onClick={async () => {
              try {
                setMonthRes(await api.reportMonth(year, month));
              } catch (e: any) {
                setError(e.message || "Ошибка отчёта");
              }
            }}
          >
            Сформировать
          </button>

          {monthRes && (
            <div style={{ marginTop: 10, padding: 12, borderRadius: 14, border: "1px solid #eef2f7" }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ color: "#475569" }}>
                  Общая сумма за месяц: <b>{monthRes.total_amount}</b>
                </div>
                <button
                  style={{ ...btn, marginLeft: "auto" }}
                  onClick={async () => {
                    try {
                      await saveMonthReportPdf({
                        year,
                        month,
                        total_amount: Number(monthRes.total_amount) || 0,
                        items: (monthRes.items || []).map((x: any) => ({ full_name: x.full_name, amount: Number(x.amount) || 0 })),
                        generatedBy: `${me.username} (${me.role})`,
                      });
                    } catch (e: any) {
                      setError(e?.message || "Не удалось сформировать PDF");
                    }
                  }}
                >
                  Скачать PDF
                </button>
              </div>
              <ul style={{ margin: "8px 0 0" }}>
                {(monthRes.items || []).map((x: any, i: number) => (
                  <li key={i}>
                    {x.full_name} (счёт {x.account_no}) — <b>{x.amount}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        <Panel title="П.4–5 — ФИО + общая сумма (печать)">
          <label style={{ fontSize: 12, color: "#475569" }}>
            Год
            <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value || "0", 10))} style={inp} />
          </label>
          <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
            <button
              style={btn}
              onClick={async () => {
                try {
                  setTotalsRes(await api.reportTotals(year));
                } catch (e: any) {
                  setError(e.message || "Ошибка отчёта");
                }
              }}
            >
              Сформировать
            </button>
            <button
              style={btn}
              disabled={!totalsRes}
              onClick={async () => {
                try {
                  await saveTotalsReportPdf({
                    year,
                    items: (totalsRes.items || []).map((x: any) => ({ full_name: x.full_name, total: Number(x.total_amount) || 0 })),
                    generatedBy: `${me.username} (${me.role})`,
                  });
                } catch (e: any) {
                  setError(e?.message || "Не удалось сформировать PDF");
                }
              }}
            >
              Скачать PDF
            </button>
          </div>

          {totalsRes && (
            <div style={{ marginTop: 10, padding: 12, borderRadius: 14, border: "1px solid #eef2f7" }}>
              <ul style={{ margin: 0 }}>
                {(totalsRes.items || []).map((x: any, i: number) => (
                  <li key={i}>
                    {x.full_name} — <b>{x.total_amount}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <div style={{ marginTop: 12, color: "#64748b", fontSize: 12 }}>
        Права: {me.role}. Отчёты доступны всем, изменения данных — только admin.
      </div>
    </div>
  );
}
