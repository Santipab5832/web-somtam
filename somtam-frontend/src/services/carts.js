import api from "../lib/api";

/* ========= Helpers ========= */

function hasToken() {
  return !!localStorage.getItem("somtam_token");
}

// อ่าน customer_id จาก localStorage (รองรับหลายรูปแบบ)
function getAuthCustomerId() {
  const legacy =
    localStorage.getItem("somtam_user_id") ||
    localStorage.getItem("somtam_customer_id");
  try {
    const auth = JSON.parse(localStorage.getItem("auth") || "null");
    return (
      legacy ||
      auth?.user?.Customer_id ||
      auth?.user?.customer_id ||
      auth?.user?.id ||
      null
    );
  } catch {
    return legacy || null;
  }
}

// สร้าง cart_id สั้น (≤ 5 ตัว: CT + 3 ตัว)
function genShortCartId(customerId) {
  const clean = String(customerId).replace(/[^A-Za-z0-9]/g, "");
  const tail = clean.slice(-1).toUpperCase() || "0";
  const rnd = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `CT${tail}${rnd}`; // 5 ตัวอักษร
}

/* ========= Recovery helpers (ใช้เฉพาะตอนมี token เท่านั้น) ========= */

async function tryRecoverCartFromLocalKeys(customerId) {
  if (!hasToken()) return null; // 🚫 ห้ามกู้ถ้าไม่ล็อกอิน
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith("cart:")) continue;
    const cid = localStorage.getItem(k);
    if (!cid) continue;
    try {
      const r = await api.get(`/carts/${encodeURIComponent(cid)}`);
      const cart = r.data || {};
      const cartCustomer =
        cart.customer_id || cart.Customer_id || cart.customer || null;
      if (cartCustomer != null && String(cartCustomer) === String(customerId)) {
        localStorage.setItem(`cart:${customerId}`, cid);
        return cart;
      }
      if ((cart.items && cart.items.length > 0) || cart.cart_id === cid) {
        localStorage.setItem(`cart:${customerId}`, cid);
        return cart;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

async function tryFindCartByCustomer(customerId) {
  if (!hasToken()) return null; // 🚫 ห้ามค้นหาถ้าไม่ล็อกอิน
  const paths = [
    `/carts/by-customer/${encodeURIComponent(customerId)}`,
    `/carts/customer/${encodeURIComponent(customerId)}`,
    `/carts?customer_id=${encodeURIComponent(customerId)}`,
  ];
  for (const p of paths) {
    try {
      const r = await api.get(p);
      const data = r.data;
      let cart = null;

      if (Array.isArray(data)) {
        cart =
          data.find((c) => Array.isArray(c?.items) && c.items.length > 0) ||
          data[0];
      } else {
        cart = data?.cart || data;
      }

      if (cart) {
        const cid = cart.cart_id || cart.Cart_id || cart.id;
        if (cid) {
          localStorage.setItem(`cart:${customerId}`, cid);
          return cart;
        }
      }
    } catch {
      // next
    }
  }
  return null;
}

/* ========= API หลัก ========= */

// สร้าง/ยืนยันว่ามี cart แล้ว และคืน cart_id (≤5)
export async function createOrEnsureCart() {
  if (!hasToken()) throw new Error("กรุณาเข้าสู่ระบบก่อน");
  const customerId = getAuthCustomerId();
  if (!customerId) throw new Error("กรุณาเข้าสู่ระบบก่อน");

  const key = `cart:${customerId}`;
  let cartId = localStorage.getItem(key) || "";

  if (!cartId || cartId.length > 5) {
    cartId = genShortCartId(customerId);
    await api.post("/carts", { cart_id: cartId, customer_id: String(customerId) });
    localStorage.setItem(key, cartId);
    return cartId;
  }

  try {
    await api.get(`/carts/${encodeURIComponent(cartId)}`);
    return cartId;
  } catch {
    cartId = genShortCartId(customerId);
    await api.post("/carts", { cart_id: cartId, customer_id: String(customerId) });
    localStorage.setItem(key, cartId);
    return cartId;
  }
}

// เพิ่มสินค้าเข้าตะกร้า
export async function addItem(product_id, amount = 1, price_each) {
  if (!hasToken()) throw new Error("กรุณาเข้าสู่ระบบก่อน");
  const cart_id = await createOrEnsureCart();
  const body = {
    product_id: String(product_id),
    amount: Number(amount) || 1,
  };
  if (price_each !== undefined && price_each !== null) {
    body.price_each = Number(price_each);
  }
  await api.post(`/carts/${encodeURIComponent(cart_id)}/items`, body);
  window.dispatchEvent(new Event("cart:changed"));
}

// อ่าน cart ปัจจุบันของผู้ใช้ (ถ้าไม่ล็อกอิน → คืน null ทันที)
export async function getCart() {
  if (!hasToken()) return null; // ✅ กันหลอนตอนยังไม่ล็อกอิน
  const customerId = getAuthCustomerId();
  if (!customerId) return null;

  const key = `cart:${customerId}`;
  let cartId = localStorage.getItem(key);

  if (!cartId) {
    const recovered = await tryRecoverCartFromLocalKeys(customerId);
    if (recovered) return recovered;
    const found = await tryFindCartByCustomer(customerId);
    if (found) return found;
    return null;
  }

  const r = await api.get(`/carts/${encodeURIComponent(cartId)}`);
  return r.data;
}

/* ========= Shims / Utils ========= */

export function getLocalCartId() {
  const customerId = getAuthCustomerId();
  if (!customerId) return null;
  return localStorage.getItem(`cart:${customerId}`) || null;
}

export function setLocalCartId(cartId) {
  const customerId = getAuthCustomerId();
  if (!customerId) return;
  if (!cartId) {
    localStorage.removeItem(`cart:${customerId}`);
  } else {
    if (String(cartId).length <= 5) {
      localStorage.setItem(`cart:${customerId}`, String(cartId));
    } else {
      localStorage.removeItem(`cart:${customerId}`);
    }
  }
}

export async function createCart() {
  if (!hasToken()) throw new Error("กรุณาเข้าสู่ระบบก่อน");
  const customerId = getAuthCustomerId();
  if (!customerId) throw new Error("กรุณาเข้าสู่ระบบก่อน");
  const cartId = genShortCartId(customerId);
  await api.post("/carts", { cart_id: cartId, customer_id: String(customerId) });
  localStorage.setItem(`cart:${customerId}`, cartId);
  window.dispatchEvent(new Event("cart:changed"));
  return { cart_id: cartId };
}

export function clearCartLocal() {
  const customerId = getAuthCustomerId();
  if (!customerId) return;
  localStorage.removeItem(`cart:${customerId}`);
  window.dispatchEvent(new Event("cart:changed"));
}

// ✅ ล้างคีย์ตะกร้าของทุก user (ใช้ตอน logout)
export function clearAllCartLocals() {
  const toRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("cart:")) {
      toRemove.push(k);
    }
  }
  toRemove.forEach((k) => localStorage.removeItem(k));
  window.dispatchEvent(new Event("cart:changed"));
}

export async function getCartCount() {
  try {
    if (!hasToken()) return 0; // ✅ ถ้าไม่ล็อกอิน → 0 เสมอ
    const c = await getCart();
    return Array.isArray(c?.items) ? c.items.length : 0;
  } catch {
    return 0;
  }
}
