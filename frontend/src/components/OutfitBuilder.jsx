
import React, { useState, useEffect, useCallback } from 'react';
import { Product, CartItem, User, Category } from '@/api/entities';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { X, Plus, ShoppingCart, Heart, Sparkles } from 'lucide-react';
import { Separator } from '@/components/ui/separator';

export default function OutfitBuilder({ onClose, initialCategory = 'women' }) {
  const [selectedItems, setSelectedItems] = useState({});
  const [availableProducts, setAvailableProducts] = useState({});
  const [availableCategories, setAvailableCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [selectedColors, setSelectedColors] = useState({});
  const [bundleDiscount, setBundleDiscount] = useState(10); // 10% discount for complete outfits

  const loadCategoriesAndProducts = useCallback(async () => {
    setLoading(true);
    try {
      // Load all products for this category
      const products = await Product.filter({ category: initialCategory });
      
      // Load all subcategories for this parent category
      const categories = await Category.filter({ parent_category: initialCategory });
      
      // Create dynamic slots based on actual categories
      const dynamicSlots = {};
      const dynamicProducts = {};
      
      // If we have categories in the Category entity, use them
      if (categories.length > 0) {
        categories.forEach(cat => {
          dynamicSlots[cat.slug] = {
            name: cat.name,
            description: cat.description || ''
          };
          
          // Filter products for this category
          dynamicProducts[cat.slug] = products.filter(p => 
            p.subcategory === cat.slug || 
            p.subcategory === cat.name ||
            p.name?.toLowerCase().includes(cat.name.toLowerCase())
          );
        });
      } else {
        // Fallback: Auto-detect from existing product subcategories
        const uniqueSubcategories = [...new Set(products.map(p => p.subcategory).filter(Boolean))];
        
        uniqueSubcategories.forEach(subcat => {
          dynamicSlots[subcat] = {
            name: subcat.charAt(0).toUpperCase() + subcat.slice(1),
            description: `All ${subcat} items`
          };
          
          dynamicProducts[subcat] = products.filter(p => p.subcategory === subcat);
        });
      }
      
      setAvailableCategories(Object.keys(dynamicSlots).map(key => ({
        id: key,
        ...dynamicSlots[key]
      })));
      setAvailableProducts(dynamicProducts);
      
      console.log('Dynamic categories found:', dynamicSlots);
      console.log('Products grouped by category:', dynamicProducts);
      
    } catch (error) {
      console.error('Error loading categories and products:', error);
    } finally {
      setLoading(false);
    }
  }, [initialCategory]);

  useEffect(() => {
    loadCategoriesAndProducts();
  }, [loadCategoriesAndProducts]);

  const selectItem = (categoryId, product) => {
    setSelectedItems(prev => ({
      ...prev,
      [categoryId]: product
    }));
    
    // Set default size and color
    if (product.sizes && product.sizes.length > 0) {
      setSelectedSizes(prev => ({
        ...prev,
        [categoryId]: product.sizes[0]
      }));
    }
    
    if (product.colors && product.colors.length > 0) {
      setSelectedColors(prev => ({
        ...prev,
        [categoryId]: product.colors[0].name
      }));
    }
  };

  const removeItem = (categoryId) => {
    setSelectedItems(prev => {
      const newItems = { ...prev };
      delete newItems[categoryId];
      return newItems;
    });
    
    setSelectedSizes(prev => {
      const newSizes = { ...prev };
      delete newSizes[categoryId];
      return newSizes;
    });
    
    setSelectedColors(prev => {
      const newColors = { ...prev };
      delete newColors[categoryId];
      return newColors;
    });
  };

  const calculateTotal = () => {
    const selectedItemsArray = Object.values(selectedItems);
    const subtotal = selectedItemsArray.reduce((sum, item) => sum + item.price, 0);
    
    // Apply bundle discount if 2 or more items selected
    const isBundle = selectedItemsArray.length >= 2;
    const discount = isBundle ? (subtotal * bundleDiscount / 100) : 0;
    
    return {
      subtotal,
      discount,
      total: subtotal - discount,
      isBundle
    };
  };

  const addOutfitToCart = async () => {
    const selectedItemsArray = Object.entries(selectedItems);
    if (selectedItemsArray.length === 0) return;

    try {
      // Try to get current user, but don't require login
      let userEmail = null;
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const currentUser = await User.me();
          userEmail = currentUser.email;
        } catch (error) {
          // User not logged in - use guest cart
          userEmail = null;
        }
      }

      for (const [categoryId, product] of selectedItemsArray) {
        const size = selectedSizes[categoryId];
        const color = selectedColors[categoryId];

        if (userEmail) {
          // Logged-in user: save to database
          await CartItem.create({
            product_id: product.id,
            quantity: 1,
            size: size,
            color: color,
            user_email: userEmail,
          });
        } else {
          // Guest user: save to localStorage
          const guestCart = JSON.parse(localStorage.getItem('guestCart') || '[]');
          
          // Check if item already exists in guest cart
          const existingItemIndex = guestCart.findIndex(item => 
            item.product_id === product.id && 
            item.size === size && 
            item.color === color
          );
          
          if (existingItemIndex >= 0) {
            // Update quantity if item exists
            guestCart[existingItemIndex].quantity += 1;
          } else {
            // Add new item to guest cart
            guestCart.push({
              id: `guest_${Date.now()}_${Math.random()}`,
              product_id: product.id,
              quantity: 1,
              size: size,
              color: color,
              user_email: 'guest',
              created_date: new Date().toISOString()
            });
          }
          
          localStorage.setItem('guestCart', JSON.stringify(guestCart));
        }
      }
      
      alert('Complete outfit added to cart successfully!');
      onClose();
      window.location.reload(); // Refresh to update cart count
    } catch (error) {
      console.error('Error adding outfit to cart:', error);
      alert('There was an error adding the outfit to your cart. Please try again.');
    }
  };

  const { subtotal, discount, total, isBundle } = calculateTotal();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-pink-500" />
          <h2 className="text-2xl font-bold text-gray-900">Build Your Outfit</h2>
        </div>
        <Button variant="ghost" onClick={onClose}>
          <X className="w-5 h-5" />
        </Button>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        {/* Dynamic Category Slots */}
        <div 
          className="lg:col-span-3 grid gap-6" 
          style={{gridTemplateColumns: `repeat(${Math.min(availableCategories.length, 3)}, 1fr)`}}
        >
          {availableCategories.map((category) => (
            <Card key={category.id} className="border-pink-100">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-semibold text-gray-800">
                  {category.name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {selectedItems[category.id] ? (
                  <div className="space-y-4">
                    {/* Selected Item */}
                    <div className="relative bg-gray-50 p-3 rounded-lg">
                      <button
                        onClick={() => removeItem(category.id)}
                        className="absolute top-2 right-2 bg-red-100 hover:bg-red-200 rounded-full p-1"
                      >
                        <X className="w-4 h-4 text-red-600" />
                      </button>
                      <img
                        src={selectedItems[category.id].images?.[0]}
                        alt={selectedItems[category.id].name}
                        className="w-full h-32 object-cover rounded-md mb-2"
                      />
                      <h4 className="font-medium text-sm">{selectedItems[category.id].name}</h4>
                      <p className="text-pink-600 font-semibold">${selectedItems[category.id].price}</p>
                    </div>

                    {/* Size & Color Selection */}
                    {selectedItems[category.id].sizes && selectedItems[category.id].sizes.length > 0 && (
                      <div>
                        <label className="text-xs font-medium text-gray-700 mb-1 block">Size</label>
                        <select
                          value={selectedSizes[category.id] || ''}
                          onChange={(e) => setSelectedSizes(prev => ({ ...prev, [category.id]: e.target.value }))}
                          className="w-full text-xs border border-gray-200 rounded px-2 py-1"
                        >
                          {selectedItems[category.id].sizes.map(size => (
                            <option key={size} value={size}>{size}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {selectedItems[category.id].colors && selectedItems[category.id].colors.length > 0 && (
                      <div>
                        <label className="text-xs font-medium text-gray-700 mb-1 block">Color</label>
                        <div className="flex flex-wrap gap-1">
                          {selectedItems[category.id].colors.map(color => (
                            <button
                              key={color.name}
                              onClick={() => setSelectedColors(prev => ({ ...prev, [category.id]: color.name }))}
                              className={`w-6 h-6 rounded-full border-2 ${
                                selectedColors[category.id] === color.name 
                                  ? 'border-pink-500 ring-2 ring-pink-200' 
                                  : 'border-gray-300'
                              }`}
                              style={{ backgroundColor: color.hex }}
                              title={color.name}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto">
                    {availableProducts[category.id]?.map(product => (
                      <button
                        key={product.id}
                        onClick={() => selectItem(category.id, product)}
                        className="w-full text-left border border-gray-200 hover:border-pink-300 rounded-lg p-3 transition-colors"
                      >
                        <img
                          src={product.images?.[0]}
                          alt={product.name}
                          className="w-full h-24 object-cover rounded-md mb-2"
                        />
                        <h4 className="font-medium text-xs truncate">{product.name}</h4>
                        <p className="text-pink-600 font-semibold text-sm">${product.price}</p>
                      </button>
                    ))}
                    {(!availableProducts[category.id] || availableProducts[category.id].length === 0) && (
                      <p className="text-gray-500 text-sm text-center py-4">
                        No {category.name.toLowerCase()} items available
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Outfit Summary */}
        <div className="lg:col-span-1">
          <Card className="sticky top-24 border-pink-100">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" />
                Outfit Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                {Object.entries(selectedItems).map(([categoryId, product]) => (
                  <div key={categoryId} className="flex justify-between text-sm">
                    <span>{product.name}</span>
                    <span>${product.price}</span>
                  </div>
                ))}
              </div>
              
              {Object.keys(selectedItems).length > 0 && (
                <>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span>Subtotal</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  
                  {isBundle && (
                    <div className="flex justify-between text-sm text-green-600">
                      <span>Bundle Discount ({bundleDiscount}%)</span>
                      <span>-${discount.toFixed(2)}</span>
                    </div>
                  )}
                  
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                  
                  {isBundle && (
                    <Badge className="w-full justify-center bg-green-100 text-green-800">
                      You saved ${discount.toFixed(2)}!
                    </Badge>
                  )}
                  
                  <Button
                    onClick={addOutfitToCart}
                    className="w-full bg-pink-600 hover:bg-pink-700"
                    disabled={Object.keys(selectedItems).length === 0}
                  >
                    Add Outfit to Cart ({Object.keys(selectedItems).length} items)
                  </Button>
                </>
              )}
              
              {Object.keys(selectedItems).length === 0 && (
                <p className="text-gray-500 text-sm text-center py-8">
                  Select items to build your outfit
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
