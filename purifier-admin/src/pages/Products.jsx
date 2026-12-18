import { useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebase";

const emptyProduct = { name: "", category: "", description: "", retailPrice: "", imageUrl: "" };

function ProductImage({ imageUrl, name }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="product-catalog-image">
      {imageUrl && !failed ? (
        <img src={imageUrl} alt={name} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <div className="product-image-placeholder" aria-label="Product image unavailable">
          <span>Image unavailable</span>
        </div>
      )}
    </div>
  );
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState("name-asc");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  useEffect(() => {
    document.title = "Products | PureFlow";
    return onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        setProducts(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
        setLoading(false);
      },
      (snapshotError) => {
        setError(snapshotError.message);
        setLoading(false);
      }
    );
  }, []);

  const save = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    setSaving(true);
    try {
      const id = editingId || doc(collection(db, "products")).id;
      await setDoc(doc(db, "products", id), {
        name: form.name.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        retailPrice: Number(form.retailPrice),
        imageUrl: form.imageUrl.trim(),
      }, { merge: true });
      setForm(emptyProduct);
      setEditingId("");
    } finally {
      setSaving(false);
    }
  };

  const edit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name || "",
      category: product.category || "",
      description: product.description || "",
      retailPrice: product.retailPrice ?? "",
      imageUrl: product.imageUrl || "",
    });
  };

  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))].sort();
  const visibleProducts = products
    .filter((product) => {
      const query = search.trim().toLowerCase();
      const price = Number(product.retailPrice || 0);
      return (!query || [product.name, product.category, product.description].some((value) => String(value || "").toLowerCase().includes(query)))
        && (!categoryFilter || product.category === categoryFilter)
        && (minPrice === "" || price >= Number(minPrice))
        && (maxPrice === "" || price <= Number(maxPrice));
    })
    .sort((a, b) => {
      if (sort === "price-asc") return Number(a.retailPrice || 0) - Number(b.retailPrice || 0);
      if (sort === "price-desc") return Number(b.retailPrice || 0) - Number(a.retailPrice || 0);
      if (sort === "category-asc") return String(a.category || "").localeCompare(String(b.category || ""));
      return String(a.name || "").localeCompare(String(b.name || ""));
    });

  return (
    <div className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">Catalog</p><h1>Products</h1></div>
        <div className="header-count"><strong>{products.length}</strong><span>Products total</span></div>
      </header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <form className="product-form" onSubmit={save}>
        {Object.entries({
          name: "Name",
          category: "Category",
          retailPrice: "Retail price",
          imageUrl: "Cloudinary image URL",
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type={key === "retailPrice" ? "number" : "text"}
              value={form[key]}
              onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
              required={key !== "imageUrl"}
            />
          </label>
        ))}
        <label className="product-description">
          Description
          <textarea
            value={form.description}
            onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            required
          />
        </label>
        <button className="primary-button product-submit" type="submit" disabled={saving}>
          {saving ? "Saving..." : editingId ? "Update product" : "Add product"}
        </button>
      </form>
      <div className="list-toolbar">
        <input aria-label="Search products" placeholder="Search products..." value={search} onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="Filter products by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
          <option value="">All categories</option>
          {categories.map((category) => <option value={category} key={category}>{category}</option>)}
        </select>
        <select aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="name-asc">Name A-Z</option>
          <option value="category-asc">Category A-Z</option>
          <option value="price-asc">Price low to high</option>
          <option value="price-desc">Price high to low</option>
        </select>
        <div className="price-range-filter" role="group" aria-label="Filter products by price range">
          <label>
            <span>Min price</span>
            <input type="number" min="0" inputMode="decimal" placeholder="No minimum" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
          </label>
          <label>
            <span>Max price</span>
            <input type="number" min="0" inputMode="decimal" placeholder="No maximum" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
          </label>
        </div>
      </div>
      {loading ? (
        <div className="state-card"><span className="spinner" /><span>Loading products...</span></div>
      ) : products.length === 0 ? (
        <div className="state-card"><strong>No products yet</strong></div>
      ) : visibleProducts.length === 0 ? (
        <div className="state-card"><strong>No products match these filters</strong></div>
      ) : (
        <div className="product-catalog-grid">
          {visibleProducts.map((product) => (
            <article className="product-catalog-card" key={product.id}>
              <ProductImage imageUrl={product.imageUrl} name={product.name || "Product"} />
              <div className="product-catalog-copy">
                <span className="product-category-label">{product.category || "Product"}</span>
                <h2 title={product.name}>{product.name}</h2>
                <p>{product.description || "No description available."}</p>
                <div className="product-catalog-price">
                  <span>Retail price</span>
                  <strong>₹{Number(product.retailPrice || 0).toLocaleString("en-IN")}</strong>
                </div>
                <div className="product-card-actions">
                  <button className="view-button" type="button" onClick={() => edit(product)}>Edit</button>
                  <button className="danger-button" type="button" onClick={() => deleteDoc(doc(db, "products", product.id))}>Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
