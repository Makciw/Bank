// Генерация PDF делаем "лениво", чтобы не ломать приложение при загрузке страницы.
// pdfmake иногда ругается в Vite, если импортировать сразу. Поэтому подгружаем при клике.

type MonthItem = { full_name: string; amount: number };
type TotalItem = { full_name: string; total: number };

function fmtMoney(x: any) {
  const n = Number(x) || 0;
  return n.toFixed(2);
}

function monthName(m: number) {
  const names = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
  return names[m-1] || String(m);
}

async function getPdfMake() {
  const pdfMakeMod: any = await import("pdfmake/build/pdfmake");
  const pdfFontsMod: any = await import("pdfmake/build/vfs_fonts");
  const pdfMake = pdfMakeMod.default || pdfMakeMod;
  const vfs = pdfFontsMod?.pdfMake?.vfs;
  if (vfs) (pdfMake as any).vfs = vfs;
  return pdfMake;
}

export async function saveMonthReportPdf(opts: {
  year: number;
  month: number;
  items: MonthItem[];
  total_amount: number;
  generatedBy: string;
}) {
  const pdfMake = await getPdfMake();
  const now = new Date();
  const rows = (opts.items || []).map((it, idx) => [
    String(idx + 1),
    it.full_name,
    fmtMoney(it.amount),
  ]);

  const doc: any = {
    pageSize: "A4",
    pageMargins: [40, 55, 40, 50],
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        { text: `Страница ${currentPage} из ${pageCount}`, alignment: "right", margin: [40, 0, 40, 0], fontSize: 9, color: "#64748b" },
      ],
    }),
    content: [
      { text: "СБЕРБАНК — Отчёт по вкладам", style: "h1" },
      { text: `Отчёт за: ${monthName(opts.month)} ${opts.year}`, style: "h2", margin: [0, 0, 0, 10] },

      {
        columns: [
          { text: `Сформировал: ${opts.generatedBy}`, fontSize: 10, color: "#334155" },
          { text: `Дата: ${now.toLocaleString()}`, alignment: "right", fontSize: 10, color: "#334155" },
        ],
        margin: [0, 0, 0, 12],
      },

      {
        table: {
          headerRows: 1,
          widths: [30, "*", 90],
          body: [
            [
              { text: "№", style: "th" },
              { text: "Ф.И.О. вкладчика", style: "th" },
              { text: "Сумма за месяц", style: "th", alignment: "right" },
            ],
            ...rows.map((r) => ([
              { text: r[0], style: "td" },
              { text: r[1], style: "td" },
              { text: r[2], style: "td", alignment: "right" },
            ])),
          ],
        },
        layout: {
          fillColor: (rowIndex: number) => (rowIndex === 0 ? "#eef2ff" : null),
          hLineColor: () => "#e5e7eb",
          vLineColor: () => "#e5e7eb",
          paddingLeft: () => 8,
          paddingRight: () => 8,
          paddingTop: () => 6,
          paddingBottom: () => 6,
        },
      },

      { text: `ИТОГО за месяц: ${fmtMoney(opts.total_amount)}`, style: "total", margin: [0, 12, 0, 0] },
      {
        text: "Примечание: отчёт сформирован в рамках учебного проекта. Данные предназначены для демонстрации.",
        fontSize: 9,
        color: "#64748b",
        margin: [0, 10, 0, 0],
      },
    ],
    styles: {
      h1: { fontSize: 18, bold: true, color: "#0f172a" },
      h2: { fontSize: 12, bold: true, color: "#334155" },
      th: { fontSize: 10, bold: true, color: "#0f172a" },
      td: { fontSize: 10, color: "#0f172a" },
      total: { fontSize: 12, bold: true, color: "#0f172a" },
    },
    defaultStyle: { fontSize: 10 },
  };

  const file = `report_month_${opts.year}_${String(opts.month).padStart(2, "0")}.pdf`;
  pdfMake.createPdf(doc).download(file);
}

export async function saveTotalsReportPdf(opts: {
  year: number;
  items: TotalItem[];
  generatedBy: string;
}) {
  const pdfMake = await getPdfMake();
  const now = new Date();
  const rows = (opts.items || []).map((it, idx) => [
    String(idx + 1),
    it.full_name,
    fmtMoney(it.total),
  ]);

  let grand = 0;
  for (const it of opts.items || []) grand += Number(it.total) || 0;

  const doc: any = {
    pageSize: "A4",
    pageMargins: [40, 55, 40, 50],
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        { text: `Страница ${currentPage} из ${pageCount}`, alignment: "right", margin: [40, 0, 40, 0], fontSize: 9, color: "#64748b" },
      ],
    }),
    content: [
      { text: "СБЕРБАНК — Итоги по вкладчикам", style: "h1" },
      { text: `Год: ${opts.year}`, style: "h2", margin: [0, 0, 0, 10] },

      {
        columns: [
          { text: `Сформировал: ${opts.generatedBy}`, fontSize: 10, color: "#334155" },
          { text: `Дата: ${now.toLocaleString()}`, alignment: "right", fontSize: 10, color: "#334155" },
        ],
        margin: [0, 0, 0, 12],
      },

      {
        table: {
          headerRows: 1,
          widths: [30, "*", 95],
          body: [
            [
              { text: "№", style: "th" },
              { text: "Ф.И.О. вкладчика", style: "th" },
              { text: "Общая сумма", style: "th", alignment: "right" },
            ],
            ...rows.map((r) => ([
              { text: r[0], style: "td" },
              { text: r[1], style: "td" },
              { text: r[2], style: "td", alignment: "right" },
            ])),
            [
              { text: "", style: "td" },
              { text: "ИТОГО:", style: "th", alignment: "right" },
              { text: fmtMoney(grand), style: "th", alignment: "right" },
            ],
          ],
        },
        layout: {
          fillColor: (rowIndex: number) => (rowIndex === 0 ? "#eef2ff" : null),
          hLineColor: () => "#e5e7eb",
          vLineColor: () => "#e5e7eb",
          paddingLeft: () => 8,
          paddingRight: () => 8,
          paddingTop: () => 6,
          paddingBottom: () => 6,
        },
      },

      {
        text: "Примечание: отчёт сформирован в рамках учебного проекта. Данные предназначены для демонстрации.",
        fontSize: 9,
        color: "#64748b",
        margin: [0, 10, 0, 0],
      },
    ],
    styles: {
      h1: { fontSize: 18, bold: true, color: "#0f172a" },
      h2: { fontSize: 12, bold: true, color: "#334155" },
      th: { fontSize: 10, bold: true, color: "#0f172a" },
      td: { fontSize: 10, color: "#0f172a" },
    },
  };

  const file = `report_totals_${opts.year}.pdf`;
  pdfMake.createPdf(doc).download(file);
}
