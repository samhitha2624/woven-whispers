import SafeImage from "@/components/SafeImage";
import type { Product } from "@/lib/catalog/types";
import { discountPercent, formatINR } from "@/lib/money";
import Price from "./Price";

export default function ProductCard({ product, onSelect }: { product: Product; onSelect: (product: Product) => void }) {
  const soldOut = product.stock === 0;
  return (
    <button className="product-card" onClick={() => onSelect(product)} aria-label={`View ${product.name}, ${formatINR(product.price)}${product.mrp ? `, ${discountPercent(product.price, product.mrp)}% off` : ""}`}>
      <div className="product-image">
        <SafeImage src={product.image} alt={product.name} fill sizes="(max-width: 700px) 50vw, 25vw" />
        {product.images[1] && <SafeImage className="product-image-alt" src={product.images[1]} alt="" fallbackLabel="" fill sizes="(max-width: 700px) 50vw, 25vw" />}
        {product.images.length > 1 && <span className="photo-count">{product.images.length} photos</span>}
        {/* One badge at a time: sold out beats the admin tag, which beats "Featured". */}
        {soldOut ? <span className="badge badge-muted">Sold out</span> : product.tag ? <span className="badge badge-tag">{product.tag}</span> : product.featured && <span className="badge">Featured</span>}
        <span className="quick-view">Quick view</span>
      </div>
      <div className="product-meta">
        <p className="product-category">{product.department === "Girls" ? `Girls · ${product.category}` : product.category}</p>
        <h3>{product.name}</h3>
        <p className="product-price"><Price price={product.price} mrp={product.mrp} size="sm" /></p>
      </div>
    </button>
  );
}
