// src/pages/owner/OwnerDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";              // ✅ เพิ่ม
import api from "../../lib/api";
import { format } from "date-fns";
import th from "date-fns/locale/th";
import {
    BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
    LineChart, Line
} from "recharts";

function Baht(n) {
    const num = Number(n || 0);
    return num.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function OwnerDashboard() {
    const navigate = useNavigate();                            // ✅ เพิ่ม

    const todayISO = format(new Date(), "yyyy-MM-dd");
    const [date, setDate] = useState(todayISO);
    const [month, setMonth] = useState(format(new Date(), "yyyy-MM")); // YYYY-MM
    const [year, setYear] = useState(format(new Date(), "yyyy"));      // YYYY

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");

    const [daily, setDaily] = useState(null);
    const [monthly, setMonthly] = useState(null);
    const [yearly, setYearly] = useState(null);

    async function loadAll() {
        try {
            setLoading(true);
            setErr("");

            // รายวัน
            const r1 = await api.get("/reports/daily", { params: { date } });

            // รายเดือน
            const [yy, mm] = month.split("-");
            const r2 = await api.get("/reports/monthly", { params: { year: yy, month: mm } });

            // รายปี
            const r3 = await api.get("/reports/yearly", { params: { year } });

            setDaily(r1.data);
            setMonthly(r2.data);
            setYearly(r3.data);
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e?.message || "โหลดรายงานไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { loadAll(); }, []);
    useEffect(() => { loadAll(); }, [date, month, year]);

    // ====== เตรียมข้อมูลกราฟ ======
    const chartDailyMethod = useMemo(() => {
        const arr = daily?.by_method || [];
        return arr.map(x => ({ method: x.method || "-", net: Number(x.net_amount || 0) }));
    }, [daily]);

    const chartMonthlyByDay = useMemo(() => {
        const arr = monthly?.by_day || [];
        return arr.map(x => ({ day: x.day?.slice(8, 10) || "", net: Number(x.net_amount || 0) }));
    }, [monthly]);

    const chartYearlyByMonth = useMemo(() => {
        const arr = yearly?.by_month || yearly?.by_months || yearly?.byMonth;
        const source = Array.isArray(arr) ? arr : [];
        return source.map(x => ({
            month: String(x.month || x.m).padStart(2, "0"),
            net: Number(x.net_amount || 0),
        }));
    }, [yearly]);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold">แดชบอร์ด</h1>
                {loading && <span className="text-sm text-gray-500">กำลังโหลด…</span>}
            </div>

            {err && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                    {err}
                </div>
            )}

            {/* ตัวกรองช่วงเวลา */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl border p-4">
                    <div className="text-sm text-gray-600 mb-1">รายวัน</div>
                    <input
                        type="date"
                        className="w-full h-10 rounded-lg border px-3"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                    />
                    <div className="mt-2 text-xs text-gray-500">
                        {format(new Date(date), "d MMMM yyyy", { locale: th })}
                    </div>
                </div>

                <div className="rounded-2xl border p-4">
                    <div className="text-sm text-gray-600 mb-1">รายเดือน</div>
                    <input
                        type="month"
                        className="w-full h-10 rounded-lg border px-3"
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                    />
                </div>

                <div className="rounded-2xl border p-4">
                    <div className="text-sm text-gray-600 mb-1">รายปี</div>
                    <input
                        type="number"
                        min="2000"
                        max="2100"
                        className="w-full h-10 rounded-lg border px-3"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                    />
                </div>
            </div>

            {/* KPI รายวัน */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <KPI title="ยอดขายสุทธิ (รายวัน)"
                    value={`฿ ${Baht(daily?.summary?.net_amount)}`} />
                <KPI title="จำนวนการชำระเงิน"
                    value={Number(daily?.summary?.payments_count || 0).toLocaleString("th-TH")} />
                <KPI title="ส่วนลดรวม"
                    value={`฿ ${Baht(daily?.summary?.total_discount)}`} />
            </div>
            {/* ปุ่มลิงก์ไปหน้ารายการออเดอร์ของวันนั้น */}
            <div className="flex justify-end">
                <button
                    onClick={() => navigate(`/owner/orders?date=${date}`)}   // ✅ ใช้ navigate ได้แล้ว
                    className="text-sm underline text-blue-600"
                >
                    ดูรายการของวันนี้
                </button>
            </div>

            {/* รายวันตามวิธีชำระเงิน */}
            <Card title="รายวัน - ตามวิธีชำระเงิน">
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartDailyMethod}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="method" />
                            <YAxis />
                            <Tooltip formatter={(v) => `฿ ${Baht(v)}`} />
                            <Legend />
                            <Bar dataKey="net" name="ยอดสุทธิ" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </Card>

            {/* รายเดือน (รายวัน) */}
            <Card title="รายเดือน - ยอดสุทธิรายวัน">
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartMonthlyByDay}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="day" />
                            <YAxis />
                            <Tooltip formatter={(v) => `฿ ${Baht(v)}`} />
                            <Legend />
                            <Line type="monotone" dataKey="net" name="ยอดสุทธิ" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </Card>

            {/* รายปี (รายเดือน) */}
            <Card title="รายปี - ยอดสุทธิรายเดือน">
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartYearlyByMonth}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="month" />
                            <YAxis />
                            <Tooltip formatter={(v) => `฿ ${Baht(v)}`} />
                            <Legend />
                            <Bar dataKey="net" name="ยอดสุทธิ" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </Card>
        </div>
    );
}

function KPI({ title, value }) {
    return (
        <div className="rounded-2xl border p-4">
            <div className="text-sm text-gray-600">{title}</div>
            <div className="text-2xl font-bold mt-1">{value}</div>
        </div>
    );
}

function Card({ title, children }) {
    return (
        <div className="rounded-2xl border">
            <div className="px-4 py-3 border-b font-semibold">{title}</div>
            <div className="p-4">{children}</div>
        </div>
    );
}
