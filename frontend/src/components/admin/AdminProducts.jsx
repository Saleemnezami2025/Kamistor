import React, { useState, useEffect } from "react";
import { Product } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Star, Package, Link2, Loader2, Check, X, Store } from "lucide-react";
import { toast } from "sonner";
import ProductForm from "./ProductForm";
import { importer, products as productsApi } from "@/api/apiClient";

const VIEWS = [
  { key: 'all', label: 'All products', match: () => true },
  { key: 'review', label: 'Waiting for review', match: (p) => p.approval_status === 'pending' },
  { key: 'kamistor', label: 'Kamistor', match: (p) => !p.vendor_id },
  { key: 'sellers', label: 'Sellers', match: (p) => Boolean(p.vendor_id) }
];

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importedDraft, setImportedDraft] = useState(null);
  const [view, setView] = useState('all');
  const pendingCount = products.filter(p => p.approval_status === 'pending').length;

  useEffect(() => {
    loadProducts();
  }, []);

  const review = async (product, status) => {
    let note;
    if (status === 'rejected') {
      note = prompt(`What should ${product.vendor_name} change? (sent to the seller)`);
      if (note === null) return;
    }
    try {
      await productsApi.review(product.id, status, note);
      toast.success(status === 'approved' ? 'Approved — now live in the shop' : 'Sent back to the seller');
      setProducts(prev => prev.map(p => (p.id === product.id ? { ...p, approval_status: status, review_note: note } : p)));
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't update the product");
    }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    setImporting(true);
    setImportError("");
    try {
      const draft = await importer.product(importUrl.trim());
      setImportedDraft(draft);
      setEditingProduct(null);
      setImportOpen(false);
      setImportUrl("");
      setShowForm(true);
      toast.success(`Imported "${draft.name}" — review and save`);
    } catch (error) {
      setImportError(error.response?.data?.error || "Import failed. Check the link and try again.");
    } finally {
      setImporting(false);
    }
  };

  useEffect(() => {
    const term = searchTerm.toLowerCase();
    const inView = VIEWS.find(v => v.key === view).match;
    const filtered = products.filter(product => inView(product) && (
      product.name.toLowerCase().includes(term) ||
      product.category?.toLowerCase().includes(term) ||
      product.vendor_name?.toLowerCase().includes(term)
    ));
    setFilteredProducts(filtered);
  }, [searchTerm, products, view]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      // Admin sees every product, including sellers' products waiting for review
      const allProducts = await productsApi.list('all');
      setProducts(allProducts);
      setFilteredProducts(allProducts);
    } catch (error) {
      console.error("Error loading products:", error);
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const handleAddProduct = () => {
    setEditingProduct(null);
    setImportedDraft(null);
    setShowForm(true);
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setShowForm(true);
  };

  const handleDeleteProduct = async (productId) => {
    if (!confirm("Are you sure you want to delete this product?")) return;

    try {
      await Product.delete(productId);
      toast.success("Product deleted successfully");
      loadProducts();
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error("Failed to delete product");
    }
  };

  const handleFormSave = () => {
    setShowForm(false);
    setEditingProduct(null);
    setImportedDraft(null);
    loadProducts();
  };

  const handleFormCancel = () => {
    setShowForm(false);
    setEditingProduct(null);
    setImportedDraft(null);
  };

  const getTotalVariantStock = (product) => {
    if (product.variants && product.variants.length > 0) {
      return product.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
    }
    return product.stock || 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-600 mt-1">Manage your product inventory</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { setImportError(""); setImportOpen(true); }}>
            <Link2 className="w-4 h-4 mr-2" />
            Import from link
          </Button>
          <Button onClick={handleAddProduct} className="bg-pink-600 hover:bg-pink-700">
            <Plus className="w-4 h-4 mr-2" />
            Add Product
          </Button>
        </div>
      </div>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Import a product from a link</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleImport} className="space-y-4">
            <p className="text-sm text-gray-600">
              Paste the address of a product page. We copy its name, description, photos, sizes, colours and price
              into a new product form — you can change anything before saving.
            </p>
            <Input
              type="url"
              required
              autoFocus
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="https://brand-website.com/products/embroidered-lawn-suit"
            />
            {importError && <p role="alert" className="text-sm text-red-600">{importError}</p>}
            <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-900">
              Only import products you have the right to sell (your suppliers or brands you resell).
              Photos and descriptions belong to their owners.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setImportOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={importing} className="bg-pink-600 hover:bg-pink-700">
                {importing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Reading the page…</> : 'Import'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Product views">
            {VIEWS.map(v => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={view === v.key}
                onClick={() => setView(v.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium ${view === v.key ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
              >
                {v.label}{v.key === 'review' && pendingCount > 0 && <span className="ml-2 rounded-full bg-pink-600 px-2 text-xs text-white">{pendingCount}</span>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <p className="text-gray-500">Loading products...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No products found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-semibold">Product</th>
                    <th className="text-left p-3 font-semibold">Categories</th>
                    <th className="text-left p-3 font-semibold">Price</th>
                    <th className="text-left p-3 font-semibold">Stock</th>
                    <th className="text-left p-3 font-semibold">Variants</th>
                    <th className="text-left p-3 font-semibold">Status</th>
                    <th className="text-right p-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="border-b hover:bg-gray-50">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          {product.images && product.images[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              className="w-12 h-12 object-cover rounded"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-gray-200 rounded flex items-center justify-center">
                              <Package className="w-6 h-6 text-gray-400" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-gray-900">{product.name}</p>
                            {product.vendor_name && (
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500">
                                <Store className="h-3 w-3" aria-hidden="true" /> {product.vendor_name}
                              </p>
                            )}
                            {product.approval_status === 'pending' && <Badge className="mt-1 bg-amber-100 text-amber-900 hover:bg-amber-100">Waiting for review</Badge>}
                            {product.approval_status === 'rejected' && <Badge className="mt-1 bg-red-100 text-red-800 hover:bg-red-100">Sent back</Badge>}
                            {product.featured && (
                              <div className="flex items-center gap-1 mt-1">
                                <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                                <span className="text-xs text-yellow-600">Featured</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {(product.categories || [product.category]).filter(Boolean).map((cat, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs capitalize">
                              {cat}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="p-3">
                        <div>
                          <p className="font-medium">${Number(product.price || 0).toFixed(2)}</p>
                          {product.sale && product.original_price && (
                            <p className="text-xs text-gray-500 line-through">
                              ${Number(product.original_price || 0).toFixed(2)}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <span className={`font-medium ${getTotalVariantStock(product) === 0 ? 'text-red-600' : 'text-gray-900'}`}>
                          {getTotalVariantStock(product)}
                        </span>
                      </td>
                      <td className="p-3">
                        {product.variants && product.variants.length > 0 ? (
                          <Badge variant="secondary">{product.variants.length} variants</Badge>
                        ) : (
                          <span className="text-xs text-gray-500">No variants</span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1">
                          {product.sale && (
                            <Badge variant="destructive" className="text-xs">Sale</Badge>
                          )}
                          {getTotalVariantStock(product) === 0 && (
                            <Badge variant="outline" className="text-xs text-red-600">Out of Stock</Badge>
                          )}
                          {getTotalVariantStock(product) === 0 && product.sold_out_since && (() => {
                            // Sold-out products are removed automatically after 30 days (restocking stops the clock)
                            const left = Math.max(0, 30 - Math.floor((Date.now() - new Date(product.sold_out_since)) / 86400000));
                            return <span className="text-[11px] text-red-700" title="Add stock to keep it">{left > 0 ? `Removed in ${left} day${left === 1 ? '' : 's'} unless restocked` : 'Removed at the next clean-up'}</span>;
                          })()}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-2">
                          {product.approval_status === 'pending' && (
                            <>
                              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => review(product, 'approved')}>
                                <Check className="mr-1 h-4 w-4" /> Approve
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => review(product, 'rejected')} aria-label="Send back to seller">
                                <X className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditProduct(product)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteProduct(product.id)}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? "Edit Product" : importedDraft ? "Review Imported Product" : "Add New Product"}
            </DialogTitle>
          </DialogHeader>
          <ProductForm
            product={editingProduct}
            initialData={importedDraft}
            onSave={handleFormSave}
            onCancel={handleFormCancel}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}