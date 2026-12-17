import React, { useState, useEffect } from "react";
import { CustomProduct } from "@/api/entities";
import { UploadFile } from "@/api/integrations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Upload, Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";
import DesignReview from "./DesignReview";

export default function AdminCustomProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      const allProducts = await CustomProduct.listAll();
      setProducts(allProducts);
    } catch (error) {
      console.error("Error loading custom products:", error);
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product) => {
    setEditingProduct({
      ...product,
      available_fabrics: product.available_fabrics || []
    });
    setShowForm(true);
  };

  const handleCreate = () => {
    setEditingProduct({
      name: "",
      style: "shalwar_kameez",
      description: "",
      base_price: 0,
      image: "",
      available_fabrics: [],
      available_colors: [],
      customization_options: {
        collar_styles: [],
        sleeve_styles: [],
        embroidery_cost: 0
      },
      production_time_days: 14,
      is_active: true
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!editingProduct.name || !editingProduct.base_price) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      if (editingProduct.id) {
        await CustomProduct.update(editingProduct.id, editingProduct);
        toast.success("Product updated successfully");
      } else {
        await CustomProduct.create(editingProduct);
        toast.success("Product created successfully");
      }
      setShowForm(false);
      setEditingProduct(null);
      loadProducts();
    } catch (error) {
      console.error("Error saving product:", error);
      toast.error("Failed to save product");
    }
  };

  const handleAddFabric = () => {
    setEditingProduct({
      ...editingProduct,
      available_fabrics: [
        ...editingProduct.available_fabrics,
        { 
          fabric: "", 
          additional_cost: 0, 
          image: "",
          category: "standard",
          seasonality: "all-season",
          texture: "",
          care_instructions: ""
        }
      ]
    });
  };

  const handleBulkImageUpload = async (files) => {
    try {
      toast.info(`Uploading ${files.length} images...`);
      const uploadPromises = Array.from(files).map(file => UploadFile({ file }));
      const results = await Promise.all(uploadPromises);
      
      const newFabrics = results.map((result, index) => ({
        fabric: `Fabric ${editingProduct.available_fabrics.length + index + 1}`,
        additional_cost: 0,
        image: result.file_url,
        category: "standard",
        seasonality: "all-season",
        texture: "",
        care_instructions: ""
      }));

      setEditingProduct({
        ...editingProduct,
        available_fabrics: [...editingProduct.available_fabrics, ...newFabrics]
      });
      
      toast.success(`${files.length} fabric images uploaded successfully`);
    } catch (error) {
      console.error("Error bulk uploading images:", error);
      toast.error("Failed to upload some images");
    }
  };

  const handleRemoveFabric = (index) => {
    const newFabrics = editingProduct.available_fabrics.filter((_, i) => i !== index);
    setEditingProduct({ ...editingProduct, available_fabrics: newFabrics });
  };

  const handleFabricChange = (index, field, value) => {
    const newFabrics = [...editingProduct.available_fabrics];
    newFabrics[index][field] = value;
    setEditingProduct({ ...editingProduct, available_fabrics: newFabrics });
  };

  const handleFabricImageUpload = async (index, file) => {
    try {
      toast.info("Uploading image...");
      const response = await UploadFile({ file });
      const imageUrl = response.file_url;
      
      const newFabrics = [...editingProduct.available_fabrics];
      newFabrics[index].image = imageUrl;
      setEditingProduct({ ...editingProduct, available_fabrics: newFabrics });
      
      toast.success("Image uploaded successfully");
    } catch (error) {
      console.error("Error uploading fabric image:", error);
      toast.error("Failed to upload image");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-pink-600" />
      </div>
    );
  }

  if (showForm) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">
            {editingProduct.id ? "Edit Product" : "Create Product"}
          </h2>
          <Button variant="outline" onClick={() => setShowForm(false)}>
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Product Name *</Label>
              <Input
                value={editingProduct.name}
                onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                placeholder="e.g., Premium Shalwar Kameez"
              />
            </div>

            <div>
              <Label>Garment Type</Label>
              <Input
                value={editingProduct.style}
                onChange={(e) => setEditingProduct({ ...editingProduct, style: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                placeholder="e.g., shalwar_kameez, perahan_tunban, waistcoat"
              />
              <p className="text-xs text-gray-500 mt-1">Short internal code shown to tailors. Use lowercase with underscores.</p>
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={editingProduct.description}
                onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                placeholder="Product description"
              />
            </div>

            <div>
              <Label>Photo</Label>
              <div className="flex items-center gap-4">
                {editingProduct.image && (
                  <img src={editingProduct.image} alt="" className="w-20 h-24 object-cover rounded border" />
                )}
                <Input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const response = await UploadFile({ file });
                      setEditingProduct(prev => ({ ...prev, image: response.file_url }));
                      toast.success("Photo uploaded");
                    } catch (error) {
                      toast.error("Failed to upload photo");
                    }
                  }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Shown to customers on the Custom Made page. A portrait photo of the finished garment works best.</p>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <Label>Base Price *</Label>
                <Input
                  type="number"
                  value={editingProduct.base_price}
                  onChange={(e) => setEditingProduct({ ...editingProduct, base_price: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <Label>Tailor pay ($)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingProduct.tailor_fee ?? 0}
                  onChange={(e) => setEditingProduct({ ...editingProduct, tailor_fee: parseFloat(e.target.value) || 0 })}
                />
                <p className="mt-1 text-xs text-gray-500">What the tailor earns per garment (not shown to customers)</p>
              </div>

              <div>
                <Label>Production Time (days)</Label>
                <Input
                  type="number"
                  value={editingProduct.production_time_days}
                  onChange={(e) => setEditingProduct({ ...editingProduct, production_time_days: parseInt(e.target.value) })}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={editingProduct.is_active}
                onCheckedChange={(checked) => setEditingProduct({ ...editingProduct, is_active: checked })}
              />
              <Label>Active Product</Label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Available Fabrics</CardTitle>
              <div className="flex gap-2">
                <label className="cursor-pointer">
                  <Button size="sm" variant="outline" asChild>
                    <span>
                      <Upload className="w-4 h-4 mr-2" />
                      Bulk Upload
                    </span>
                  </Button>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        handleBulkImageUpload(e.target.files);
                      }
                    }}
                  />
                </label>
                <Button size="sm" onClick={handleAddFabric}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Fabric
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {editingProduct.available_fabrics.map((fabric, index) => (
              <Card key={index} className="bg-gray-50">
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start gap-4">
                    {/* Fabric Image */}
                    <div className="flex-shrink-0">
                      <Label className="text-xs mb-2 block">Fabric Image</Label>
                      {fabric.image ? (
                        <div className="relative">
                          <img
                            src={fabric.image}
                            alt={fabric.fabric}
                            className="w-24 h-24 object-cover rounded border-2 border-gray-200"
                          />
                          <Button
                            size="sm"
                            variant="destructive"
                            className="absolute -top-2 -right-2 h-6 w-6 p-0 rounded-full"
                            onClick={() => handleFabricChange(index, 'image', '')}
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      ) : (
                        <label className="w-24 h-24 border-2 border-dashed border-gray-300 rounded flex flex-col items-center justify-center cursor-pointer hover:border-pink-400 transition-colors">
                          <Upload className="w-6 h-6 text-gray-400 mb-1" />
                          <span className="text-xs text-gray-500">Upload</span>
                          <input
                            type="file"
                            className="hidden"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleFabricImageUpload(index, file);
                            }}
                          />
                        </label>
                      )}
                    </div>

                    {/* Fabric Details */}
                    <div className="flex-1 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs">Fabric Name *</Label>
                          <Input
                            value={fabric.fabric}
                            onChange={(e) => handleFabricChange(index, 'fabric', e.target.value)}
                            placeholder="e.g., Cotton"
                          />
                        </div>

                        <div>
                          <Label className="text-xs">Additional Cost ($)</Label>
                          <Input
                            type="number"
                            value={fabric.additional_cost}
                            onChange={(e) => handleFabricChange(index, 'additional_cost', parseFloat(e.target.value) || 0)}
                            placeholder="0"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <Label className="text-xs">Category</Label>
                          <select
                            value={fabric.category || 'standard'}
                            onChange={(e) => handleFabricChange(index, 'category', e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                          >
                            <option value="basic">Basic</option>
                            <option value="standard">Standard</option>
                            <option value="premium">Premium</option>
                            <option value="luxury">Luxury</option>
                          </select>
                        </div>

                        <div>
                          <Label className="text-xs">Seasonality</Label>
                          <select
                            value={fabric.seasonality || 'all-season'}
                            onChange={(e) => handleFabricChange(index, 'seasonality', e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                          >
                            <option value="summer">Summer</option>
                            <option value="winter">Winter</option>
                            <option value="all-season">All Season</option>
                          </select>
                        </div>

                        <div>
                          <Label className="text-xs">Texture</Label>
                          <Input
                            value={fabric.texture || ''}
                            onChange={(e) => handleFabricChange(index, 'texture', e.target.value)}
                            placeholder="e.g., Smooth"
                            className="text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <Label className="text-xs">Care Instructions</Label>
                        <Textarea
                          value={fabric.care_instructions || ''}
                          onChange={(e) => handleFabricChange(index, 'care_instructions', e.target.value)}
                          placeholder="e.g., Machine wash cold, hang dry"
                          className="text-sm h-16 resize-none"
                        />
                      </div>
                    </div>

                    {/* Remove Button */}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => handleRemoveFabric(index)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}

            {editingProduct.available_fabrics.length === 0 && (
              <p className="text-center text-gray-500 py-8">
                No fabrics added yet. Click "Add Fabric" to get started.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setShowForm(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} className="bg-pink-600 hover:bg-pink-700">
            <Save className="w-4 h-4 mr-2" />
            Save Product
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Custom Products</h2>
          <p className="text-gray-600">Manage custom clothing products and fabrics</p>
        </div>
        <Button onClick={handleCreate} className="bg-pink-600 hover:bg-pink-700">
          <Plus className="w-4 h-4 mr-2" />
          Create Product
        </Button>
      </div>

      {products.some(p => p.is_tailor_design) && (
        <section className="space-y-3">
          <div>
            <h3 className="text-lg font-semibold">Tailor designs</h3>
            <p className="text-sm text-gray-600">
              Designs your tailors added from the Atelier. Approve each one with the price customers pay — orders for it go straight to that tailor.
            </p>
          </div>
          {products.filter(p => p.is_tailor_design).map(design => (
            <DesignReview key={design.id} design={design} onChanged={loadProducts} />
          ))}
        </section>
      )}

      <div className="grid gap-4">
        {products.some(p => p.is_tailor_design) && <h3 className="text-lg font-semibold">Kamistor garments</h3>}
        {products.filter(p => !p.is_tailor_design).map((product) => (
          <Card key={product.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold">{product.name}</h3>
                    <Badge variant={product.is_active ? "default" : "secondary"}>
                      {product.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <p className="text-gray-600 text-sm mb-3">{product.description}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <span>Base Price: ${product.base_price}</span>
                    <span>•</span>
                    <span>{product.available_fabrics?.length || 0} Fabrics</span>
                    <span>•</span>
                    <span>{product.production_time_days} days production</span>
                  </div>
                </div>
                <Button variant="outline" onClick={() => handleEdit(product)}>
                  Edit
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {products.filter(p => !p.is_tailor_design).length === 0 && (
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-gray-500 mb-4">No custom products yet</p>
              <Button onClick={handleCreate} className="bg-pink-600 hover:bg-pink-700">
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Product
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}