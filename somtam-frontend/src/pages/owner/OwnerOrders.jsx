// src/pages/owner/OwnerOrders.jsx
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../lib/api";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2, maximumFractionDigits: 2
    });
}
function useQuery() {
    const { search } = useLocation();
    return useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search]);
}

// Dialog ง่าย ๆ
function Dialog({ open, onClose, title, children }) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/40" onClick={onClose} />
            <div className="absolute inset-x-0 top-10 mx-auto w-[95%] max-w-3xl rounded-2xl bg-white shadow-xl">
                <div className="flex items-center justify-between px-5 py-4 border-b">
                    <div className="font-semibold">{title}</div>
                    <button className="rounded-full border px-3 py-1 hover:bg-gray-50" onClick={onClose}>
                        ปิด
                    </button>
                </div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

export default function OwnerOrders() {
    const q = useQuery();
    const navigate = useNavigate();

    const [filters, setFilters] = useState({
        date: q.date || "",
        from: q.from || "",
        to: q.to || "",
        method: q.method || "",
        status: q.status || "",
        customer_id: q.customer_id || "",
        keyword: q.q || "",
    });

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const [rows, setRows] = useState([]);

    // pagination + summary
    const [page, setPage] = useState(Number(q.page || 1));
    const [perPage, setPerPage] = useState(Number(q.per_page || 20));
    const [total, setTotal] = useState(0);
    const [netSum, setNetSum] = useState(0);

    // ===== รายละเอียดออเดอร์ =====
    const [open, setOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detail, setDetail] = useState(null); // {order: {...}, items: [...]}

    // label สำหรับแสดงในตาราง (C/F/X)
    const STATUS_TH = {
        C: "สั่งใหม่/รอจ่าย",
        F: "เสร็จสมบูรณ์",
        X: "ยกเลิก",
    };

    async function load() {
        try {
            setLoading(true); setErr("");
            const params = {};
            if (filters.date) params.date = filters.date;
            if (filters.from && filters.to) { params.from = filters.from; params.to = filters.to; }
            if (filters.method) params.method = filters.method;
            if (filters.status) params.status = filters.status;
            if (filters.customer_id) params.customer_id = filters.customer_id;
            if (filters.keyword) params.q = filters.keyword;

            params.page = page;
            params.per_page = perPage;

            const r = await api.get("/orders", { params });
            setRows(r.data?.items || []);
            setTotal(Number(r.data?.total || 0));
            setNetSum(Number(r.data?.net_sum || 0));
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e.message || "โหลดข้อมูลไม่สำเร็จ");
        } finally { setLoading(false); }
    }

    // sync URL ให้สอดคล้องกับ state
    useEffect(() => {
        const sp = new URLSearchParams();
        if (filters.date) sp.set("date", filters.date);
        if (filters.from && filters.to) { sp.set("from", filters.from); sp.set("to", filters.to); }
        if (filters.method) sp.set("method", filters.method);
        if (filters.status) sp.set("status", filters.status);
        if (filters.customer_id) sp.set("customer_id", filters.customer_id);
        if (filters.keyword) sp.set("q", filters.keyword);
        sp.set("page", String(page));
        sp.set("per_page", String(perPage));
        navigate({ search: sp.toString() }, { replace: true });
    }, [
        filters.date, filters.from, filters.to, filters.method, filters.status, filters.customer_id, filters.keyword,
        page, perPage
    ]);

    useEffect(() => { load(); }, []); // แรกเข้า
    useEffect(() => { load(); }, [JSON.stringify(filters), page, perPage]);

    const totalPages = Math.max(1, Math.ceil(total / perPage));

    // ===== เปิดรายละเอียด =====
    async function openDetail(orderId) {
        if (!orderId || detailLoading) return;
        try {
            setDetailLoading(true);
            setOpen(true);
            const r = await api.get(`/orders/${orderId}`);
            setDetail(r.data || null);
        } catch (e) {
            console.error(e);
            setDetail(null);
            alert(e?.response?.data?.message || "ดึงรายละเอียดไม่สำเร็จ");
        } finally {
            setDetailLoading(false);
        }
    }
    function closeDetail() {
        setOpen(false);
        setTimeout(() => setDetail(null), 200);
    }

    // ===== เปลี่ยนสถานะ =====
    async function changeStatus(orderId, next) {
        if (!confirm(`ยืนยันเปลี่ยนสถานะเป็น "${next}" ?`)) return;
        try {
            await api.patch(`/orders/${orderId}/status`, { status: next });
            await load();
            await openDetail(orderId);
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "อัปเดตสถานะไม่สำเร็จ");
        }
    }

    // ===== Export CSV จาก rows ปัจจุบัน =====
    function exportCSV() {
        const head = [
            "order_id", "customer_id", "customer_name", "order_type", "order_status",
            "payment_method", "price_amount", "discount", "net_amount", "payment_date"
        ];
        const lines = [head.join(",")];
        rows.forEach(r => {
            const safe = s => `"${String(s ?? "-").replace(/"/g, '""')}"`;
            const vals = [
                r.order_id,
                r.customer_id,
                safe(r.customer_name),
                r.order_type,
                r.order_status,
                r.payment_method,
                r.price_amount,
                r.discount,
                r.net_amount,
                r.payment_date ? new Date(r.payment_date).toISOString().slice(0, 19).replace("T", " ") : ""
            ];
            lines.push(vals.join(","));
        });

        const BOM = "\uFEFF";
        const blob = new Blob([BOM + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "orders.csv";
        a.click();
        URL.revokeObjectURL(url);
    }

    function resetFilters() {
        setFilters({
            date: "", from: "", to: "",
            method: "", status: "", customer_id: "", keyword: "",
        });
        setPage(1);
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold">รายการออเดอร์</h1>
                {loading && <span className="text-sm text-gray-500">กำลังโหลด…</span>}
                {err && <span className="text-sm text-red-600">{err}</span>}
                <button
                    onClick={exportCSV}
                    className="ml-auto rounded-full border px-3 h-9 hover:bg-gray-50 text-sm"
                >
                    Export CSV
                </button>
            </div>

            {/* แถบสรุปผล + แบ่งหน้า */}
            <div className="rounded-2xl border p-3 flex flex-wrap items-center gap-3">
                <div>ผลลัพธ์ทั้งหมด: <b>{total.toLocaleString("th-TH")}</b> รายการ</div>
                <div>ยอดสุทธิรวมตามเงื่อนไข: <b>฿ {Baht(netSum)}</b></div>
                <div>หน้าที่ {page} / {totalPages}</div>
                <div className="ml-auto flex items-center gap-2">
                    <button
                        disabled={page <= 1}
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        className="rounded-full border px-3 h-9 disabled:opacity-40"
                    >
                        ก่อนหน้า
                    </button>
                    <button
                        disabled={(page * perPage) >= total}
                        onClick={() => setPage(p => p + 1)}
                        className="rounded-full border px-3 h-9 disabled:opacity-40"
                    >
                        ถัดไป
                    </button>
                    <select
                        value={perPage}
                        onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                        className="rounded-full border h-9 px-2"
                    >
                        <option value={10}>10/หน้า</option>
                        <option value={20}>20/หน้า</option>
                        <option value={50}>50/หน้า</option>
                        <option value={100}>100/หน้า</option>
                    </select>
                </div>
            </div>

            {/* แผงกรอง */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 rounded-2xl border p-4">
                <div>
                    <div className="text-xs text-gray-600 mb-1">รายวัน</div>
                    <input
                        type="date" className="w-full h-10 rounded-lg border px-3"
                        value={filters.date}
                        onChange={e => setFilters(f => ({ ...f, date: e.target.value, from: "", to: "" }))}
                    />
                </div>
                <div>
                    <div className="text-xs text-gray-600 mb-1">จากวันที่</div>
                    <input
                        type="date" className="w-full h-10 rounded-lg border px-3"
                        value={filters.from}
                        onChange={e => setFilters(f => ({ ...f, from: e.target.value, date: "" }))}
                    />
                </div>
                <div>
                    <div className="text-xs text-gray-600 mb-1">ถึงวันที่</div>
                    <input
                        type="date" className="w-full h-10 rounded-lg border px-3"
                        value={filters.to}
                        onChange={e => setFilters(f => ({ ...f, to: e.target.value, date: "" }))}
                    />
                </div>
                <div>
                    <div className="text-xs text-gray-600 mb-1">วิธีชำระเงิน</div>
                    <select
                        className="w-full h-10 rounded-lg border px-3"
                        value={filters.method}
                        onChange={e => setFilters(f => ({ ...f, method: e.target.value }))}
                    >
                        <option value="">— ทั้งหมด —</option>
                        <option value="CASH">CASH</option>
                        <option value="QR">QR</option>
                        <option value="CARD">CARD</option>
                    </select>
                </div>
                <div>
                    <div className="text-xs text-gray-600 mb-1">สถานะออเดอร์</div>
                    <select
                        className="w-full h-10 rounded-lg border px-3"
                        value={filters.status}
                        onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
                    >
                        <option value="">— ทั้งหมด —</option>
                        <option value="C">C (สั่งใหม่/รอจ่าย)</option>
                        <option value="F">F (เสร็จสมบูรณ์)</option>
                        <option value="X">X (ยกเลิก)</option>
                    </select>
                </div>
                <div className="md:col-span-2">
                    <div className="text-xs text-gray-600 mb-1">ลูกค้า (รหัส)</div>
                    <input
                        className="w-full h-10 rounded-lg border px-3"
                        placeholder="เช่น C001"
                        value={filters.customer_id}
                        onChange={e => setFilters(f => ({ ...f, customer_id: e.target.value }))}
                    />
                </div>
                <div className="md:col-span-3">
                    <div className="text-xs text-gray-600 mb-1">ค้นหา (รหัสออเดอร์/ชื่อลูกค้า)</div>
                    <input
                        className="w-full h-10 rounded-lg border px-3"
                        value={filters.keyword}
                        onChange={e => setFilters(f => ({ ...f, keyword: e.target.value }))}
                    />
                </div>
                <div className="md:col-span-5 flex gap-2 justify-end">
                    <button
                        onClick={resetFilters}
                        className="rounded-full border px-4 h-10 hover:bg-gray-50 text-sm"
                    >
                        ล้างตัวกรอง
                    </button>
                </div>
            </div>

            {/* ตาราง */}
            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">ออเดอร์</th>
                            <th className="px-4 py-3 text-left">ลูกค้า</th>
                            <th className="px-4 py-3 text-left">วิธีจ่าย</th>
                            <th className="px-4 py-3 text-right">ยอด</th>
                            <th className="px-4 py-3 text-left">ชำระเมื่อ</th>
                            <th className="px-4 py-3 text-left">สถานะ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.length === 0 ? (
                            <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">ไม่มีข้อมูล</td></tr>
                        ) : rows.map(r => (
                            <tr
                                key={r.order_id}
                                className="border-t hover:bg-gray-50 cursor-pointer"
                                onClick={() => openDetail(r.order_id)}
                            >
                                <td className="px-4 py-3">{r.order_id}</td>
                                <td className="px-4 py-3">
                                    {r.customer_name} <span className="text-xs text-gray-500">({r.customer_id})</span>
                                </td>
                                <td className="px-4 py-3">{r.payment_method}</td>
                                <td className="px-4 py-3 text-right">฿ {Baht(r.net_amount)}</td>
                                <td className="px-4 py-3">{r.payment_date ? new Date(r.payment_date).toLocaleString('th-TH') : '-'}</td>
                                <td className="px-4 py-3">{STATUS_TH[r.order_status] || r.order_status}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Dialog รายละเอียดออเดอร์ */}
            <Dialog open={open} onClose={closeDetail} title={`รายละเอียดออเดอร์`}>
                {detailLoading ? (
                    <div className="text-gray-500">กำลังโหลด…</div>
                ) : !detail ? (
                    <div className="text-red-600">ไม่พบข้อมูล</div>
                ) : (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                            <div><b>Order ID:</b> {detail.order?.Order_id}</div>
                            <div><b>Customer:</b> {detail.order?.Customer_id}</div>
                            <div><b>Order Type:</b> {detail.order?.Order_type}</div>
                            <div><b>Status:</b> {STATUS_TH[detail.order?.Order_status] || detail.order?.Order_status}</div>
                            <div><b>Total:</b> ฿ {Baht(detail.order?.Total_price)}</div>
                            <div><b>Ordered at:</b> {detail.order?.Order_date ? new Date(detail.order.Order_date).toLocaleString('th-TH') : '-'}</div>
                        </div>

                        <div className="rounded-xl border overflow-x-auto">
                            <table className="min-w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-3 py-2 text-left">สินค้า</th>
                                        <th className="px-3 py-2 text-right">จำนวน</th>
                                        <th className="px-3 py-2 text-right">ราคา/หน่วย</th>
                                        <th className="px-3 py-2 text-right">รวม</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {detail.items?.map(it => (
                                        <tr key={it.Detail_id} className="border-t">
                                            <td className="px-3 py-2">{it.Product_id}</td>
                                            <td className="px-3 py-2 text-right">{it.Amount}</td>
                                            <td className="px-3 py-2 text-right">฿ {Baht(it.Price_each)}</td>
                                            <td className="px-3 py-2 text-right">฿ {Baht(it.line_total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex flex-wrap gap-2 justify-end">
                            {detail.order?.Order_status !== 'F' && (
                                <button
                                    onClick={() => changeStatus(detail.order.Order_id, 'F')}
                                    className="rounded-full bg-green-600 text-white px-4 h-10 hover:bg-green-700"
                                >
                                    ทำเสร็จสมบูรณ์ (F)
                                </button>
                            )}
                            {detail.order?.Order_status !== 'X' && (
                                <button
                                    onClick={() => changeStatus(detail.order.Order_id, 'X')}
                                    className="rounded-full bg-red-600 text-white px-4 h-10 hover:bg-red-700"
                                >
                                    ยกเลิก (X)
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </Dialog>
        </div>
    );
}
