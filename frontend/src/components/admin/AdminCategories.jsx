import React, { useState, useEffect, useRef } from 'react';
import { Category, Product } from '@/api/entities';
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
import { Switch } from '@/components/ui/switch';
import AdminHomeTiles from './AdminHomeTiles';
import { refreshSections } from '@/lib/sections';

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const fileInputRef = useRef(null);
  const formRef = useRef(null);
  // Bumped after a category changes, so the homepage circles section reloads
  const [circlesKey, setCirclesKey] = useState(0);

  const [formState, setFormState] = useState({
    name: '',
    slug: '',
    parent_category: '',
    description: '',
    image: '',
    sort_order: 0,
    is_active: true,
    show_on_home: false,
    home_label: '',
    home_alt: '',
  });

  const [productCounts, setProductCounts] = useState({});
  useEffect(() => {
    loadCategories();
    Product.list().then(list => {
      const counts = {};
      list.forEach(p => { if (p.subcategory) counts[p.subcategory] = (counts[p.subcategory] || 0) + 1; });
      setProductCounts(counts);
    }).catch(() => {});
  }, []);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const cats = await Category.list('sort_order');
      setCategories(cats);
      refreshSections(); // the menu, shop pages and product form pick up the change
    } catch (error) {
      toast.error('Failed to load categories.');
      console.error("Error loading categories:", error);
    } finally {
      setLoading(false);
    }
  };

  // "Party & Wedding" -> "party-wedding"
  const generateSlug = (name) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const newFormState = { ...formState, [name]: value };
    // New categories get a web address from the name; an existing one keeps its address unless you change it
    if (name === 'name' && !editingCategory) {
      newFormState.slug = generateSlug(value);
    }
    if (name === 'slug') {
      newFormState.slug = value.toLowerCase().replace(/[^a-z0-9-]/g, '-');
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
      name: '', slug: '', parent_category: '', description: '', image: '', sort_order: 0, is_active: true,
      show_on_home: false, home_label: '', home_alt: ''
    });
    setEditingCategory(null);
    setIsFormOpen(false);
  };

  const handleCreateOrUpdate = async (e) => {
    e.preventDefault();
    
    const { show_on_home, home_label, home_alt, ...category } = formState;
    const dataToSave = {
      ...category,
      sort_order: Number(formState.sort_order),
      category_type: formState.parent_category ? 'subcategory' : 'main'
    };
    if (show_on_home && !formState.image) {
      toast.error('Add a photo to show this category on the homepage');
      return;
    }

    try {
      let id = editingCategory?.id;
      if (editingCategory) {
        await Category.update(id, dataToSave);
      } else {
        id = (await Category.create(dataToSave)).id;
      }
      // One place: the same save puts the category on (or takes it off) the homepage
      const homeChanged = editingCategory
        ? show_on_home !== editingCategory.show_on_home || home_label !== (editingCategory.home_label || '') || home_alt !== (editingCategory.home_alt || '')
        : show_on_home;
      if (id && homeChanged) await Category.setHomepage(id, { show_on_home, home_label, home_alt });
      toast.success(editingCategory ? 'Category saved' : (show_on_home ? 'Category created and added to the homepage' : 'Category created'));
      loadCategories();
      setCirclesKey(k => k + 1);
      resetForm();
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't save the category");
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
      show_on_home: Boolean(category.show_on_home),
      home_label: category.home_label || '',
      home_alt: category.home_alt || '',
    });
    setIsFormOpen(true);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // Quick switch in the list
  const toggleHomepage = async (category) => {
    if (!category.show_on_home && !category.image) {
      toast.error(`Add a photo to “${category.name}” first — edit the category and upload one`);
      handleEdit(category);
      return;
    }
    try {
      await Category.setHomepage(category.id, { show_on_home: !category.show_on_home, home_label: category.home_label, home_alt: category.home_alt });
      toast.success(category.show_on_home ? `${category.name} taken off the homepage` : `${category.name} is on the homepage`);
      loadCategories();
      setCirclesKey(k => k + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || "Couldn't change the homepage");
    }
  };

  const handleDelete = async (id) => {
    const cat = categories.find(c => c.id === id);
    const used = cat ? productCounts[cat.slug] || 0 : 0;
    if (window.confirm(used
      ? `Delete "${cat.name}"? ${used} ${used === 1 ? 'product is' : 'products are'} filed under it — they stay in the shop under ${cat.parent_category || 'their main category'}, but this page goes away.`
      : 'Delete this category?')) {
      try {
        await Category.delete(id);
        toast.success('Category deleted.');
        loadCategories();
        setCirclesKey(k => k + 1);
      } catch (error) {
        toast.error(error.response?.data?.error || "Couldn't delete the category");
      }
    }
  };

  // Sections are categories with no parent (Women, Men, Kids, and any you add)
  const parentCategories = categories.filter(c => !c.parent_category && c.id !== editingCategory?.id).map(c => ({ slug: c.slug, name: c.name }));

  return (
    <div className="space-y-6">
      <Toaster position="top-center" richColors />
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Categories</h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-600">
            Everything for a category in one place: it appears in the site menu, gets its own shop page, can be picked when you add clothes,
            and — with <strong>Show on homepage</strong> switched on — appears in the homepage circles.
          </p>
        </div>
        <Button onClick={() => { resetForm(); setIsFormOpen(true); }}>
          <PlusCircle className="mr-2 h-4 w-4" /> Add New Category
        </Button>
      </div>

      <AdminHomeTiles
        embedded
        refreshKey={circlesKey}
        onChanged={loadCategories}
        onEditCategory={(id) => { const c = categories.find(x => x.id === id); if (c) handleEdit(c); }}
      />

      {isFormOpen && (
        <Card ref={formRef}>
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
                <label>Web address</label>
                <Input name="slug" value={formState.slug} onChange={handleInputChange} placeholder="e.g., dresses" required pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Lowercase letters, numbers and dashes" />
                <p className="text-xs text-gray-500">
                  {formState.parent_category ? `kamistor.com/${formState.parent_category}/${formState.slug || '…'}` : `kamistor.com/${formState.slug || '…'}`}
                  {editingCategory && editingCategory.slug !== formState.slug && ' — products in this category move to the new address automatically.'}
                </p>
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
                    <SelectItem value="null">None — this is a new section in the main menu (like Women)</SelectItem>
                    {parentCategories.map(pCat => (
                      <SelectItem key={pCat.slug} value={pCat.slug}>{pCat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">
                  Pick a section for a type of clothing (e.g. Suits under Women) — it shows in that section's menu, as a tab on its page and in the product form.
                  Choose <strong>None</strong> to add a whole new section next to Women, Men and Kids (e.g. Accessories).
                </p>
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
                <label>Photo <span className="text-xs text-gray-500">(used for the homepage circle — square works best, face in the top half)</span></label>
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
              
              <div className="md:col-span-2 rounded-lg border border-rose-200 bg-rose-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label htmlFor="show_on_home" className="font-semibold">Show on homepage</label>
                    <p className="text-xs text-gray-600">Adds this category to the “Shop by category” circles. Its name, photo and link stay in step with this category.</p>
                  </div>
                  <Switch id="show_on_home" checked={formState.show_on_home} onCheckedChange={(v) => setFormState(prev => ({ ...prev, show_on_home: v }))} />
                </div>
                {formState.show_on_home && (
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-sm">Name on the homepage <span className="text-xs text-gray-500">(optional)</span></label>
                      <Input value={formState.home_label} maxLength={80} onChange={(e) => setFormState(prev => ({ ...prev, home_label: e.target.value }))}
                        placeholder={formState.parent_category ? `e.g. ${(parentCategories.find(x => x.slug === formState.parent_category)?.name || '')}'s ${formState.name || 'Suits'}`.replace("Kids's", "Kids'") : formState.name || 'Uses the category name'} />
                      <p className="text-xs text-gray-500">Leave empty to use “{formState.name || 'the category name'}”.</p>
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm">Photo description <span className="text-xs text-gray-500">(for blind visitors and Google)</span></label>
                      <Input value={formState.home_alt} maxLength={200} onChange={(e) => setFormState(prev => ({ ...prev, home_alt: e.target.value }))} placeholder="e.g. Woman in a navy printed suit" />
                    </div>
                    {!formState.image && <p className="md:col-span-2 text-sm font-medium text-amber-700">Upload a photo above — the homepage circle needs one.</p>}
                  </div>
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
                <TableHead className="w-16">Photo</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Web address</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Homepage</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan="6">Loading categories...</TableCell></TableRow>
              ) : (
                // Each section, then its types
                [...categories.filter(c => !c.parent_category).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
                  ...categories.filter(c => c.parent_category && !categories.some(p => !p.parent_category && p.slug === c.parent_category))]
                  .flatMap(sec => sec.parent_category ? [sec] : [sec, ...categories.filter(c => c.parent_category === sec.slug).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))])
                  .map(category => (
                  <TableRow key={category.id}>
                    <TableCell>
                      {category.image
                        ? <img src={category.image} alt="" className="h-11 w-11 rounded-full border object-cover" />
                        : <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed text-[10px] text-gray-400">No photo</span>}
                    </TableCell>
                    <TableCell>
                      {category.parent_category ? (
                        <Badge variant="outline" className="mr-2 ml-4 capitalize">
                          {categories.find(c => c.slug === category.parent_category && !c.parent_category)?.name || category.parent_category} &gt;
                        </Badge>
                      ) : (
                        <Badge className="mr-2 bg-gray-900">Section</Badge>
                      )}
                      <span className={category.parent_category ? '' : 'font-semibold'}>{category.name}</span>
                    </TableCell>
                    <TableCell>/{category.parent_category ? `${category.parent_category}/` : ''}{category.slug}<span className="ml-2 text-xs text-gray-500">{productCounts[category.slug] || 0} products</span></TableCell>
                    <TableCell>
                      <Badge variant={category.is_active ? 'default' : 'secondary'}>
                        {category.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch checked={category.show_on_home} onCheckedChange={() => toggleHomepage(category)} aria-label={`Show ${category.name} on the homepage`} />
                        <span className="text-xs text-gray-600">{category.show_on_home ? (category.home_label ? `“${category.home_label}”` : 'On') : 'Off'}</span>
                      </div>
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