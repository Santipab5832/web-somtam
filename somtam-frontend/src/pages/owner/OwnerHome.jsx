// src/pages/owner/OwnerHome.jsx
export default function OwnerHome() {
    return (
        <div className="p-6">
            <h1 className="text-2xl font-semibold mb-3">หลังบ้าน: เจ้าของร้าน</h1>
            <p className="text-gray-700">
                หน้านี้จะใช้รวมลิงก์ไปจัดการสินค้า / พนักงาน / โปรโมชั่น / รายงาน ฯลฯ
            </p>
            <div className="mt-4 rounded-2xl border p-4">
                <ul className="list-disc pl-6 space-y-1">
                    <li>จัดการสินค้า</li>
                    <li>พนักงาน</li>
                    <li>โปรโมชั่น</li>
                    <li>รายงานยอดขาย / รายงานโปรโมชัน</li>
                </ul>
            </div>
        </div>
    );
}
