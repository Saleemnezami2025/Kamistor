import React, { useState, useEffect } from 'react';
import { Product } from '@/api/entities';
import ProductCard from './ProductCard';
import { Loader2, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function StyleRecommendations({ profile, onRetakeQuiz }) {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecommendations = async () => {
      setLoading(true);
      try {
        // Filter products by gender first - this is the key improvement!
        const genderFilter = profile.gender ? { category: profile.gender } : {};
        const allProducts = await Product.filter(genderFilter);
        
        const scoredProducts = allProducts.map(product => {
          let score = 0;
          
          // Style matching
          if (profile.style && product.style_tags?.includes(profile.style)) {
            score += 3;
          }
          
          // Occasion matching
          if (profile.occasions?.some(o => product.occasion?.includes(o))) {
            score += 2;
          }
          
          // Size matching
          if (profile.size && product.sizes?.includes(profile.size)) {
            score += 1;
          }
          
          // Fit matching
          if (profile.fit && product.description?.toLowerCase().includes(profile.fit)) {
             score += 1;
          }

          // Age-appropriate styling (bonus points)
          if (profile.age) {
            if (profile.age <= 25 && product.style_tags?.includes('modern')) score += 1;
            if (profile.age >= 35 && product.style_tags?.includes('elegant')) score += 1;
            if (profile.age >= 45 && product.style_tags?.includes('traditional')) score += 1;
          }
          
          return { ...product, score };
        }).filter(p => p.score > 0);

        scoredProducts.sort((a, b) => b.score - a.score);
        
        setRecommendations(scoredProducts.slice(0, 12));
      } catch (error) {
        console.error("Error fetching recommendations:", error);
      } finally {
        setLoading(false);
      }
    };

    if (profile) {
      fetchRecommendations();
    }
  }, [profile]);

  if (loading) {
    return <div className="flex items-center justify-center h-full"><Loader2 className="w-12 h-12 animate-spin text-pink-500" /></div>;
  }
  
  return (
    <div className="p-8">
      <div className="text-center mb-8">
        {profile.profile_photo && (
          <div className="mb-4">
            <img 
              src={profile.profile_photo} 
              alt="Your profile" 
              className="w-20 h-20 mx-auto rounded-full object-cover border-4 border-pink-200"
            />
          </div>
        )}
        <h2 className="text-3xl font-bold text-gray-900">Here are your personalized looks!</h2>
        <p className="text-gray-600 mt-2">
          Based on your style profile: {profile.gender}'s {profile.style} style, 
          age {profile.age ? `${Math.floor(profile.age/10)*10}-${Math.floor(profile.age/10)*10+9}` : ''}, 
          size {profile.size}
        </p>
        {profile.profile_photo && (
          <p className="text-sm text-pink-600 mt-1 flex items-center justify-center gap-1">
            <Camera className="w-4 h-4" />
            Virtual try-on enabled with your photo
          </p>
        )}
      </div>

      {recommendations.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendations.map(product => (
            <div key={product.id} className="relative">
              <ProductCard product={product} />
              {profile.profile_photo && (
                <div className="absolute top-2 left-2 bg-pink-500 text-white text-xs px-2 py-1 rounded-full">
                  Try-On Ready
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-lg text-gray-700">We couldn't find any perfect matches in {profile.gender}'s fashion right now.</p>
          <p className="text-gray-500 mt-2">Try adjusting your preferences for more results.</p>
        </div>
      )}

      <div className="text-center mt-12">
        <Button variant="outline" onClick={onRetakeQuiz}>
          Retake Style Quiz
        </Button>
      </div>
    </div>
  );
}