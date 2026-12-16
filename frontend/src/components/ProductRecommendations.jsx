import React, { useState, useEffect, useRef, useMemo } from "react";
import { User } from "@/api/entities";
import { getProductRecommendations } from "@/api/functions";
import ProductCard from "./ProductCard";
import { Sparkles, Loader2, TrendingUp, Heart, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Helper to get/set browsing history in localStorage
const getBrowsingHistory = () => {
  try {
    return JSON.parse(localStorage.getItem('viewedProducts') || '[]');
  } catch {
    return [];
  }
};

const addToBrowsingHistory = (productId) => {
  const history = getBrowsingHistory();
  // Remove if exists and add to front
  const filtered = history.filter(id => id !== productId);
  const updated = [productId, ...filtered].slice(0, 50); // Keep last 50
  localStorage.setItem('viewedProducts', JSON.stringify(updated));
};

export default function ProductRecommendations({ 
  currentProducts = [], 
  context = "homepage", 
  title,
  subtitle,
  limit = 6,
  showBadge = true,
  className = ""
}) {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reasoning, setReasoning] = useState("");
  const [isPersonalized, setIsPersonalized] = useState(false);
  const loadingRef = useRef(false);
  const lastLoadKeyRef = useRef('');

  // Memoize product IDs to prevent unnecessary re-renders
  const productIds = useMemo(() => 
    currentProducts.map(p => p.id).join(','), 
    [currentProducts]
  );

  // Track current product views
  useEffect(() => {
    if (currentProducts.length > 0 && context === 'product_detail') {
      currentProducts.forEach(p => addToBrowsingHistory(p.id));
    }
  }, [productIds, context]);

  useEffect(() => {
    // Create a unique key for this load
    const loadKey = `${productIds}-${context}-${limit}`;
    
    // Only load if key changed and not already loading
    if (loadKey !== lastLoadKeyRef.current && !loadingRef.current) {
      lastLoadKeyRef.current = loadKey;
      loadingRef.current = true;
      setLoading(true);
      
      (async () => {
        try {
          // Get current user email if available
          let userEmail = null;
          const token = localStorage.getItem('token');
          if (token) {
            try {
              const user = await User.me();
              userEmail = user.email;
            } catch (error) {
              // User not logged in - silently fail
            }
          }

          // Get browsing history
          const viewedProductIds = getBrowsingHistory();

          // Call recommendation function
          const response = await getProductRecommendations({
            currentProducts,
            userEmail,
            context,
            limit,
            viewedProductIds,
            excludeProductIds: currentProducts.map(p => p.id)
          });

          if (response && response.data) {
            if (response.data.success) {
              setRecommendations(response.data.recommendations || []);
              setReasoning(response.data.reasoning || "");
              setIsPersonalized(response.data.isPersonalized || false);
            } else {
              // Silently handle - recommendations not available
              setRecommendations([]);
            }
          } else {
            setRecommendations([]);
          }
        } catch (error) {
          // Silently handle errors - recommendations are optional
          setRecommendations([]);
        } finally {
          setLoading(false);
          loadingRef.current = false;
        }
      })();
    }
  }, [productIds, context, limit, currentProducts]);

  // Determine title and icon based on context
  const getDisplayTitle = () => {
    if (title) return title;
    
    switch (context) {
      case 'homepage':
        return isPersonalized ? "Recommended For You" : "Trending Now";
      case 'product_detail':
        return "You Might Also Like";
      case 'cart':
        return "Complete Your Look";
      default:
        return "Recommended Products";
    }
  };

  const getIcon = () => {
    if (isPersonalized) return <Sparkles className="w-6 h-6 text-pink-600" />;
    
    switch (context) {
      case 'homepage':
        return <TrendingUp className="w-6 h-6 text-pink-600" />;
      case 'cart':
        return <Heart className="w-6 h-6 text-pink-600" />;
      default:
        return <Sparkles className="w-6 h-6 text-pink-600" />;
    }
  };

  const getSubtitle = () => {
    if (subtitle) return subtitle;
    if (reasoning) return reasoning;
    
    if (isPersonalized) {
      return "Curated based on your browsing history and preferences";
    }
    return "Discover our most popular picks";
  };

  if (loading) {
    return (
      <div className={`py-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-pink-50 to-purple-50 ${className}`}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Sparkles className="w-6 h-6 text-pink-600 animate-pulse" />
              <h2 className="text-2xl font-bold text-gray-900">{getDisplayTitle()}</h2>
            </div>
            <p className="text-gray-600">Finding perfect recommendations for you...</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(Math.min(limit, 3))].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-0">
                  <div className="aspect-[4/5] bg-gray-200 rounded-t-lg" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                    <div className="h-4 bg-gray-200 rounded w-1/2" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return null; // Don't show section if no recommendations
  }

  return (
    <div className={`py-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-pink-50 to-purple-50 ${className}`}>
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            {getIcon()}
            <h2 className="text-2xl font-bold text-gray-900">{getDisplayTitle()}</h2>
            {showBadge && isPersonalized && (
              <Badge className="bg-pink-100 text-pink-700 border-pink-200">
                <Sparkles className="w-3 h-3 mr-1" />
                AI Powered
              </Badge>
            )}
          </div>
          <p className="text-gray-600 max-w-2xl mx-auto">{getSubtitle()}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendations.slice(0, limit).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Export helper for tracking views from other components
export { addToBrowsingHistory, getBrowsingHistory };