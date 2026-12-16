import React, { useState, useEffect, useRef } from 'react';
import { Category } from '@/api/entities';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PlusCircle, Edit, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { UploadFile } from '@/api/integrations';

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const fileInputRef = useRef(null);

  const [formState, setFormState] = useState({
    name: '',
    slug: '',
    parent_category: '',
    description: '',
    image: '',
    sort_order: 0,
    is_active: true,
  });

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const cats = await Category.list('sort_order');
      setCategories(cats);
    } catch (error) {
      toast.error('Failed to load categories.');
      console.error("Error loading categories:", error);
    } finally {
      setLoading(false);
    }
  };

  const generateSlug = (name) => {
    return name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const newFormState = { ...formState, [name]: value };
    if (name === 'name') {
      newFormState.slug = generateSlug(value);
    }
    setFormState(newFormState);
  };
  
  const handleSelectChange = (name, value) => {
    setFormState(prev => ({ ...prev, [name]: value }));
  };
  
  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const { file_url } = await UploadFile({ file });
      setFormState(prev => ({ ...prev, image: file_url }));
      toast.success("Image uploaded successfully!");
    } catch (error) {
      console.error("Image upload failed:", error);
      toast.error("Image upload failed. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const resetForm = () => {
    setFormState({
      name: '', slug: '', parent_category: '', description: '', image: '', sort_order: 0, is_active: true
    });
    setEditingCategory(null);
    setIsFormOpen(false);
  };

  const handleCreateOrUpdate = async (e) => {
    e.preventDefault();
    
    const dataToSave = {
      ...formState,
      sort_order: Number(formState.sort_order),
      category_type: formState.parent_category ? 'subcategory' : 'main'
    };

    try {
      if (editingCategory) {
        await Category.update(editingCategory.id, dataToSave);
        toast.success('Category updated successfully!');
      } else {
        await Category.create(dataToSave);
        toast.success('Category created successfully!');
      }
      loadCategories();
      resetForm();
    } catch (error) {
      toast.error(`Error: ${error.message}`);
    }
  };

  const handleEdit = (category) => {
    setEditingCategory(category);
    setFormState({
      name: category.name || '',
      slug: category.slug || '',
      parent_category: category.parent_category || '',
      description: category.description || '',
      image: category.image || '',
      sort_order: category.sort_order || 0,
      is_active: category.is_active,
    });
    setIsFormOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this category?')) {
      try {
        await Category.delete(id);
        toast.success('Category deleted.');
        loadCategories();
      } catch (error) {
        toast.error(`Failed to delete category: ${error.message}`);
      }
    }
  };

  const parentCategories = ["women", "men", "kids"];

  return (
    <div className="space-y-6">
      <Toaster position="top-center" richColors />
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Category Management</h1>
        <Button onClick={() => { resetForm(); setIsFormOpen(true); }}>
          <PlusCircle className="mr-2 h-4 w-4" /> Add New Category
        </Button>
      </div>

      {isFormOpen && (
        <Card>
          <CardHeader>
            <CardTitle>{editingCategory ? 'Edit Category' : 'Create New Category'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateOrUpdate} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label>Category Name</label>
                <Input name="name" value={formState.name} onChange={handleInputChange} placeholder="e.g., Dresses" required />
              </div>
              <div className="space-y-2">
                <label>URL Slug (auto-generated)</label>
                <Input name="slug" value={formState.slug} onChange={handleInputChange} placeholder="e.g., dresses" required />
              </div>

              <div className="space-y-2">
                <label>Parent Menu</label>
                <Select
                  value={formState.parent_category}
                  onValueChange={(value) => handleSelectChange('parent_category', value === 'null' ? null : value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a parent menu..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="null">None (This is a Main Homepage Category)</SelectItem>
                    {parentCategories.map(pCat => (
                      <SelectItem key={pCat} value={pCat}>{pCat.charAt(0).toUpperCase() + pCat.slice(1)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">Select "None" to feature this on the homepage category section.</p>
              </div>

              <div className="space-y-2">
                <label>Sort Order</label>
                <Input name="sort_order" type="number" value={formState.sort_order} onChange={handleInputChange} placeholder="0" />
              </div>

              <div className="md:col-span-2 space-y-2">
                <label>Description</label>
                <Input name="description" value={formState.description} onChange={handleInputChange} placeholder="Optional: Category description" />
              </div>
              
              <div className="md:col-span-2 space-y-2">
                <label>Category Image</label>
                <div className="flex items-center gap-4">
                  {formState.image && (
                    <img src={formState.image} alt="Category preview" className="w-20 h-20 rounded-md object-cover border" />
                  )}
                  <Input
                    ref={fileInputRef}
                    id="image-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={isUploading}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current.click()}
                    disabled={isUploading}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    {isUploading ? "Uploading..." : "Upload Image"}
                  </Button>
                </div>
                 {formState.image && (
                    <Input name="image-url" value={formState.image} readOnly placeholder="Image URL will appear here after upload" className="mt-2 bg-gray-100 cursor-not-allowed" />
                )}
              </div>
              
              <div className="md:col-span-2 flex items-center space-x-2">
                  <input type="checkbox" id="is_active" name="is_active" checked={formState.is_active} onChange={(e) => setFormState({...formState, is_active: e.target.checked})} />
                  <label htmlFor="is_active">Category is Active</label>
              </div>

              <div className="md:col-span-2 flex justify-end gap-4">
                <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>
                <Button type="submit">{editingCategory ? 'Update Category' : 'Create Category'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Existing Categories</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan="4">Loading categories...</TableCell></TableRow>
              ) : (
                categories.map(category => (
                  <TableRow key={category.id}>
                    <TableCell>
                      {category.parent_category && (
                        <Badge variant="outline" className="mr-2 capitalize">
                          {category.parent_category} &gt;
                        </Badge>
                      )}
                      {category.name}
                    </TableCell>
                    <TableCell>/{category.slug}</TableCell>
                    <TableCell>
                      <Badge variant={category.is_active ? 'default' : 'secondary'}>
                        {category.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-2">
                      <Button variant="outline" size="sm" onClick={() => handleEdit(category)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => handleDelete(category.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}