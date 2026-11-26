"use client";

import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
import Brand from "@/components/Brand";
import { auth } from "@/lib/firebase/client";
import { CATEGORIES, SIZE_PRESETS, isCategory } from "@/lib/catalog/taxonomy";
import { DEPARTMENTS, PRODUCT_LIMITS, TAG_SUGGESTIONS, isDepartment, isDisplayable, type Product } from "@/lib/catalog/types";
import { discountPercent, formatINR } from "@/lib/money";
import { PAYMENT_STATUS_LABELS, describePayment, type PaymentRecord } from "@/lib/payment";
import { ORDER_STATUSES } from "@/lib/orders";
import { ADMIN_IDLE_MINUTES } from "@/lib/admin-session";
import ImageGalleryEditor from "./ImageGalleryEditor";
import StorefrontPanel from "./StorefrontPanel";
import DeliveryPanel from "./DeliveryPanel";
import "./admin.css";

type Order = {
  id: string; customerEmail?: string; customerName?: string; phone?: string;
  address?: { line1?: string; city?: string; state?: string; pincode?: string; postalCode?: string; country?: string };
  mrpTotal?: number; discount?: number; subtotal?: number; shipping?: number; total?: number; status?: string; stockDeducted?: boolean; paymentStatus?: string; payment?: PaymentRecord & { transactionId?: string | null }; razorpayOrderId?: string; paidAfterCancel?: boolean; demo?: boolean; createdAt?: string | null;
  items?: Array<{ name?: string; size?: string; quantity?: number; unitPrice?: number; unitMrp?: number }>;
};
/** Payment status for the admin, flagging paid orders that were cancelled (refund them in the Razorpay dashboard). */
const paymentStatusLabel = (order: Order) =>
  order.status === "cancelled" && order.paymentStatus === "paid" && order.payment?.method === "razorpay" ? "Refund due" : PAYMENT_STATUS_LABELS[order.paymentStatus ?? ""] ?? order.paymentStatus ?? "Unknown";

/** `mrp` is kept as text while editing so the field can be left empty (no discount). */
type ProductDraft = Omit<Product, "id" | "sizes" | "image" | "mrp" | "tag"> & { sizes: string; mrp: string; tag: string };
type Tab = "overview" | "products" | "storefront" | "delivery" | "orders";

const blank: ProductDraft = { name: "", department: "Women", category: "", price: 0, mrp: "", tag: "", color: "", images: [], description: "", sizes: SIZE_PRESETS.women.join(", "), stock: 0, active: true, featured: false };
const sizePresets = [
  { label: "Women XS–XXL", sizes: SIZE_PRESETS.women },
  { label: "Waist 26–36", sizes: SIZE_PRESETS.waist },
  { label: "Blouse 32–42", sizes: SIZE_PRESETS.blouse },
  { label: "Free Size", sizes: SIZE_PRESETS.free },
  { label: "Girls 2–13Y", sizes: SIZE_PRESETS.girls },
];

export default function AdminDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [draft, setDraft] = useState<ProductDraft>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  /** Signs out with a reason shown on the sign-in screen. */
  const endSession = useCallback(async (reason: string) => {
    await signOut(auth).catch(() => undefined);
    setMessage(reason);
  }, []);

  /** Throws the server's message; a rejected session (401) or non-admin account (403) also signs out. */
  const check = useCallback(async (response: Response) => {
    if (response.ok) return;
    const data = await response.json().catch(() => ({}));
    const error = data.error ?? "Request failed.";
    if (response.status === 401 || response.status === 403) await endSession(error);
    throw new Error(error);
  }, [endSession]);

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token ?? ""}`, ...init?.headers } });
    await check(response);
    return response.status === 204 ? null : response.json();
  }, [check]);

  const load = useCallback(async () => {
    try {
      const [nextProducts, nextOrders] = await Promise.all([api("/api/admin/products"), api("/api/admin/orders")]);
      setProducts(nextProducts); setOrders(nextOrders); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load admin data."); }
  }, [api]);

  useEffect(() => onAuthStateChanged(auth, (nextUser) => {
    setUser(nextUser); setReady(true);
    if (nextUser) void load();
    else { setProducts([]); setOrders([]); setTab("overview"); }
  }), [load]);

  // Sign out after a period without any activity on this page.
  useEffect(() => {
    if (!user) return;
    let lastActive = Date.now();
    const markActive = () => { lastActive = Date.now(); };
    const events = ["pointerdown", "keydown", "scroll", "pointermove"] as const;
    events.forEach((name) => window.addEventListener(name, markActive, { passive: true }));
    const timer = window.setInterval(() => {
      if (Date.now() - lastActive > ADMIN_IDLE_MINUTES * 60 * 1000) void endSession(`You were signed out after ${ADMIN_IDLE_MINUTES} minutes without activity.`);
    }, 30_000);
    return () => { events.forEach((name) => window.removeEventListener(name, markActive)); window.clearInterval(timer); };
  }, [user, endSession]);

  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { await signInWithEmailAndPassword(auth, email, password); setPassword(""); }
    catch { setMessage("Sign-in failed. Check your Firebase account and password."); }
    finally { setBusy(false); }
  }

  function edit(product: Product) {
    const department = isDepartment(product.department) ? product.department : "Women";
    setEditingId(product.id);
    // Older products may use a category outside the current list; make the admin pick a new one.
    setDraft({ ...product, mrp: product.mrp ? String(product.mrp) : "", tag: product.tag ?? "", images: product.images.length ? product.images : [product.image].filter(Boolean), department, category: isCategory(department, product.category) ? product.category : "", stock: product.stock ?? 0, active: product.active ?? true, featured: product.featured ?? false, sizes: product.sizes.join(", ") });
    setTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function reset() { setEditingId(null); setDraft(blank); }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.images.length) { setMessage("Add at least one photo."); return; }
    setBusy(true); setMessage("");
    try {
      const payload = { ...draft, image: draft.images[0], price: Number(draft.price), mrp: draft.mrp.trim() ? Number(draft.mrp) : null, tag: draft.tag.trim(), stock: Number(draft.stock), sizes: draft.sizes.split(",").map((size) => size.trim()).filter(Boolean) };
      await api(editingId ? `/api/admin/products/${encodeURIComponent(editingId)}` : "/api/admin/products", { method: editingId ? "PUT" : "POST", body: JSON.stringify(payload) });
      reset(); await load(); setMessage("Product saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save product."); }
    finally { setBusy(false); }
  }

  /** Uploads one image to R2 through the admin API and resolves to its public URL. */
  const uploadImage = useCallback(async (file: File): Promise<string> => {
    const form = new FormData(); form.append("image", file);
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch("/api/admin/upload", { method: "POST", headers: { Authorization: `Bearer ${token ?? ""}` }, body: form });
    await check(response);
    const result = await response.json().catch(() => ({}));
    if (typeof result.url !== "string") throw new Error("Image upload failed.");
    return result.url;
  }, [check]);

  async function toggleFeatured(product: Product, featured: boolean) {
    setProducts((current) => current.map((item) => (item.id === product.id ? { ...item, featured } : item)));
    try { await api(`/api/admin/products/${encodeURIComponent(product.id)}`, { method: "PATCH", body: JSON.stringify({ featured }) }); setMessage(featured ? `${product.name} is now featured.` : `${product.name} is no longer featured.`); }
    catch (error) { setProducts((current) => current.map((item) => (item.id === product.id ? { ...item, featured: !featured } : item))); setMessage(error instanceof Error ? error.message : "Could not update product."); }
  }

  async function remove(product: Product) {
    if (!window.confirm(`Delete ${product.name}?`)) return;
    try { await api(`/api/admin/products/${encodeURIComponent(product.id)}`, { method: "DELETE" }); await load(); setMessage("Product deleted."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not delete product."); }
  }

  async function updateOrder(id: string, status: string) {
    const order = orders.find((item) => item.id === id);
    if (status === "cancelled" && order?.stockDeducted && !window.confirm("Cancel this order? Its items will be added back to stock.")) return;
    try { const result = await api(`/api/admin/orders/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status }) }); await load(); setMessage(result?.message ?? "Order updated."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update order."); }
  }

  if (!ready) return <main className="admin-login admin-loading"><Brand /><p>Loading admin…</p></main>;
  if (!user) {
    return (
      <main className="admin-login">
        <Brand />
        <form onSubmit={login}>
          <p className="eyebrow">Private workspace</p>
          <h1>Admin sign in</h1>
          <p>Manage the collection and follow every order in one place.</p>
          <label>Email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {message && <p className="admin-message" role="alert">{message}</p>}
          <button className="primary-button" disabled={busy}>Sign in →</button>
        </form>
      </main>
    );
  }

  const titles: Record<Tab, string> = { overview: "Overview", products: "Products", storefront: "Storefront", delivery: "Delivery", orders: "Orders" };
  return (
    <main className="admin-shell">
      <header className="admin-header">
        <Brand />
        <span className="admin-header-label">STORE MANAGEMENT</span>
        <button onClick={() => void endSession("You have signed out.")}>Sign out</button>
      </header>
      <div className="admin-layout">
        <nav className="admin-sidebar" aria-label="Admin sections">
          {(Object.keys(titles) as Tab[]).map((key) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{titles[key]}</button>)}
          <Link href="/products">View store ↗</Link>
        </nav>
        <div className="admin-content">
          <div className="admin-title">
            <div><p className="eyebrow">Store management</p><h1>{titles[tab]}</h1></div>
            <button onClick={() => void load()}>Refresh data</button>
          </div>
          {message && <p className="admin-message" role="status">{message}</p>}

          {tab === "overview" && (
            <>
              <div className="admin-stats">
                <article><span>Total orders</span><strong>{orders.length}</strong></article>
                <article><span>Active products</span><strong>{products.filter((item) => item.active).length}</strong></article>
                <article><span>Low stock (≤ 5)</span><strong>{products.filter((item) => item.active && (item.stock ?? 0) <= 5).length}</strong></article>
                <article><span>Sample order value</span><strong>{formatINR(orders.reduce((sum, order) => sum + (Number(order.total) || 0), 0))}</strong></article>
              </div>
              <div className="admin-panel">
                <h2>Recent orders</h2>
                {orders.length ? <OrderTable orders={orders.slice(0, 5)} onStatus={updateOrder} /> : <p>No sample orders yet.</p>}
              </div>
            </>
          )}

          {tab === "products" && (
            <>
              <form className="admin-panel product-form" onSubmit={save}>
                <div className="admin-panel-heading">
                  <h2>{editingId ? "Edit product" : "Add product"}</h2>
                  {editingId && <button type="button" onClick={reset}>Cancel edit</button>}
                </div>
                <div className="admin-form-grid">
                  <label className="wide">Name<input required maxLength={PRODUCT_LIMITS.name} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
                  <label>Department
                    <select required value={draft.department} onChange={(event) => { const department = event.target.value as ProductDraft["department"]; setDraft({ ...draft, department, category: "", sizes: (department === "Girls" ? SIZE_PRESETS.girls : SIZE_PRESETS.women).join(", ") }); }}>
                      {DEPARTMENTS.map((name) => <option key={name}>{name}</option>)}
                    </select>
                  </label>
                  <label>Category
                    <select required value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>
                      <option value="" disabled>Choose category</option>
                      {CATEGORIES[draft.department].map((name) => <option key={name}>{name}</option>)}
                    </select>
                  </label>
                  <label>Selling price (₹)<input required type="number" min="1" step="1" value={draft.price} onChange={(event) => setDraft({ ...draft, price: Number(event.target.value) })} /></label>
                  <label>Original price / MRP (₹) <small>optional</small>
                    <input type="number" min="1" step="1" placeholder="Leave empty for no discount" value={draft.mrp} onChange={(event) => setDraft({ ...draft, mrp: event.target.value })} />
                    <span className={`price-hint ${draft.mrp && Number(draft.mrp) <= Number(draft.price) ? "is-error" : ""}`}>
                      {!draft.mrp ? "Customers see only the selling price." : Number(draft.mrp) <= Number(draft.price) ? "MRP must be higher than the selling price." : `Customers see ${formatINR(Number(draft.mrp))} struck through and “${discountPercent(Number(draft.price), Number(draft.mrp))}% off”.`}
                    </span>
                  </label>
                  <label className="wide">Tag <small>optional · shown on the product photo, e.g. “Festive Offer”</small>
                    <input list="tag-suggestions" maxLength={PRODUCT_LIMITS.tag} placeholder="No tag" value={draft.tag} onChange={(event) => setDraft({ ...draft, tag: event.target.value })} />
                    <datalist id="tag-suggestions">{TAG_SUGGESTIONS.map((tag) => <option key={tag} value={tag} />)}</datalist>
                  </label>
                  <div className="wide size-presets">
                    <span>Quick tags:</span>
                    {TAG_SUGGESTIONS.map((tag) => <button type="button" key={tag} className={draft.tag === tag ? "is-active" : ""} onClick={() => setDraft({ ...draft, tag: draft.tag === tag ? "" : tag })}>{tag}</button>)}
                    {draft.mrp && Number(draft.mrp) > Number(draft.price) && <button type="button" onClick={() => setDraft({ ...draft, tag: `${discountPercent(Number(draft.price), Number(draft.mrp))}% Off` })}>{discountPercent(Number(draft.price), Number(draft.mrp))}% Off</button>}
                  </div>
                  <label>Stock<input required type="number" min="0" step="1" value={draft.stock} onChange={(event) => setDraft({ ...draft, stock: Number(event.target.value) })} /></label>
                  <label>Colour<input required maxLength={PRODUCT_LIMITS.color} value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value })} /></label>
                  <label>Sizes (comma separated)<input required value={draft.sizes} onChange={(event) => setDraft({ ...draft, sizes: event.target.value })} /></label>
                  <div className="wide size-presets">
                    <span>Quick sizes:</span>
                    {sizePresets.map((preset) => <button type="button" key={preset.label} onClick={() => setDraft({ ...draft, sizes: preset.sizes.join(", ") })}>{preset.label}</button>)}
                  </div>
                  <div className="wide">
                    <ImageGalleryEditor images={draft.images} onChange={(images) => setDraft((current) => ({ ...current, images }))} upload={uploadImage} onMessage={setMessage} disabled={busy} />
                  </div>
                  <label className="wide">Description
                    <textarea required maxLength={PRODUCT_LIMITS.description} rows={5} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} aria-describedby="description-count" />
                    <span id="description-count" className={`char-count ${draft.description.length > PRODUCT_LIMITS.description * 0.9 ? "near-limit" : ""}`}>
                      {draft.description.length}/{PRODUCT_LIMITS.description} characters · Customers see the first few lines, with “Read more” for the rest.
                    </span>
                  </label>
                </div>
                <div className="admin-form-actions">
                  <label><input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} /> Active</label>
                  <label><input type="checkbox" checked={draft.featured} onChange={(event) => setDraft({ ...draft, featured: event.target.checked })} /> Featured</label>
                  <button className="primary-button" disabled={busy}>{editingId ? "Save changes" : "Add product"} →</button>
                </div>
              </form>
              <div className="admin-panel">
                <div className="admin-panel-heading">
                  <h2>Catalog ({products.length})</h2>
                </div>
                <div className="admin-table-wrap">
                  <table>
                    <thead><tr><th aria-label="Photo" /><th>Product</th><th>Department</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {products.map((item) => (
                        <tr key={item.id}>
                          <td><div className="table-thumb"><SafeImage src={item.image} alt="" fallbackLabel="" fill sizes="40px" /></div></td>
                          <td>{item.name}{item.images.length > 1 && <small className="table-note"> · {item.images.length} photos</small>}</td><td>{item.department}</td><td>{item.category}</td><td>{formatINR(item.price)}{item.mrp && <small className="table-note"> <s>{formatINR(item.mrp)}</s> · {discountPercent(item.price, item.mrp)}% off</small>}{item.tag && <span className="table-tag">{item.tag}</span>}</td><td>{item.stock ?? "—"}</td><td>{!isDisplayable(item) ? <span className="status-pill warn" title="Needs a name, a price and at least one photo to appear in the store">Incomplete</span> : item.active ? <span className="status-pill ok">Active</span> : <span className="status-pill">Hidden</span>}</td>
                          <td><button onClick={() => edit(item)}>Edit</button><button onClick={() => void remove(item)}>Delete</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!products.length && <div className="admin-empty">No products added yet. Use the form above to add your first product. It will appear in the store as soon as it is saved as Active.</div>}
                </div>
              </div>
            </>
          )}

          {tab === "storefront" && <StorefrontPanel api={api} upload={uploadImage} products={products} onToggleFeatured={toggleFeatured} onMessage={setMessage} />}

          {tab === "delivery" && <DeliveryPanel api={api} onMessage={setMessage} />}

          {tab === "orders" && (
            <div className="admin-panel">
              <h2>All orders ({orders.length})</h2>
              <p>Orders deduct stock when placed. Cancelling an order returns its items to stock. Online payments go through Razorpay and are marked paid once verified. Unpaid online orders are cancelled after 30 minutes and their stock returned. Refund cancelled paid orders from the Razorpay dashboard.</p>
              {orders.length ? <OrderTable orders={orders} onStatus={updateOrder} /> : <div className="admin-empty">No orders to display.</div>}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function OrderTable({ orders, onStatus }: { orders: Order[]; onStatus: (id: string, status: string) => void }) {
  return (
    <div className="admin-table-wrap">
      <table>
        <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>
                <strong>#{order.id.slice(0, 8)}</strong>
                <details className="order-details">
                  <summary>View details</summary>
                  <div>
                    <p><b>Customer:</b> {order.customerName} · {order.customerEmail} · {order.phone}</p>
                    <p><b>Ship to:</b> {[order.address?.line1, order.address?.city, order.address?.state, order.address?.pincode ?? order.address?.postalCode, order.address?.country].filter(Boolean).join(", ")}</p>
                    <p><b>Items:</b> {order.items?.map((item) => `${item.name} (${item.size}) × ${item.quantity}`).join(", ")}</p>
                    <p>{Number(order.discount) > 0 && <><b>MRP:</b> {formatINR(Number(order.mrpTotal) || 0)} · <b>Discount:</b> −{formatINR(Number(order.discount))} · </>}<b>Subtotal:</b> {formatINR(Number(order.subtotal) || 0)} · <b>Delivery:</b> {Number(order.shipping) ? formatINR(Number(order.shipping)) : "Free"} · <b>Total:</b> {formatINR(Number(order.total) || 0)}</p>
                    <p><b>Payment:</b> {paymentStatusLabel(order)}{order.payment ? <> · {describePayment(order.payment)}</> : null}{order.payment?.transactionId ? <> · <b>Payment ID:</b> {order.payment.transactionId}</> : null}{order.razorpayOrderId ? <> · <b>Razorpay order:</b> {order.razorpayOrderId}</> : null}{order.demo ? " · Demo order" : ""}</p>
                  </div>
                </details>
              </td>
              <td>{order.customerName || order.customerEmail || "—"}</td>
              <td>{order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN") : "—"}</td>
              <td>{order.items?.reduce((sum, item) => sum + (item.quantity ?? 0), 0) ?? "—"}</td>
              <td>{formatINR(Number(order.total) || 0)}<br /><small>{paymentStatusLabel(order)}</small></td>
              <td>
                <select value={order.status ?? "pending"} onChange={(event) => onStatus(order.id, event.target.value)}>
                  {ORDER_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
