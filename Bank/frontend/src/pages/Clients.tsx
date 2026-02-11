import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useError } from "../ErrorContext";

type Me = { id: number; username: string; role: string };
type Rec = { id?: number; full_name: string; account_no: string; category: string; year: number; months: (number | string)[] };

const card: React.CSSProperties = {
  background: "white",
  border: "1px solid #eaeaf2",
  borderRadius: 16,
  padding: 14,
  boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
};

const inp: React.CSSProperties = { width: "100%", padding: 10, marginTop: 6, borderRadius: 10, border: "1px solid #e5e7eb" };
const btn: React.CSSProperties = { padding: "10px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" };

function Panel({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={card}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ fontWeight: 800 }}>{title}</div>
        <div style={{ marginLeft: "auto" }}>{right}</div>
      </div>
      <div style={{ marginTop: 10 }}>{children}</div>
    </div>
  );
}

function money(x: any) {
  const n = parseFloat(String(x)) || 0;
  return n.toFixed(2);
}

function monthsDefault() {
  return Array.from({ length: 12 }, () => "0");
}

function Modal({ open, title, children, onClose }: { open: boolean; title: string; children: React.ReactNode; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        zIndex: 50,
      }}
    >
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(980px, 100%)", maxHeight: "90vh", overflow: "auto", ...card }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ fontWeight: 900 }}>{title}</div>
          <button style={{ ...btn, marginLeft: "auto" }} onClick={onClose}>
            Закрыть
          </button>
        </div>
        <div style={{ marginTop: 12 }}>{children}</div>
      </div>
    </div>
  );
}

export default function Clients({ me }: { me: Me }) {
  const { setError } = useError();
  const isAdmin = me.role === "admin" || me.role === "superadmin";

  const [year, setYear] = useState<number>(2026);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Rec[]>([]);
  const [loading, setLoading] = useState(false);

  // add modal
  const [addOpen, setAddOpen] = useState(false);
  const [addFullName, setAddFullName] = useState("Сидоров Сидор Сидорович");
  const [addCategory, setAddCategory] = useState("Стандарт");
  const [addType, setAddType] = useState<"current"|"settlement"|"savings"|"deposit">("current");
  const [addStartMonth, setAddStartMonth] = useState<number>(1);
  const [addTermMonths, setAddTermMonths] = useState<number>(12);
  const [addMonths, setAddMonths] = useState<string[]>(monthsDefault());
  const [lastAcc, setLastAcc] = useState("");

  // edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState<Rec | null>(null);

  // view modal
  const [viewOpen, setViewOpen] = useState(false);
  const [view, setView] = useState<Rec | null>(null);

  // delete
  const [delList, setDelList] = useState("");
  const [importInfo, setImportInfo] = useState<string>("");
  const [importing, setImporting] = useState(false);
  const [importFileName, setImportFileName] = useState<string>("");
  const [importFileText, setImportFileText] = useState<string>("");

  async function load() {
    setLoading(true);
    try {
      const r = await api.listRecords(year);
      setItems((r.items || []) as Rec[]);
    } catch (e: any) {
      setError(e.message || "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [year]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((it) => {
      return (
        it.full_name.toLowerCase().includes(s) ||
        it.account_no.toLowerCase().includes(s) ||
        it.category.toLowerCase().includes(s)
      );
    });
  }, [items, q]);

  const totalAll = useMemo(() => {
    let sum = 0;
    for (const it of filtered) {
      const ms = (it.months || []).map((x: any) => parseFloat(String(x)) || 0);
      sum += ms.reduce((a: number, b: number) => a + b, 0);
    }
    return sum.toFixed(2);
  }, [filtered]);

  function rowTotal(it: Rec) {
    const ms = (it.months || []).map((x: any) => parseFloat(String(x)) || 0);
    return ms.reduce((a: number, b: number) => a + b, 0);
  }

  return (
    <div>
      <h2 style={{ margin: "6px 0 12px" }}>Клиенты</h2>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12, alignItems: "start" }}>
        <Panel
          title="База клиентов"
          right={
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ fontSize: 12, color: "#475569" }}>
                Год
                <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value || "0", 10))} style={{ ...inp, width: 120, marginTop: 6 }} />
              </label>
              <label style={{ fontSize: 12, color: "#475569" }}>
                Поиск
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ФИО / № счёта / категория" style={{ ...inp, width: 240, marginTop: 6 }} />
              </label>
              <button style={btn} onClick={load}>
                {loading ? "Загрузка..." : "Обновить"}
              </button>
            </div>
          }
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: "#475569" }}>
              Найдено: <b>{filtered.length}</b>
            </div>
            <div style={{ fontSize: 12, color: "#475569" }}>
              Итог по отфильтрованным: <b>{totalAll}</b>
            </div>
          </div>

          <div style={{ overflowX: "auto", border: "1px solid #eef2f7", borderRadius: 14 }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead>
                <tr style={{ background: "#fafafa" }}>
                  <th style={th}>ФИО</th>
                  <th style={th}>№ счёта</th>
                  <th style={th}>Категория</th>
                  <th style={th}>Год</th>
                  <th style={th}>Сумма за год</th>
                  <th style={{ ...th, width: 220 }}>Действия</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((it) => (
                  <tr key={it.account_no}>
                    <td style={td}>
                      <Link
                        to={`/clients/${it.account_no}?year=${year}`}
                        style={{ color: "#0f172a", textDecoration: "underline" }}
                        title="Открыть страницу клиента"
                      >
                        {it.full_name}
                      </Link>
                    </td>
                    <td style={td}>
                      <b>{it.account_no}</b>
                    </td>
                    <td style={td}>{it.category}</td>
                    <td style={td}>{it.year}</td>
                    <td style={td}>{money(rowTotal(it))}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>
                      <button
                        style={{ ...btn, padding: "8px 10px", marginRight: 8 }}
                        onClick={() => {
                          setView(it);
                          setViewOpen(true);
                        }}
                      >
                        Подробнее
                      </button>

                      {isAdmin ? (
                        <button
                          style={{ ...btn, padding: "8px 10px" }}
                          onClick={() => {
                            // делаем копию, чтобы удобно редактировать
                            setEdit({
                              ...it,
                              months: (it.months || []).map((x: any) => String(x)),
                            });
                            setEditOpen(true);
                          }}
                        >
                          Редактировать
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 ? (
                  <tr>
                    <td style={td} colSpan={6}>
                      Нет данных
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>

        <div style={{ display: "grid", gap: 12 }}>
          {isAdmin ? (
            <>
              <Panel
                title="Действия администратора"
                right={
                  <button
                    style={btn}
                    onClick={() => {
                      setLastAcc("");
                      setAddOpen(true);
                    }}
                  >
                    + Добавить клиента
                  </button>
                }
              >
                <div style={{ fontSize: 12, color: "#475569" }}>
                  Здесь можно удалить клиентов по счетам. Редактирование делается через кнопку <b>Редактировать</b> в таблице.
                </div>

                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 12, color: "#475569" }}>Удалить по № счетов (через запятую)</div>
                  <input value={delList} onChange={(e) => setDelList(e.target.value)} style={inp} placeholder="1000001,1000002" />
                  <button
                    style={{ ...btn, marginTop: 10, width: "100%" }}
                    onClick={async () => {
                      try {
                        const accs = delList.split(",").map((s) => s.trim()).filter(Boolean);
                        if (accs.length === 0) throw new Error("Введите хотя бы один номер счёта.");
                        await api.deleteRecords(accs);
                        setDelList("");
                        await load();
                      } catch (e: any) {
                        setError(e.message || "Ошибка удаления");
                      }
                    }}
                  >
                    Удалить
                  </button>
                </div>
              

<div style={{ marginTop: 12, borderTop: "1px solid #e7e7e7", paddingTop: 12 }}>
  <div style={{ fontWeight: 600, marginBottom: 6 }}>Импорт из файла</div>
  <div style={{ fontSize: 12, color: "#666", marginBottom: 8 }}>
    Загрузите <b>.txt</b> или <b>.csv</b> с клиентами (разделитель <b>;</b> или <b>,</b>).<br />
    Формат строки: <code>ФИО;категория;тип;год;m1;...;m12</code>
  </div>

  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
    <input
      type="file"
      accept=".txt,.csv"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setImportInfo("");
        setImportFileName(f.name);
        const reader = new FileReader();
        reader.onload = () => {
          const t = String(reader.result || "");
          if (t.length > 20000) {
            setError("Файл слишком большой (макс 20000 символов).");
            setImportFileText("");
            return;
          }
          setImportFileText(t);
        };
        reader.readAsText(f, "utf-8");
      }}
    />
    <button
      className="btn"
      disabled={importing}
      onClick={async () => {
        try {
          setImportInfo("");
          if (!importFileText.trim()) {
            setError("Сначала выберите файл для импорта");
            return;
          }
          setImporting(true);
          // api.importText(text, year) — важен порядок аргументов
          const rep = await api.importText(importFileText, year);
          const ins = rep.inserted ?? 0;
          const errs = (rep.errors ?? []).length;
          setImportInfo(`Импорт из ${importFileName || "файла"}: добавлено ${ins}, ошибок ${errs}`);
          if (errs > 0) {
            setError(`Импорт завершён с ошибками: ${errs}. (Подробности можно увидеть в ответе /api/records/import) `);
          }
          await load();
        } catch (e: any) {
          setError(e.message || "Ошибка импорта");
        } finally {
          setImporting(false);
        }
      }}
    >
      {importing ? "Импорт..." : "Импортировать"}
    </button>
    <button
      className="btn secondary"
      disabled={importing}
      onClick={() => {
        setImportFileName("");
        setImportFileText("");
        setImportInfo("");
      }}
    >
      Очистить
    </button>
  </div>

  {importInfo && <div style={{ marginTop: 8, fontSize: 12, color: "#0a7" }}>{importInfo}</div>}
</div>
</Panel>
            </>
          ) : (
            <Panel title="Режим просмотра">
              <div style={{ color: "#475569" }}>
                Вы вошли как <b>user</b>. Добавление/удаление/редактирование доступно только администратору.
              </div>
            </Panel>
          )}
        </div>
      </div>

      {/* Add modal */}
      <Modal open={addOpen} title="Добавить клиента (№ счёта генерируется автоматически)" onClose={() => setAddOpen(false)}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={lbl}>
            ФИО
            <input value={addFullName} onChange={(e) => setAddFullName(e.target.value)} style={inp} />
          </label>
          <label style={lbl}>
            Категория
            <input value={addCategory} onChange={(e) => setAddCategory(e.target.value)} style={inp} />
          </label>

          <label style={lbl}>
            Тип счёта
            <select value={addType} onChange={(e) => setAddType(e.target.value as any)} style={inp}>
              <option value="current">Текущий</option>
              <option value="settlement">Расчётный (бизнес)</option>
              <option value="savings">Накопительный</option>
              <option value="deposit">Вклад (депозит)</option>
            </select>
          </label>
          {addType === "deposit" ? (
            <>
              <label style={lbl}>
                Месяц открытия (1-12)
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={addStartMonth}
                  onChange={(e) => setAddStartMonth(Number(e.target.value))}
                  style={inp}
                />
              </label>
              <label style={lbl}>
                Срок (мес)
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={addTermMonths}
                  onChange={(e) => setAddTermMonths(Number(e.target.value))}
                  style={inp}
                />
              </label>
            </>
          ) : null}
        </div>

        <div style={{ marginTop: 10, fontWeight: 700 }}>Суммы по месяцам</div>
        <div style={{ marginTop: 6, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
          {addMonths.map((v, i) => (
            <label key={i} style={{ fontSize: 12, color: "#475569" }}>
              m{i + 1}
              <input
                value={v}
                onChange={(e) => {
                  const nv = [...addMonths];
                  nv[i] = e.target.value;
                  setAddMonths(nv);
                }}
                style={{ ...inp, padding: 8 }}
              />
            </label>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
          <button
            style={{ ...btn, borderColor: "#dbeafe" }}
            onClick={async () => {
              try {
                const r = await api.addRecord({ full_name: addFullName, category: addCategory, account_type: addType, start_month: addStartMonth, term_months: addTermMonths, year, months: addMonths });
                setLastAcc(r.account_no || "");
                await load();
              } catch (e: any) {
                setError(e.message || "Ошибка добавления");
              }
            }}
          >
            Сохранить
          </button>
          <button style={btn} onClick={() => setAddOpen(false)}>
            Отмена
          </button>
          {lastAcc ? (
            <div style={{ padding: "8px 10px", borderRadius: 12, background: "#f1f5ff", border: "1px solid #dbeafe", color: "#1e3a8a" }}>
              Создан счёт № <b>{lastAcc}</b>
            </div>
          ) : null}
        </div>
      </Modal>

      {/* View modal */}
      <Modal open={viewOpen} title="Данные клиента" onClose={() => setViewOpen(false)}>
        {view ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><div style={cap}>ФИО</div><div style={val}>{view.full_name}</div></div>
              <div><div style={cap}>№ счёта</div><div style={val}><b>{view.account_no}</b></div></div>
              <div><div style={cap}>Категория</div><div style={val}>{view.category}</div></div>
              <div><div style={cap}>Год</div><div style={val}>{view.year}</div></div>
            </div>

            <div style={{ marginTop: 12, fontWeight: 700 }}>Суммы по месяцам</div>
            <div style={{ marginTop: 8, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8 }}>
              {(view.months || []).map((m: any, i: number) => (
                <div key={i} style={{ border: "1px solid #eef2f7", borderRadius: 12, padding: 10 }}>
                  <div style={{ fontSize: 12, color: "#64748b" }}>m{i + 1}</div>
                  <div style={{ fontWeight: 800 }}>{money(m)}</div>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </Modal>

      {/* Edit modal */}
      <Modal open={editOpen} title="Редактировать клиента" onClose={() => setEditOpen(false)}>
        {edit ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={lbl}>
                ФИО
                <input value={edit.full_name} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} style={inp} />
              </label>
              <label style={lbl}>
                Категория
                <input value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} style={inp} />
              </label>

              <label style={lbl}>
                Тип счёта
                <select
                  value={edit.account_type || "current"}
                  onChange={(e) => setEdit({ ...edit, account_type: e.target.value })}
                  style={inp}
                >
                  <option value="current">Текущий</option>
                  <option value="settlement">Расчётный (бизнес)</option>
                  <option value="savings">Накопительный</option>
                  <option value="deposit">Вклад (депозит)</option>
                </select>
              </label>
              {String(edit.account_type || "current") === "deposit" ? (
                <>
                  <label style={lbl}>
                    Месяц открытия
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={Number(edit.start_month || 1)}
                      onChange={(e) => setEdit({ ...edit, start_month: Number(e.target.value) })}
                      style={inp}
                    />
                  </label>
                  <label style={lbl}>
                    Срок (мес)
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={Number(edit.term_months || 12)}
                      onChange={(e) => setEdit({ ...edit, term_months: Number(e.target.value) })}
                      style={inp}
                    />
                  </label>
                </>
              ) : null}
              <label style={lbl}>
                Год
                <input type="number" value={edit.year} onChange={(e) => setEdit({ ...edit, year: parseInt(e.target.value || "0", 10) })} style={inp} />
              </label>
              <div style={{ paddingTop: 24, color: "#475569", fontSize: 12 }}>
                № счёта: <b>{edit.account_no}</b>
              </div>
            </div>

            <div style={{ marginTop: 10, fontWeight: 700 }}>Суммы по месяцам</div>
            <div style={{ marginTop: 6, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {(edit.months || []).map((v: any, i: number) => (
                <label key={i} style={{ fontSize: 12, color: "#475569" }}>
                  m{i + 1}
                  <input
                    value={String(v)}
                    onChange={(e) => {
                      const mm = [...(edit.months as any[])];
                      mm[i] = e.target.value;
                      setEdit({ ...edit, months: mm });
                    }}
                    style={{ ...inp, padding: 8 }}
                  />
                </label>
              ))}
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
              <button
                style={{ ...btn, borderColor: "#dbeafe" }}
                onClick={async () => {
                  try {
                    await api.updateRecord({
                      account_no: edit.account_no,
                      full_name: edit.full_name,
                      category: edit.category,
                      account_type: edit.account_type || "current",
                      start_month: Number(edit.start_month || 1),
                      term_months: Number(edit.term_months || 12),
                      year: edit.year,
                      months: edit.months,
                    });
                    setEditOpen(false);
                    await load();
                  } catch (e: any) {
                    setError(e.message || "Ошибка сохранения");
                  }
                }}
              >
                Сохранить
              </button>
              <button style={btn} onClick={() => setEditOpen(false)}>
                Отмена
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

const th: React.CSSProperties = { borderBottom: "1px solid #e5e7eb", padding: 10, textAlign: "left" };
const td: React.CSSProperties = { borderBottom: "1px solid #f1f5f9", padding: 10 };
const lbl: React.CSSProperties = { display: "block", fontSize: 12, color: "#475569" };
const cap: React.CSSProperties = { fontSize: 12, color: "#64748b" };
const val: React.CSSProperties = { fontSize: 14, fontWeight: 700 };