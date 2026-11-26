"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import SafeImage from "@/components/SafeImage";
import { CATEGORIES } from "@/lib/catalog/taxonomy";
import { DEPARTMENTS, type Department, type Product } from "@/lib/catalog/types";
import { DEFAULT_DELIVERY, deliveryHighlight, type DeliverySettings } from "@/lib/delivery";
import { formatINR } from "@/lib/money";
import { DEFAULT_STOREFRONT_SETTINGS, type StorefrontSettings } from "@/lib/storefront-settings";
import ProductCard from "./ProductCard";
import ProductModal from "./ProductModal";
import CartDrawer, { type CartItem } from "./CartDrawer";
import CheckoutModal from "./CheckoutModal";
import EmptyState from "./EmptyState";
import { SiteFooter, SiteHeader, catalogHref } from "./SiteChrome";
import { ArrowIcon, MapPinIcon, ReturnIcon, SearchIcon, TruckIcon } from "./icons";
import "./storefront.css";

type DepartmentFilter = Department | "All";
type StorefrontProps = {
  products: Product[];
  /** "error" when the server could not load products; an empty "ok" list means nothing has been added yet. */
  catalogStatus?: "ok" | "error";
  settings?: StorefrontSettings;
  /** Delivery charges set by the admin. */
  delivery?: DeliverySettings;
  mode?: "home" | "catalog";
  initialDepartment?: DepartmentFilter;
  initialCategory?: string;
};

const BAG_KEY = "woven-whispers-bag";
/** Categories shown first on the home page; others with products fill any remaining slots. */
const HOME_CATEGORIES: Record<Department, string[]> = {
  Women: ["Sarees", "Kurtas & Kurtis", "Salwar Suits", "Lehengas", "Dresses", "Tops & T-shirts"],
  Girls: ["Frocks & Dresses", "Ethnic Wear", "Party Wear", "Tops & T-shirts", "Nightwear", "Winterwear"],
};
const departmentLabel = (name: Department) => (name === "Girls" ? "girls'" : "women's");

function readSavedBag(): CartItem[] {
  try {
    const saved = JSON.parse(localStorage.getItem(BAG_KEY) ?? "[]");
    return Array.isArray(saved)
      ? saved.filter((item) => item && typeof item.id === "string" && typeof item.size === "string" && Number.isInteger(item.quantity) && item.quantity > 0)
      : [];
  } catch {
    return []; // Corrupt or blocked storage: start with an empty bag.
  }
}

export default function Storefront({ products: catalog, catalogStatus = "ok", settings = DEFAULT_STOREFRONT_SETTINGS, delivery = DEFAULT_DELIVERY, mode = "home", initialDepartment = "All", initialCategory = "All" }: StorefrontProps) {
  const router = useRouter();
  const departmentsWithProducts = DEPARTMENTS.filter((name) => catalog.some((item) => item.department === name));
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [cartNotice, setCartNotice] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [department, setDepartment] = useState<DepartmentFilter>(initialDepartment);
  const [category, setCategory] = useState(initialCategory);
  const [size, setSize] = useState("All");
  const [sort, setSort] = useState("featured");
  const [search, setSearch] = useState("");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [homeDepartment, setHomeDepartment] = useState<Department>(departmentsWithProducts[0] ?? "Women");

  useEffect(() => {
    // Restore the bag after hydration so the server and first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCart(readSavedBag());
    setCartReady(true);
  }, []);
  useEffect(() => {
    if (!cartReady) return;
    try { localStorage.setItem(BAG_KEY, JSON.stringify(cart)); } catch { /* Storage full or blocked: the bag still works for this visit. */ }
  }, [cart, cartReady]);

  // Refresh bag items from the live catalog and flag anything that can no longer be ordered as saved.
  // If the catalog failed to load we can't tell, so items pass through and the server re-checks at checkout.
  const bag = useMemo<CartItem[]>(() => cart.map((item) => {
    const latest = catalog.find((product) => product.id === item.id);
    if (!latest) return catalogStatus === "ok" ? { ...item, issue: "No longer available" } : item;
    const merged: CartItem = { ...item, ...latest, size: item.size, quantity: item.quantity, maxQuantity: latest.stock };
    if (!latest.sizes.includes(item.size)) return { ...merged, issue: `Size ${item.size} is no longer available` };
    if (!latest.stock) return { ...merged, issue: "Sold out" };
    if (item.quantity > latest.stock) return { ...merged, issue: `Only ${latest.stock} left. Please reduce the quantity.` };
    return merged;
  }), [cart, catalog, catalogStatus]);
  const bagCount = bag.reduce((sum, item) => sum + item.quantity, 0);
  const orderable = bag.filter((item) => !item.issue);

  const inDepartment = catalog.filter((item) => department === "All" || item.department === department);
  const categories = ["All", ...(department === "All" ? new Set(catalog.map((item) => item.category)) : CATEGORIES[department].filter((name) => inDepartment.some((item) => item.category === name)))];
  const sizes = ["All", ...new Set(inDepartment.flatMap((item) => item.sizes))];
  const priceCeiling = Math.max(500, Math.ceil(Math.max(0, ...catalog.map((item) => item.price)) / 500) * 500);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = catalog.filter((item) =>
      (department === "All" || item.department === department) &&
      (category === "All" || item.category === category) &&
      (size === "All" || item.sizes.includes(size)) &&
      (maxPrice === null || item.price <= maxPrice) &&
      `${item.name} ${item.department} ${item.category} ${item.color}`.toLowerCase().includes(query));
    if (sort === "price-low") list.sort((a, b) => a.price - b.price);
    if (sort === "price-high") list.sort((a, b) => b.price - a.price);
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "featured") list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    return mode === "home" ? list.slice(0, 8) : list;
  }, [catalog, department, category, size, maxPrice, search, sort, mode]);

  // Home page category tiles: only categories that actually have products, preferred ones first.
  const homeTiles = [...new Set([...HOME_CATEGORIES[homeDepartment], ...CATEGORIES[homeDepartment]])]
    .map((name) => {
      const matches = catalog.filter((item) => item.department === homeDepartment && item.category === name);
      // Prefer a photo that isn't already shown in "Featured styles" below.
      return { name, cover: matches.find((item) => !visible.includes(item)) ?? matches[0] };
    })
    .filter((tile) => tile.cover)
    .slice(0, 6);

  function chooseDepartment(next: DepartmentFilter) {
    setDepartment(next);
    setCategory("All");
    setSize("All");
  }
  function clearFilters() {
    setCategory("All");
    setSize("All");
    setSearch("");
    setMaxPrice(null);
  }
  function addToCart(product: Product, selectedSize: string) {
    const existing = cart.find((item) => item.id === product.id && item.size === selectedSize);
    const limit = product.stock ?? 0;
    if (existing && existing.quantity >= limit) {
      setCartNotice(`You already have all ${limit} available of ${product.name} (size ${selectedSize}) in your bag.`);
    } else {
      setCartNotice("");
      setCart((current) => existing
        ? current.map((item) => (item.id === product.id && item.size === selectedSize ? { ...item, quantity: item.quantity + 1 } : item))
        : [...current, { ...product, size: selectedSize, quantity: 1 }]);
    }
    setSelected(null);
    setCartOpen(true);
  }
  function updateQuantity(id: string, selectedSize: string, change: number) {
    setCartNotice("");
    setCart((current) => current
      .map((item) => (item.id === id && item.size === selectedSize ? { ...item, quantity: item.quantity + change } : item))
      .filter((item) => item.quantity > 0));
  }
  function removeItem(id: string, selectedSize: string) {
    setCartNotice("");
    setCart((current) => current.filter((item) => !(item.id === id && item.size === selectedSize)));
  }

  const grid = <div className="product-grid">{visible.map((item, index) => <ProductCard key={item.id} product={item} onSelect={setSelected} eager={index < 4} />)}</div>;
  const pageTitle = department === "All" ? "All clothing" : department === "Girls" ? "Girls' clothing" : "Women's clothing";
  const loadError = catalogStatus === "error";
  const noProducts = !loadError && catalog.length === 0;

  const catalogBody = () => {
    if (loadError) {
      return <EmptyState tone="error" title="We couldn't load our collection" message="Something went wrong on our side. Please try again in a moment." retry actions={[{ label: "Back to home", href: "/" }]} />;
    }
    if (noProducts) {
      return <EmptyState title="No products added yet" message="Our collection is being prepared. Please check back soon for sarees, kurtas, dresses and more." actions={[{ label: "Back to home", href: "/" }]} />;
    }
    if (department !== "All" && inDepartment.length === 0) {
      const other = departmentsWithProducts.find((name) => name !== department);
      return (
        <EmptyState
          title={`No ${departmentLabel(department)} styles yet`}
          message="We're adding new pieces soon. In the meantime, take a look at the rest of the collection."
          actions={[...(other ? [{ label: `Shop ${other.toLowerCase()}`, onClick: () => chooseDepartment(other) }] : []), { label: "View all clothing", onClick: () => chooseDepartment("All") }]}
        />
      );
    }
    const categoryIsEmpty = category !== "All" && !inDepartment.some((item) => item.category === category);
    return (
      <div className="catalog-layout">
        <aside className="catalog-filters" aria-label="Filters">
          <div className="filter-group">
            <label className="search-field" htmlFor="search">
              <SearchIcon size={16} />
              <input id="search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search sarees, kurtas…" />
            </label>
          </div>
          <div className="filter-group">
            <h3>Category</h3>
            <ul className="category-list">
              {categories.map((value) => (
                <li key={value}><button className={category === value ? "active" : ""} onClick={() => setCategory(value)}>{value === "All" ? "All categories" : value}</button></li>
              ))}
            </ul>
          </div>
          {sizes.length > 1 && (
            <div className="filter-group">
              <h3>Size</h3>
              <select value={size} onChange={(event) => setSize(event.target.value)} aria-label="Size">
                {sizes.map((value) => <option key={value} value={value}>{value === "All" ? "All sizes" : value}</option>)}
              </select>
            </div>
          )}
          {priceCeiling > 500 && (
            <div className="filter-group">
              <h3>Price <strong>{maxPrice === null ? "Any" : `Up to ${formatINR(maxPrice)}`}</strong></h3>
              <input type="range" min="500" max={priceCeiling} step="500" value={maxPrice ?? priceCeiling} aria-label="Maximum price" onChange={(event) => { const value = Number(event.target.value); setMaxPrice(value >= priceCeiling ? null : value); }} />
            </div>
          )}
          <button className="text-link" onClick={clearFilters}>Clear all filters</button>
        </aside>
        <div className="catalog-results">
          <div className="catalog-toolbar">
            <span>Showing {visible.length} of {inDepartment.length}</span>
            <label>Sort by
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="featured">Featured</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="name">Name</option>
              </select>
            </label>
          </div>
          {visible.length ? grid : categoryIsEmpty ? (
            <EmptyState compact title={`Nothing in ${category} yet`} message="New pieces are on their way. Browse other categories in the meantime." actions={[{ label: "See all categories", onClick: clearFilters }]} />
          ) : (
            <EmptyState compact title="No styles match your filters" message="Try a different size, category or price, or clear your search." actions={[{ label: "Clear filters", onClick: clearFilters }]} />
          )}
        </div>
      </div>
    );
  };

  return (
    <main className="store">
      <SiteHeader bagCount={bagCount} onOpenBag={() => setCartOpen(true)} delivery={delivery} />

      {mode === "home" ? (
        <>
          <section className="hero">
            <div className="hero-copy">
              <p className="eyebrow">Women &amp; girls · Delivered across India</p>
              <h1>Wear the kind of beauty people <em>whisper about.</em></h1>
              <p className="hero-description">Handpicked sarees, kurtas, lehengas and dresses for women, and comfortable, colourful styles for girls.</p>
              <div className="hero-actions">
                <Link className="primary-button" href={catalogHref("Women")}>Shop women <ArrowIcon /></Link>
                <Link className="secondary-button" href={catalogHref("Girls")}>Shop girls</Link>
              </div>
            </div>
            <div className="hero-media">
              <SafeImage src={settings.heroImage} alt={settings.heroImageAlt} fallbackLabel="" fill preload sizes="(max-width: 900px) 100vw, 55vw" />
            </div>
          </section>

          <section className="perks" aria-label="Why shop with us">
            <div><TruckIcon /><p><strong>{deliveryHighlight(delivery)[0]}</strong><span>{deliveryHighlight(delivery)[1]}</span></p></div>
            <div><MapPinIcon /><p><strong>All-India shipping</strong><span>Every state and union territory</span></p></div>
            <div><ReturnIcon /><p><strong>Easy returns</strong><span>Hassle-free on unused items</span></p></div>
          </section>

          {loadError || noProducts ? (
            <section className="section">
              {loadError
                ? <EmptyState tone="error" title="We couldn't load our collection" message="Something went wrong on our side. Please try again in a moment." retry />
                : <EmptyState title="No products added yet" message="Our collection is being prepared. Please check back soon for sarees, kurtas, dresses and more." actions={[{ label: "Read our story", href: "#story" }]} />}
            </section>
          ) : (
            <>
              {homeTiles.length > 0 && (
                <section className="section">
                  <div className="section-heading">
                    <div><p className="eyebrow">Shop by category</p><h2>Find what you love</h2></div>
                    {departmentsWithProducts.length > 1 && (
                      <div className="department-tabs" role="tablist" aria-label="Choose department">
                        {departmentsWithProducts.map((name) => (
                          <button key={name} role="tab" aria-selected={homeDepartment === name} className={homeDepartment === name ? "active" : ""} onClick={() => setHomeDepartment(name)}>
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="category-tiles">
                    {homeTiles.map(({ name, cover }) => (
                      <Link key={name} href={catalogHref(homeDepartment, name)} className="category-tile">
                        <div className="category-tile-image"><SafeImage src={cover?.image} alt="" fallbackLabel="" fill sizes="(max-width: 800px) 33vw, 16vw" /></div>
                        <span>{name}</span>
                      </Link>
                    ))}
                  </div>
                  <Link className="text-link category-more" href={catalogHref(homeDepartment)}>View all {departmentLabel(homeDepartment)} clothing <ArrowIcon /></Link>
                </section>
              )}

              <section className="section">
                <div className="section-heading">
                  <div><p className="eyebrow">Handpicked for you</p><h2>{visible.some((item) => item.featured) ? "Featured styles" : "New in"}</h2></div>
                  <Link className="text-link" href="/products">Shop all products <ArrowIcon /></Link>
                </div>
                {grid}
              </section>
            </>
          )}

          <section className="story" id="story">
            <div className="story-media"><SafeImage src={settings.storyImage} alt={settings.storyImageAlt} fallbackLabel="" fill sizes="(max-width: 800px) 100vw, 50vw" /></div>
            <div className="story-copy">
              <p className="eyebrow">Our story</p>
              <h2>For every woman, and every girl.</h2>
              <p>From handloom sarees to school-day frocks, we choose honest fabrics and easy fits that feel good from morning to night.</p>
              <p>Every order is packed with care and delivered to your doorstep, wherever you are in India.</p>
              <Link className="primary-button" href="/products">Explore the collection <ArrowIcon /></Link>
            </div>
          </section>
        </>
      ) : (
        <section className="catalog-page">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link><span>/</span><Link href="/products">Shop</Link>
            {department !== "All" && <><span>/</span><span>{department}</span></>}
          </nav>
          <div className="catalog-intro">
            <div>
              <h1>{category === "All" ? pageTitle : category}</h1>
              <p>{loadError || noProducts || inDepartment.length === 0 ? "Delivered across India" : `${visible.length} ${visible.length === 1 ? "style" : "styles"} · Delivered across India`}</p>
            </div>
            {!loadError && !noProducts && (
              <div className="department-tabs" role="tablist" aria-label="Department">
                {(["All", ...DEPARTMENTS] as DepartmentFilter[]).map((name) => (
                  <button key={name} role="tab" aria-selected={department === name} className={department === name ? "active" : ""} onClick={() => chooseDepartment(name)}>
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>
          {catalogBody()}
        </section>
      )}

      <SiteFooter delivery={delivery} />
      {selected && <ProductModal key={selected.id} product={selected} delivery={delivery} onClose={() => setSelected(null)} onAdd={addToCart} />}
      {cartOpen && (
        <CartDrawer
          cart={bag}
          notice={cartNotice}
          onClose={() => { setCartOpen(false); setCartNotice(""); }}
          onQuantity={updateQuantity}
          onRemove={removeItem}
          onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }}
          delivery={delivery}
        />
      )}
      {checkoutOpen && <CheckoutModal cart={orderable} delivery={delivery} onClose={() => setCheckoutOpen(false)} onPlaced={() => { setCart((current) => current.filter((item) => !orderable.some((ordered) => ordered.id === item.id && ordered.size === item.size))); router.refresh(); }} />}
    </main>
  );
}
