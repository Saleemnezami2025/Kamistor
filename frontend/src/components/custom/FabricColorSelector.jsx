import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Sun, Snowflake, Calendar } from "lucide-react";
import { DEFAULT_COLORS } from "@/lib/designs";

export default function FabricColorSelector({ fabric, color, onFabricChange, onColorChange, selectedProduct }) {
  // Use fabrics from selectedProduct if available, otherwise use defaults
  const fabrics = selectedProduct?.available_fabrics?.length > 0 
    ? selectedProduct.available_fabrics.map(f => ({
        value: f.fabric.toLowerCase().replace(/\s+/g, '_'),
        name: f.fabric,
        cost: Number(f.additional_cost) || 0,
        description: f.description,
        image: f.image,
        category: f.category,
        seasonality: f.seasonality,
        texture: f.texture,
        care_instructions: f.care_instructions
      }))
    : [
        { value: "cotton", name: "Cotton", description: "Breathable & comfortable", cost: 0, dari: "نخی" },
        { value: "lawn", name: "Lawn", description: "Lightweight summer fabric", cost: 10, dari: "لان" },
        { value: "linen", name: "Linen", description: "Natural & elegant", cost: 15, dari: "کتان" },
        { value: "silk", name: "Silk", description: "Premium & luxurious", cost: 40, dari: "ابریشم" },
        { value: "cotton_silk", name: "Cotton Silk", description: "Best of both worlds", cost: 25, dari: "نخی ابریشمی" },
        { value: "khaddar", name: "Khaddar", description: "Winter warmth", cost: 15, dari: "کرباس" },
        { value: "wash_and_wear", name: "Wash & Wear", description: "Easy maintenance", cost: 12, dari: "بی‌اتو" },
        { value: "jamawar", name: "Jamawar", description: "Embroidered premium", cost: 50, dari: "جامه‌وار" },
        { value: "karandi", name: "Karandi", description: "Durable & formal", cost: 20, dari: "کرندی" },
        { value: "boski", name: "Boski", description: "Shiny & elegant", cost: 30, dari: "بوسکی" }
      ];

  // The garment's own colours when it lists them (tailor designs always do), otherwise the standard set
  const isLight = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return true;
    const n = parseInt(m[1], 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 225;
  };
  const colors = (selectedProduct?.available_colors?.length ? selectedProduct.available_colors : DEFAULT_COLORS)
    .map(c => (typeof c === 'string' ? { name: c, hex: '#CCCCCC' } : { name: c.name, hex: c.hex || '#CCCCCC' }))
    .map(c => ({ ...c, border: isLight(c.hex) }));

  return (
    <div className="space-y-6">
      {/* Fabric Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-pink-600" />
            Select Fabric
          </CardTitle>
        </CardHeader>
        <CardContent>
          <RadioGroup value={fabric} onValueChange={onFabricChange}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {fabrics.map((f) => (
                <div
                  key={f.value}
                  className={`flex items-start space-x-3 border rounded-lg p-4 cursor-pointer transition-all ${
                    fabric === f.value ? 'border-pink-600 bg-pink-50' : 'border-gray-200 hover:border-pink-300'
                  }`}
                  onClick={() => onFabricChange(f.value)}
                >
                  <RadioGroupItem value={f.value} id={f.value} />
                  {f.image && (
                    <img 
                      src={f.image} 
                      alt={f.name}
                      className="w-16 h-16 object-cover rounded border border-gray-200"
                    />
                  )}
                  <div className="flex-1">
                    <Label htmlFor={f.value} className="cursor-pointer">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{f.name}</span>
                          {f.category && (
                            <Badge variant="outline" className="text-xs capitalize">
                              {f.category}
                            </Badge>
                          )}
                        </div>
                        {f.cost > 0 && (
                          <Badge variant="secondary" className="text-xs">
                            +${f.cost}
                          </Badge>
                        )}
                      </div>
                      {f.description && <p className="text-xs text-gray-600">{f.description}</p>}
                      {f.dari && <p dir="rtl" lang="fa-AF" className="text-xs text-gray-500 mt-1 text-left">{f.dari}</p>}
                      {f.seasonality && (
                        <div className="flex items-center gap-1 mt-1">
                          {f.seasonality === 'summer' && <Sun className="w-3 h-3 text-orange-500" />}
                          {f.seasonality === 'winter' && <Snowflake className="w-3 h-3 text-blue-500" />}
                          {f.seasonality === 'all-season' && <Calendar className="w-3 h-3 text-gray-500" />}
                          <span className="text-xs text-gray-500 capitalize">{f.seasonality.replace('-', ' ')}</span>
                        </div>
                      )}
                      {f.texture && (
                        <p className="text-xs text-gray-500 mt-1">Texture: {f.texture}</p>
                      )}
                    </Label>
                  </div>
                </div>
              ))}
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Color Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Color</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 md:grid-cols-6 gap-3">
            {colors.map((c) => (
              <button
                key={c.name}
                type="button"
                aria-pressed={color === c.name}
                onClick={() => onColorChange(c.name)}
                className={`flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                  color === c.name ? 'border-pink-600 bg-pink-50' : 'border-gray-200 hover:border-pink-300'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-full ${c.border ? 'border-2 border-gray-300' : ''}`}
                  style={{ backgroundColor: c.hex }}
                />
                <span className="text-xs font-medium text-gray-700 text-center">
                  {c.name}
                </span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}