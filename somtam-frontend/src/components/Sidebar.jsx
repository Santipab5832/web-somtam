export default function Sidebar({ categories = [], activeKey, onSelect }) {
    return (
        <aside
            className="
        hidden md:flex md:flex-col
        sticky top-16 h-[calc(100vh-4rem)]
        overflow-y-auto border-r bg-orange-50/40
      "
        >
            <div className="px-5 py-4 text-sm font-medium text-gray-600">หมวดหมู่</div>

            <ul className="space-y-2 px-3">
                {categories.map((cat) => {
                    const active = activeKey === cat.key;
                    return (
                        <li key={cat.key}>
                            <button
                                onClick={() => onSelect?.(cat.key)}
                                className={[
                                    "w-full rounded-full px-4 py-2 text-left transition border",
                                    active
                                        ? "bg-red-600 text-white border-red-600"
                                        : "bg-white/70 hover:bg-white border-gray-200"
                                ].join(" ")}
                            >
                                {cat.label}
                            </button>
                        </li>
                    );
                })}
            </ul>

            <div className="mt-6 px-3 pb-6">
                <button
                    onClick={() => onSelect?.('reserve')}
                    className="w-full rounded-full px-4 py-2 text-left transition border bg-white/70 hover:bg-white border-gray-200"
                >
                    จองโต๊ะ
                </button>
            </div>
        </aside>
    );
}
