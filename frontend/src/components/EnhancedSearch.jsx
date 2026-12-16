import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { aiProductSearch } from "@/api/functions";
import { visualProductSearch } from "@/api/functions";
import { UploadFile } from "@/api/integrations";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  Search, 
  Camera, 
  Sparkles, 
  Upload, 
  X, 
  Loader2,
  Image as ImageIcon 
} from "lucide-react";
import { toast } from "sonner";
import ProductCard from "./ProductCard";

export default function EnhancedSearch({ isOpen, onClose }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("text");
  const [textQuery, setTextQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [interpretation, setInterpretation] = useState("");
  const [filters, setFilters] = useState({});
  const [uploadedImage, setUploadedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [visualAnalysis, setVisualAnalysis] = useState("");

  const handleTextSearch = async (e) => {
    if (e) e.preventDefault();
    
    if (!textQuery.trim()) {
      toast.error("Please enter a search query");
      return;
    }

    setSearching(true);
    setSearchResults([]);
    setInterpretation("");
    setFilters({});

    try {
      const response = await aiProductSearch({ 
        query: textQuery,
        limit: 12 
      });

      if (response.data.success) {
        setSearchResults(response.data.products || []);
        setInterpretation(response.data.interpretation || "");
        setFilters(response.data.filters || {});
        
        if (response.data.products.length === 0) {
          toast.info("No products found matching your search");
        }
      } else {
        toast.error("Search failed. Please try again.");
      }
    } catch (error) {
      console.error("Search error:", error);
      toast.error("An error occurred during search");
    } finally {
      setSearching(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error("Please upload an image file");
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);

    // Upload image
    setUploading(true);
    try {
      const uploadResponse = await UploadFile({ file });
      setUploadedImage(uploadResponse.file_url);
      toast.success("Image uploaded successfully");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to upload image");
      setImagePreview(null);
    } finally {
      setUploading(false);
    }
  };

  const handleVisualSearch = async () => {
    if (!uploadedImage) {
      toast.error("Please upload an image first");
      return;
    }

    setSearching(true);
    setSearchResults([]);
    setVisualAnalysis("");

    try {
      const response = await visualProductSearch({ 
        imageUrl: uploadedImage,
        limit: 12 
      });

      if (response.data.success) {
        setSearchResults(response.data.products || []);
        setVisualAnalysis(response.data.analysis || "");
        
        if (response.data.products.length === 0) {
          toast.info("No similar products found");
        } else {
          toast.success(`Found ${response.data.products.length} similar items`);
        }
      } else {
        toast.error("Visual search failed. Please try again.");
      }
    } catch (error) {
      console.error("Visual search error:", error);
      toast.error("An error occurred during visual search");
    } finally {
      setSearching(false);
    }
  };

  const clearImageSearch = () => {
    setUploadedImage(null);
    setImagePreview(null);
    setVisualAnalysis("");
    setSearchResults([]);
  };

  const handleClose = () => {
    setTextQuery("");
    setSearchResults([]);
    setInterpretation("");
    setFilters({});
    setUploadedImage(null);
    setImagePreview(null);
    setVisualAnalysis("");
    setActiveTab("text");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <Sparkles className="w-6 h-6 text-pink-600" />
            AI-Powered Search
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="text" className="flex items-center gap-2">
              <Search className="w-4 h-4" />
              Text Search
            </TabsTrigger>
            <TabsTrigger value="image" className="flex items-center gap-2">
              <Camera className="w-4 h-4" />
              Visual Search
            </TabsTrigger>
          </TabsList>

          {/* Text Search Tab */}
          <TabsContent value="text" className="space-y-6">
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-pink-50 to-purple-50 p-4 rounded-lg">
                <p className="text-sm text-gray-700">
                  <Sparkles className="w-4 h-4 inline mr-1 text-pink-600" />
                  Try natural language! Examples: "red elegant dress for a wedding", "casual blue shirt for men", "kids party outfit"
                </p>
              </div>

              <form onSubmit={handleTextSearch} className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    type="text"
                    placeholder="Describe what you're looking for..."
                    value={textQuery}
                    onChange={(e) => setTextQuery(e.target.value)}
                    className="pl-12 h-12 text-base"
                  />
                </div>
                <Button 
                  type="submit" 
                  disabled={searching}
                  className="h-12 px-6 bg-pink-600 hover:bg-pink-700"
                >
                  {searching ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Searching...
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5 mr-2" />
                      Search
                    </>
                  )}
                </Button>
              </form>

              {/* AI Interpretation */}
              {interpretation && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm font-medium text-blue-900 mb-2">
                    AI Understanding:
                  </p>
                  <p className="text-sm text-blue-700">{interpretation}</p>
                  
                  {/* Filters Applied */}
                  {Object.keys(filters).some(key => filters[key]?.length > 0) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {Object.entries(filters).map(([key, values]) => 
                        values?.length > 0 && values.map((value, idx) => (
                          <Badge key={`${key}-${idx}`} variant="secondary" className="text-xs">
                            {key}: {value}
                          </Badge>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">
                  Found {searchResults.length} Products
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {searchResults.map((product) => (
                    <div key={product.id} onClick={handleClose}>
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Visual Search Tab */}
          <TabsContent value="image" className="space-y-6">
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-4 rounded-lg">
                <p className="text-sm text-gray-700">
                  <Camera className="w-4 h-4 inline mr-1 text-purple-600" />
                  Upload a photo of any clothing item and we'll find similar products in our catalog!
                </p>
              </div>

              {/* Image Upload Area */}
              {!imagePreview ? (
                <label className="block">
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-pink-500 transition-colors cursor-pointer">
                    {uploading ? (
                      <div className="flex flex-col items-center gap-3">
                        <Loader2 className="w-12 h-12 text-pink-600 animate-spin" />
                        <p className="text-gray-600">Uploading image...</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3">
                        <Upload className="w-12 h-12 text-gray-400" />
                        <div>
                          <p className="text-lg font-medium text-gray-700">
                            Click to upload an image
                          </p>
                          <p className="text-sm text-gray-500 mt-1">
                            PNG, JPG up to 10MB
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              ) : (
                <div className="space-y-4">
                  {/* Image Preview */}
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Uploaded"
                      className="w-full h-64 object-contain bg-gray-50 rounded-lg"
                    />
                    <button
                      onClick={clearImageSearch}
                      className="absolute top-2 right-2 p-2 bg-white rounded-full shadow-lg hover:bg-gray-100"
                    >
                      <X className="w-5 h-5 text-gray-600" />
                    </button>
                  </div>

                  {/* Search Button */}
                  <Button
                    onClick={handleVisualSearch}
                    disabled={searching || !uploadedImage}
                    className="w-full h-12 bg-purple-600 hover:bg-purple-700"
                  >
                    {searching ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Finding Similar Items...
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-5 h-5 mr-2" />
                        Find Similar Products
                      </>
                    )}
                  </Button>

                  {/* Visual Analysis */}
                  {visualAnalysis && (
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                      <p className="text-sm font-medium text-purple-900 mb-2">
                        AI Analysis:
                      </p>
                      <p className="text-sm text-purple-700">{visualAnalysis}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Visual Search Results */}
            {searchResults.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">
                  Similar Products ({searchResults.length})
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {searchResults.map((product) => (
                    <div key={product.id} onClick={handleClose}>
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}