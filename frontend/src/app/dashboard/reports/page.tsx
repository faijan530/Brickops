"use client";

import { useMemo, useState } from "react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { reportsApi } from "@/modules/reports/api";
import { useExpensesReport, useFinancialReport, useInventoryReport, useProductionReport, useSalesReport } from "@/modules/reports/hooks";
import { usePlants } from "@/modules/auth/hooks";

type ReportType = "production" | "inventory" | "sales" | "financial" | "expenses";

export default function ReportsPage() {
  const { activePlant } = useDashboardLayoutContext();
  const [reportType, setReportType] = useState<ReportType>("production");
  const [plantId, setPlantId] = useState<string>(activePlant?.id ?? "ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  const plants = usePlants().data ?? [];

  const params = useMemo(
    () => ({
      plantId: plantId === "ALL" ? undefined : plantId,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
      page: 1,
      pageSize: 50
    }),
    [plantId, dateFrom, dateTo]
  );

  const production = useProductionReport(params, submitted && reportType === "production");
  const inventory = useInventoryReport({ plantId: params.plantId }, submitted && reportType === "inventory");
  const sales = useSalesReport(params, submitted && reportType === "sales");
  const financial = useFinancialReport(submitted && reportType === "financial");
  const expenses = useExpensesReport(params, submitted && reportType === "expenses");
  const data = reportType === "production" ? production.data : reportType === "inventory" ? inventory.data : reportType === "sales" ? sales.data : reportType === "financial" ? financial.data : expenses.data;

  const onExport = async () => {
    const response = await reportsApi.exportPdf({ reportType, plantId: params.plantId, dateFrom: params.dateFrom, dateTo: params.dateTo });
    const blobUrl = URL.createObjectURL(response.data);
    window.open(blobUrl, "_blank");
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">Reports</h1>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)}>
            <option value="production">Production</option>
            <option value="inventory">Inventory</option>
            <option value="sales">Sales</option>
            <option value="financial">Financial</option>
            <option value="expenses">Expenses</option>
          </select>
          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={plantId} onChange={(e) => setPlantId(e.target.value)}>
            <option value="ALL">All Plants</option>
            {plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
          </select>
          <input type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <input type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={() => setSubmitted(true)} className="rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white">Generate Report</button>
          <button onClick={onExport} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Export PDF</button>
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <pre className="max-h-[440px] overflow-auto whitespace-pre-wrap text-xs text-slate-800">{submitted ? JSON.stringify(data ?? {}, null, 2) : "Select filters and generate report."}</pre>
      </section>
    </div>
  );
}

