export default function MobileSidebar({
  open,
  onClose,
  categories = [],
  activeKey,
  onSelect,
}) {
  return (
    <>
      {/* ฉากหลัง */}
      <div
        className={`fixed inset-0 z-50 bg-black/40 transition-opacity duration-200 md:hidden
        ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />

      {/* แผงลิ้นชัก */}
      <aside
        className={`fixed left-0 top-0 z-50 h-full w-72 max-w-[80%] md:hidden
        bg-orange-50 shadow-xl border-r
        transition-transform duration-200
        ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between px-4 h-16 border-b bg-white/70">
          <div className="text-sm font-medium text-gray-700">หมวดหมู่</div>
          <button
            onClick={onClose}
            className="rounded-md px-3 py-1.5 bg-black/5 hover:bg-black/10"
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        <ul className="p-3 space-y-2">
          {categories.map((cat) => {
            const active = activeKey === cat.key;
            return (
              <li key={cat.key}>
                <button
                  onClick={() => { onSelect?.(cat.key); onClose?.(); }}
                  className={[
                    "w-full rounded-full px-4 py-2 text-left transition border",
                    active
                      ? "bg-red-600 text-white border-red-600"
                      : "bg-white hover:bg-white border-gray-200"
                  ].join(" ")}
                >
                  {cat.label}
                </button>
              </li>
            );
          })}
          <li>
            <button
              onClick={() => { onSelect?.('reserve'); onClose?.(); }}
              className="w-full rounded-full px-4 py-2 text-left transition border bg-white hover:bg-white border-gray-200"
            >
              จองโต๊ะ
            </button>
          </li>
        </ul>
      </aside>
    </>
  );
}
