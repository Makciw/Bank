import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useError } from "../ErrorContext";

type Rec = {
  full_name: string;
  account_no: string;
  category: string;
  account_type: string;
  start_month: number;
  term_months: number;
  year: number;
  months: number[];
  annual_rate?: number;
  early_withdrawal?: boolean;
  interest_total?: number;
  interest_months?: number[];
};

function typeLabel(t: string) {
  if (t === "settlement") return "Расчётный (бизнес)";
  if (t === "savings") return "Накопительный";
  if (t === "deposit") return "Вклад (депозит)";
  return "Текущий";
}

function LineChart({ values }: { values: number[] }) {
  const w = 760;
  const h = 220;
  const pad = 30;

  const maxV = Math.max(1, ...values.map((v) => Number(v) || 0));
  const pts = values.map((v, i) => {
    const x = pad + (i * (w - pad * 2)) / 11;
    const y = h - pad - ((Number(v) || 0) * (h - pad * 2)) / maxV;
    return [x, y] as const;
  });

  const poly = pts.map((p) => `${p[0]},${p[1]}`).join(" ");
  const grid = [];
  for (let i = 0; i <= 4; i++) {
    const y = pad + (i * (h - pad * 2)) / 4;
    grid.push(<line key={i} x1={pad} y1={y} x2={w - pad} y2={y} stroke="#e2e8f0" />);
  }

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{ display: "block", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12 }}>
      {grid}
      <polyline points={poly} fill="none" stroke="#16a34a" strokeWidth="3" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={4} fill="#16a34a" />
      ))}
      {/* подписи месяцев */}
      {values.map((_, i) => {
        const x = pad + (i * (w - pad * 2)) / 11;
        return (
          <text key={i} x={x} y={h - 10} textAnchor="middle" fontSize="10" fill="#64748b">
            {i + 1}
          </text>
        );
      })}
    </svg>
  );
}

export default function ClientProfile() {
  const { setError } = useError();
  const params = useParams();
  const accountNo = params.accountNo || "";

  const [year, setYear] = useState<number>(2026);
  const [rec, setRec] = useState<Rec | null>(null);

  async function load() {
    try {
      // backend роуты начинаются с /api
      const data = await api.get(`/api/records/${encodeURIComponent(accountNo)}?year=${year}`);
      setRec({
        full_name: data.full_name,
        account_no: data.account_no,
        category: data.category,
        account_type: data.account_type || "current",
        start_month: Number(data.start_month || 1),
        term_months: Number(data.term_months || 12),
        year: data.year,
        months: (data.months || []).map((x: any) => Number(x) || 0),
        annual_rate: Number(data.annual_rate || 0),
        early_withdrawal: Boolean(data.early_withdrawal),
        interest_total: Number(data.interest_total || 0),
        interest_months: (data.interest_months || []).map((x: any) => Number(x) || 0),
      });
    } catch (e: any) {
      setError(e?.message || "Не удалось загрузить клиента");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountNo, year]);

  const total = useMemo(() => (rec?.months || []).reduce((a, b) => a + (Number(b) || 0), 0), [rec]);

  return (
    <div style={{ maxWidth: 1100, margin: "20px auto", padding: "0 12px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <Link to="/clients" style={{ textDecoration: "none", color: "#334155" }}>
          ← Назад
        </Link>
        <h2 style={{ margin: 0 }}>Профиль клиента</h2>
      </div>

      {!rec ? (
        <div style={{ color: "#64748b" }}>Загрузка...</div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 240px", gap: 12, marginBottom: 12 }}>
            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, color: "#64748b" }}>Ф.И.О.</div>
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>{rec.full_name}</div>

              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>Счёт</div>
                  <div style={{ fontFamily: "monospace" }}>{rec.account_no}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>Тип счёта</div>
                  <div>{typeLabel(rec.account_type)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>Категория</div>
                  <div>{rec.category}</div>
                </div>
              </div>
            </div>

            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, color: "#64748b" }}>Год</div>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                style={{ width: "100%", marginTop: 6, padding: 8, borderRadius: 10, border: "1px solid #cbd5e1" }}
              />
              <div style={{ marginTop: 10, fontSize: 12, color: "#64748b" }}>Итого за год</div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{total.toFixed(2)}</div>

              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 12, color: "#64748b" }}>Проценты за год</div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>{(rec.interest_total || 0).toFixed(2)}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                  Ставка: {((rec.annual_rate || 0) * 100).toFixed(2)}% годовых
                  {rec.account_type === "deposit" && rec.early_withdrawal ? " (досрочное снятие → штрафная ставка)" : ""}
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 8, color: "#334155", fontWeight: 700 }}>График по месяцам</div>
          <LineChart values={rec.months} />

          <div style={{ marginTop: 12, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 12 }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Суммы по месяцам</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8 }}>
              {rec.months.map((v, idx) => (
                <div key={idx} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 8 }}>
                  <div style={{ fontSize: 12, color: "#64748b" }}>Месяц {idx + 1}</div>
                  <div style={{ fontWeight: 800 }}>{Number(v).toFixed(2)}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
