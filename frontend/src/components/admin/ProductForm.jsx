import React, { useState, useEffect } from "react";
import { Product } from "@/api/entities";
import { Category } from "@/api/entities";
// Removed UploadFile import - files now sent with form submission
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Upload, X, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function ProductForm({ product, initialData, onSave, onCancel, sellerMode = false }) {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: 0,
    category: "women",
    categories: ["women"],
    subcategory: "",
    sizes: [],
    colors: [],
    variants: [],
    images: [],
    stock: 0,
    featured: false,
    sale: false,
    original_price: 0,
    tax_rate: 0,
  });

  const [imageFiles, setImageFiles] = useState([]); // Store File objects for new uploads
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  
  // Variant management
  const [newVariantSize, setNewVariantSize] = useState("");
  const [newVariantColor, setNewVariantColor] = useState("");
  const [newVariantStock, setNewVariantStock] = useState(0);
  const [newVariantSku, setNewVariantSku] = useState("");

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (product) {
      setFormData({
        ...product,
        categories: product.categories || (product.category ? [product.category] : ["women"]),
        variants: product.variants || [],
      });
      // Reset image files when editing existing product
      setImageFiles([]);
    } else if (initialData) {
      // Draft imported from another site's product page: pre-fill, admin reviews before saving
      setFormData(prev => ({
        ...prev,
        name: initialData.name || "",
        description: initialData.description || "",
        price: initialData.price ?? "",
        category: initialData.category || "women",
        categories: [initialData.category || "women"],
        subcategory: initialData.subcategory || "",
        fiber_content: initialData.fiber_content || "",
        care_instructions: initialData.care_instructions || "",
        origin: initialData.origin || "",
        model_size: initialData.model_size || "",
        model_height: initialData.model_height || "",
        sizes: initialData.sizes || [],
        colors: initialData.colors || [],
        images: initialData.images || [],
        sale: Boolean(initialData.sale),
        original_price: initialData.original_price || '',
        stock: 0
      }));
      setImageFiles([]);
    }
  }, [product, initialData]);

  const loadCategories = async () => {
    try {
      const allCats = await Category.list();
      setCategories(allCats);
    } catch (error) {
      console.error("Failed to load categories:", error);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleAddSize = (size) => {
    if (size && !formData.sizes.includes(size)) {
      setFormData(prev => ({
        ...prev,
        sizes: [...prev.sizes, size]
      }));
    }
  };

  const handleRemoveSize = (size) => {
    setFormData(prev => ({
      ...prev,
      sizes: prev.sizes.filter(s => s !== size)
    }));
  };

  const handleAddColor = (colorName, colorHex) => {
    if (colorName && colorHex) {
      setFormData(prev => ({
        ...prev,
        colors: [...prev.colors, { name: colorName, hex: colorHex }]
      }));
    }
  };

  const handleRemoveColor = (colorName) => {
    setFormData(prev => ({
      ...prev,
      colors: prev.colors.filter(c => c.name !== colorName)
    }));
  };

  const handleAddVariant = () => {
    if (!newVariantSize || !newVariantColor) {
      toast.error("Please select both size and color for the variant");
      return;
    }

    const variantExists = formData.variants.some(
      v => v.size === newVariantSize && v.color === newVariantColor
    );

    if (variantExists) {
      toast.error("This variant already exists");
      return;
    }

    const newVariant = {
      size: newVariantSize,
      color: newVariantColor,
      stock: newVariantStock || 0,
      sku: newVariantSku || `${formData.name?.substring(0, 3).toUpperCase()}-${newVariantSize}-${newVariantColor}`.replace(/\s/g, '')
    };

    setFormData(prev => ({
      ...prev,
      variants: [...prev.variants, newVariant]
    }));

    // Reset variant form
    setNewVariantSize("");
    setNewVariantColor("");
    setNewVariantStock(0);
    setNewVariantSku("");
    
    toast.success("Variant added successfully");
  };

  const handleRemoveVariant = (size, color) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.filter(v => !(v.size === size && v.color === color))
    }));
  };

  const handleUpdateVariantStock = (size, color, newStock) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.map(v => 
        v.size === size && v.color === color ? { ...v, stock: Number(newStock) } : v
      )
    }));
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    // Store file objects for form submission
    setImageFiles(prev => [...prev, ...files]);
    
    // Create preview URLs for display
    const previewUrls = files.map(file => URL.createObjectURL(file));
    
    setFormData(prev => ({
      ...prev,
      images: [...prev.images, ...previewUrls]
    }));
    
    toast.success(`${files.length} image(s) added`);
  };

  const handleRemoveImage = (index) => {
    // Check if this is a blob URL (new file) or existing URL
    const imageUrl = formData.images[index];
    const isNewFile = imageUrl.startsWith('blob:');
    
    // Remove from preview images
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
    
    // If it's a new file, remove from file list
    if (isNewFile) {
      // Find the corresponding file index (count only blob URLs before this index)
      const blobIndices = formData.images.slice(0, index).filter(img => img.startsWith('blob:')).length;
      setImageFiles(prev => prev.filter((_, i) => i !== blobIndices));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      // Calculate total stock from variants
      const totalStock = formData.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
      
      // Create FormData for multipart/form-data submission
      const formDataToSend = new FormData();
      
      // Add text fields
      formDataToSend.append('name', formData.name);
      formDataToSend.append('description', formData.description || '');
      formDataToSend.append('price', Number(formData.price));
      formDataToSend.append('category', formData.category);
      formDataToSend.append('subcategory', formData.subcategory || '');
      formDataToSend.append('stock', totalStock > 0 ? totalStock : formData.stock);
      formDataToSend.append('featured', formData.featured);
      // On sale whenever an old price higher than today's price is filled in (the server checks this too)
      const wasPrice = Number(formData.original_price) || 0;
      const onSale = wasPrice > Number(formData.price);
      formDataToSend.append('sale', onSale);
      formDataToSend.append('original_price', onSale ? wasPrice : '');
      formDataToSend.append('tax_rate', Number(formData.tax_rate));
      if (formData.weight) formDataToSend.append('weight', formData.weight);
      
      // Add JSON fields as JSON strings
      formDataToSend.append('sizes', JSON.stringify(formData.sizes || []));
      formDataToSend.append('colors', JSON.stringify(formData.colors || []));
      formDataToSend.append('variants', JSON.stringify(formData.variants || []));
      formDataToSend.append('style_tags', JSON.stringify(formData.style_tags || []));
      formDataToSend.append('occasion', JSON.stringify(formData.occasion || []));
      formDataToSend.append('fit_type', formData.fit_type || '');
      formDataToSend.append('model_height', formData.model_height || '');
      formDataToSend.append('model_size', formData.model_size || '');
      formDataToSend.append('fit_notes', formData.fit_notes || '');
      formDataToSend.append('fiber_content', formData.fiber_content || '');
      formDataToSend.append('origin', formData.origin || '');
      formDataToSend.append('care_instructions', formData.care_instructions || '');
      
      // Separate existing image URLs from new file previews
      const existingImages = formData.images.filter((img) => {
        // Keep URLs that are not blob URLs (existing images from server)
        return img.startsWith('http') || img.startsWith('/uploads');
      });
      
      // Add existing image URLs as JSON with different field name to avoid conflict with file uploads
      if (existingImages.length > 0) {
        formDataToSend.append('existing_images', JSON.stringify(existingImages));
      }
      
      // Add new image files (these will be uploaded)
      imageFiles.forEach((file) => {
        formDataToSend.append('images', file);
      });

      const result = product
        ? await Product.update(product.id, formDataToSend)
        : await Product.create(formDataToSend);
      toast.success(result?.approval_status === 'pending'
        ? "Saved — Kamistor will review it before it goes live"
        : product ? "Product updated successfully!" : "Product created successfully!");

      onSave();
    } catch (error) {
      console.error("Save error:", error);
      toast.error(error.response?.data?.error || "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  const totalVariantStock = formData.variants.reduce((sum, v) => sum + (v.stock || 0), 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {!product && initialData && (
        <div className="rounded-lg border border-pink-200 bg-pink-50 p-4 text-sm">
          <p className="font-semibold text-gray-900">
            Imported from{' '}
            <a href={initialData.source_url} target="_blank" rel="noopener noreferrer" className="break-all text-pink-700 underline">
              {new URL(initialData.source_url).hostname}
            </a>
            {initialData.source_price != null && (
              <span className="font-normal text-gray-600"> · source price {initialData.source_price} {initialData.source_currency || ''}</span>
            )}
          </p>
          <p className="mt-2 text-gray-800">
            <span className="font-semibold">Listed under:</span>{' '}
            <span className="capitalize">{initialData.category}</span>
            {initialData.subcategory_name ? <> → {initialData.subcategory_name}</> : ' (no type matched — choose one below)'}
            {initialData.category_reason && <span className="text-gray-500"> · {initialData.category_reason}</span>}
          </p>
          <p className="mt-1 text-gray-700">
            Copied: {initialData.images?.length || 0} photos
            {initialData.sizes?.length ? ` · ${initialData.sizes.length} sizes` : ''}
            {initialData.colors?.length ? ` · ${initialData.colors.length} colours` : ''}
            {initialData.fiber_content ? ` · fabric "${initialData.fiber_content}"` : ''}
            {initialData.care_instructions ? ' · care' : ''}
          </p>
          {initialData.warnings?.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-gray-700">
              {initialData.warnings.map(w => <li key={w}>{w}</li>)}
            </ul>
          )}
          <p className="mt-2 text-xs text-gray-500">Nothing is saved until you click save. Edit any field below.</p>
        </div>
      )}
      {/* Basic Information */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Product Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleInputChange("name", e.target.value)}
              placeholder="Enter product name"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange("description", e.target.value)}
              placeholder="Product description"
              rows={4}
            />
          </div>
        </CardContent>
      </Card>

      {/* Categories */}
      <Card>
        <CardHeader>
          <CardTitle>Where it is listed</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600">
            Choose the category this product belongs to. It's listed on that category's page and in its menu.
            Categories come from <strong>Admin → Categories</strong> — add one there and it appears here.
          </p>
          <div className="mt-4 space-y-4" role="radiogroup" aria-label="Category">
            {categories.filter(c => !c.parent_category).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)).map(sec => sec.slug).map(section => {
              const sectionLabel = categories.find(c => c.slug === section && !c.parent_category)?.name || section;
              const types = categories
                .filter(c => c.parent_category === section)
                .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || a.name.localeCompare(b.name));
              const chip = (active) => `rounded-full border px-4 py-2 text-sm font-medium ${active ? "border-pink-600 bg-pink-600 text-white" : "border-gray-300 bg-white text-gray-800 hover:border-pink-400"}`;
              return (
                <div key={section} className="rounded-lg border border-gray-200 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">{sectionLabel}{categories.find(c => c.slug === section)?.is_active === false ? " (hidden)" : ""}</p>
                  <div className="flex flex-wrap gap-2">
                    {types.map(cat => {
                      const active = formData.category === section && formData.subcategory === cat.slug;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setFormData(prev => ({ ...prev, category: section, categories: [section], subcategory: cat.slug }))}
                          className={chip(active)}
                        >
                          {cat.name}{cat.is_active === false ? " (hidden)" : ""}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={formData.category === section && !formData.subcategory}
                      onClick={() => setFormData(prev => ({ ...prev, category: section, categories: [section], subcategory: "" }))}
                      className={`${chip(formData.category === section && !formData.subcategory)} border-dashed`}
                    >
                      {types.length ? `Other ${sectionLabel.toLowerCase()}` : `All ${sectionLabel.toLowerCase()}`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-gray-700">
            Listed under: <strong>{categories.find(c => c.slug === formData.category && !c.parent_category)?.name || formData.category || "—"}</strong>
            {formData.subcategory && <> → <strong>{categories.find(c => c.slug === formData.subcategory)?.name || formData.subcategory}</strong></>}
          </p>
        </CardContent>
      </Card>

      {/* Pricing & Stock */}
      <Card>
        <CardHeader>
          <CardTitle>Pricing & Stock</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="price">Price now ($) *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0.01"
                value={formData.price}
                onChange={(e) => handleInputChange("price", e.target.value)}
                required
              />
              <p className="text-xs text-gray-500">What the customer pays.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="original_price">Old price ($) <span className="font-normal text-gray-500">— optional</span></Label>
              <Input
                id="original_price"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 90.00"
                value={formData.original_price}
                onChange={(e) => handleInputChange("original_price", e.target.value)}
              />
              <p className="text-xs text-gray-500">
                Shown crossed out next to the new price. Leave empty when the item isn't reduced.
                Only use a price you really sold it at before — a made-up “was” price isn't allowed under US law.
              </p>
              {Number(formData.original_price) > 0 && Number(formData.price) > 0 && Number(formData.original_price) <= Number(formData.price) && (
                <p className="text-xs font-medium text-amber-700">The old price must be higher than the price now, or it won't be shown.</p>
              )}
            </div>
          </div>

          {/* How the price looks on the product card */}
          {Number(formData.price) > 0 && (
            <div className="rounded-lg border bg-gray-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">On the product card</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-xl font-semibold text-pink-700">${Number(formData.price).toFixed(2)}</span>
                {Number(formData.original_price) > Number(formData.price) && (
                  <>
                    <span className="text-sm text-gray-500 line-through">${Number(formData.original_price).toFixed(2)}</span>
                    <span className="rounded-full bg-pink-600 px-2 py-0.5 text-xs font-bold text-white">
                      -{Math.round((1 - Number(formData.price) / Number(formData.original_price)) * 100)}%
                    </span>
                    <span className="text-xs text-gray-600">Save ${(Number(formData.original_price) - Number(formData.price)).toFixed(2)}</span>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            <div className="space-y-2">
              <Label htmlFor="stock">Items in stock *</Label>
              <Input
                id="stock"
                type="number"
                min="0"
                value={formData.stock}
                onChange={(e) => handleInputChange("stock", e.target.value)}
              />
              <p className="text-xs text-gray-500">
                Shown to customers ("Only 3 left"). 0 = sold out. Goes down automatically with each order; if you add size/colour variants, their stock is added up instead.
              </p>
            </div>
          </div>


          <p className="text-xs text-gray-500">Sales tax is added at checkout from the delivery address (Settings → Sales tax).</p>
        </CardContent>
      </Card>

      {/* Product Variants */}
      <Card>
        <CardHeader>
          <CardTitle>Product Variants (Size/Color with Individual Stock)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing Variants */}
          {formData.variants.length > 0 && (
            <div className="space-y-2">
              <Label>Current Variants</Label>
              <div className="border rounded-lg p-4 space-y-2 max-h-64 overflow-y-auto">
                {formData.variants.map((variant, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 p-3 rounded-md">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">{variant.size}</Badge>
                      <Badge variant="outline" style={{ backgroundColor: variant.color, color: '#fff' }}>
                        {variant.color}
                      </Badge>
                      <span className="text-sm font-medium">Stock: {variant.stock}</span>
                      {variant.sku && <span className="text-xs text-gray-500">SKU: {variant.sku}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={variant.stock}
                        onChange={(e) => handleUpdateVariantStock(variant.size, variant.color, e.target.value)}
                        className="w-20"
                        min="0"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveVariant(variant.size, variant.color)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-sm text-gray-600 mt-2">
                Total Stock from Variants: <span className="font-bold">{totalVariantStock}</span>
              </p>
            </div>
          )}

          {/* Add New Variant */}
          <div className="border-t pt-4">
            <Label className="mb-3 block">Add New Variant</Label>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <Select value={newVariantSize} onValueChange={setNewVariantSize}>
                <SelectTrigger>
                  <SelectValue placeholder="Size" />
                </SelectTrigger>
                <SelectContent>
                  {formData.sizes.map(size => (
                    <SelectItem key={size} value={size}>{size}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={newVariantColor} onValueChange={setNewVariantColor}>
                <SelectTrigger>
                  <SelectValue placeholder="Color" />
                </SelectTrigger>
                <SelectContent>
                  {formData.colors.map(color => (
                    <SelectItem key={color.name} value={color.name}>{color.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                type="number"
                placeholder="Stock"
                value={newVariantStock}
                onChange={(e) => setNewVariantStock(Number(e.target.value))}
                min="0"
              />

              <Input
                placeholder="SKU (optional)"
                value={newVariantSku}
                onChange={(e) => setNewVariantSku(e.target.value)}
              />

              <Button type="button" onClick={handleAddVariant} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Add
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Images */}
      <Card>
        <CardHeader>
          <CardTitle>Product Images</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {formData.images.map((img, index) => (
              <div key={index} className="relative group">
                <img src={img} alt={`Product ${index + 1}`} className="w-full h-32 object-cover rounded-lg" />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="absolute top-2 right-2 h-8 w-8 p-0 shadow"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => handleRemoveImage(index)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>

          <div>
            <Label htmlFor="image-upload" className="cursor-pointer">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-pink-500 transition-colors">
                {uploading ? (
                  <Loader2 className="w-8 h-8 mx-auto text-pink-600 animate-spin" />
                ) : (
                  <>
                    <Upload className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600">Click to upload images</p>
                  </>
                )}
              </div>
            </Label>
            <Input
              id="image-upload"
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              className="hidden"
            />
          </div>
        </CardContent>
      </Card>

      {/* Sizes & Colors */}
      <Card>
        <CardHeader>
          <CardTitle>Sizes & Colors</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Sizes</Label>
            <div className="flex flex-wrap gap-2 mb-2">
              {formData.sizes.map(size => (
                <Badge key={size} variant="secondary" className="gap-2">
                  {size}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => handleRemoveSize(size)} />
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Select onValueChange={handleAddSize}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Add size" />
                </SelectTrigger>
                <SelectContent>
                  {["XS", "S", "M", "L", "XL", "XXL", "2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y", "12-13Y"].map(size => (
                    <SelectItem key={size} value={size}>{size}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Colors</Label>
            <div className="flex flex-wrap gap-2 mb-2">
              {formData.colors.map(color => (
                <Badge key={color.name} variant="secondary" className="gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color.hex }} />
                  {color.name}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => handleRemoveColor(color.name)} />
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                id="color-name"
                placeholder="Color name"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const colorHex = document.getElementById('color-hex').value;
                    handleAddColor(e.target.value, colorHex);
                    e.target.value = '';
                    document.getElementById('color-hex').value = '#000000';
                  }
                }}
              />
              <Input
                id="color-hex"
                type="color"
                defaultValue="#000000"
                className="w-20"
              />
              <Button
                type="button"
                onClick={() => {
                  const name = document.getElementById('color-name').value;
                  const hex = document.getElementById('color-hex').value;
                  handleAddColor(name, hex);
                  document.getElementById('color-name').value = '';
                  document.getElementById('color-hex').value = '#000000';
                }}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Required by US law (FTC Textile Act) on every clothing listing */}
      <Card>
        <CardHeader>
          <CardTitle>Fabric & origin *</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fiber_content">Fiber content *</Label>
              <Input
                id="fiber_content"
                required
                placeholder="e.g. 100% cotton, or 60% cotton / 40% polyester"
                value={formData.fiber_content || ""}
                onChange={(e) => handleInputChange("fiber_content", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="weight">Weight packed (kg) <span className="font-normal text-gray-500">(for shipping)</span></Label>
              <Input
                id="weight"
                type="number"
                min="0"
                step="0.05"
                inputMode="decimal"
                placeholder="Empty = 0.6 kg (one outfit)"
                value={formData.weight ?? ""}
                onChange={(e) => handleInputChange("weight", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="origin">Where it was made *</Label>
              <Select value={formData.origin || ""} onValueChange={(val) => handleInputChange("origin", val)}>
                <SelectTrigger id="origin">
                  <SelectValue placeholder="Choose" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="imported">Imported (made outside the US)</SelectItem>
                  <SelectItem value="made_in_usa">Made in USA</SelectItem>
                  <SelectItem value="usa_imported_materials">Made in USA of imported fabric</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="care_instructions">Care</Label>
            <Input
              id="care_instructions"
              placeholder="e.g. Hand wash cold. Do not bleach. Iron on low."
              value={formData.care_instructions || ""}
              onChange={(e) => handleInputChange("care_instructions", e.target.value)}
            />
          </div>
          <p className="text-xs text-gray-500">US law requires the fiber content and country of origin to be shown on every clothing listing.</p>
        </CardContent>
      </Card>

      {/* Fit details shown on the product page */}
      <Card>
        <CardHeader>
          <CardTitle>Fit</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fit_type">Fit</Label>
              <Select value={formData.fit_type || ""} onValueChange={(val) => handleInputChange("fit_type", val)}>
                <SelectTrigger id="fit_type">
                  <SelectValue placeholder="Choose fit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="slim">Slim</SelectItem>
                  <SelectItem value="regular">Regular</SelectItem>
                  <SelectItem value="relaxed">Relaxed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="model_height">Model height</Label>
              <Input
                id="model_height"
                placeholder={`e.g. 5'7" (170 cm)`}
                value={formData.model_height || ""}
                onChange={(e) => handleInputChange("model_height", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model_size">Model wears size</Label>
              <Input
                id="model_size"
                placeholder="e.g. S"
                value={formData.model_size || ""}
                onChange={(e) => handleInputChange("model_size", e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="fit_notes">Fit note</Label>
            <Input
              id="fit_notes"
              placeholder="e.g. True to size. If you are between sizes, take the larger one."
              value={formData.fit_notes || ""}
              onChange={(e) => handleInputChange("fit_notes", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Settings — only Kamistor chooses featured products */}
      {!sellerMode && (
      <Card>
        <CardHeader>
          <CardTitle>Product Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Star className={`w-5 h-5 ${formData.featured ? 'text-yellow-500 fill-yellow-500' : 'text-gray-400'}`} />
              <Label htmlFor="featured" className="font-medium">Featured Product</Label>
            </div>
            <Switch
              id="featured"
              checked={formData.featured}
              onCheckedChange={(val) => handleInputChange("featured", val)}
            />
          </div>
          <p className="text-sm text-gray-600">Featured products appear on the homepage and in promotional sections</p>
        </CardContent>
      </Card>
      )}

      {/* Form Actions */}
      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" disabled={saving} className="flex-1 bg-pink-600 hover:bg-pink-700">
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            product ? "Update Product" : "Create Product"
          )}
        </Button>
      </div>
    </form>
  );
}