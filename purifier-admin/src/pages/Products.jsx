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

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState("");
  const [saving, setSaving] = useState(false);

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

  return (
    <div className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">Catalog</p><h1>Products</h1></div>
        <div className="header-count">{products.length} total</div>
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
        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? "Saving..." : editingId ? "Update product" : "Add product"}
        </button>
      </form>
      {loading ? (
        <div className="state-card"><span className="spinner" /><span>Loading products...</span></div>
      ) : products.length === 0 ? (
        <div className="state-card"><strong>No products yet</strong></div>
      ) : (
        <div className="table-card"><div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Category</th><th>Retail</th><th>Action</th></tr></thead>
            <tbody>{products.map((product) => (
              <tr key={product.id}>
                <td><strong>{product.name}</strong></td>
                <td>{product.category}</td>
                <td>₹{Number(product.retailPrice || 0).toLocaleString("en-IN")}</td>
                <td>
                  <button className="view-button" type="button" onClick={() => edit(product)}>Edit</button>
                  <button className="danger-button" type="button" onClick={() => deleteDoc(doc(db, "products", product.id))}>Delete</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}
