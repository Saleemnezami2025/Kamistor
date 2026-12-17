import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Scissors } from "lucide-react";

// embroidery: { available, cost } from the chosen garment (a tailor's design may not offer it)
export default function CustomizationOptions({ customizations, onChange, embroidery = { available: true, cost: 15 } }) {
  const collarStyles = [
    "Band Collar (یخن بند)",
    "Mandarin Collar (یخن چینایی)",
    "Regular Collar (یخن معمولی)",
    "No Collar (بی‌یخن)"
  ];

  const sleeveStyles = [
    "Full Sleeve (آستین دراز)",
    "Three Quarter (آستین سه‌ربع)",
    "Half Sleeve (نیم‌آستین)",
    "Sleeveless (بی‌آستین)"
  ];

  const handleChange = (key, value) => {
    onChange({
      ...customizations,
      [key]: value
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scissors className="w-5 h-5 text-pink-600" />
          Customization Options
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Collar Style */}
        <div className="space-y-2">
          <Label htmlFor="collar">Collar Style</Label>
          <Select
            value={customizations?.collar_style || ""}
            onValueChange={(value) => handleChange("collar_style", value)}
          >
            <SelectTrigger id="collar">
              <SelectValue placeholder="Select collar style" />
            </SelectTrigger>
            <SelectContent>
              {collarStyles.map((style) => (
                <SelectItem key={style} value={style}>
                  {style}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Sleeve Style */}
        <div className="space-y-2">
          <Label htmlFor="sleeve">Sleeve Style</Label>
          <Select
            value={customizations?.sleeve_style || ""}
            onValueChange={(value) => handleChange("sleeve_style", value)}
          >
            <SelectTrigger id="sleeve">
              <SelectValue placeholder="Select sleeve style" />
            </SelectTrigger>
            <SelectContent>
              {sleeveStyles.map((style) => (
                <SelectItem key={style} value={style}>
                  {style}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Embroidery */}
        {embroidery.available && (
        <div className="flex items-center justify-between p-4 bg-pink-50 rounded-lg">
          <div className="flex-1">
            <Label htmlFor="embroidery" className="text-base font-semibold">
              Add Embroidery
            </Label>
            <p className="text-sm text-gray-600 mt-1">
              Beautiful hand-embroidered designs
            </p>
            <Badge variant="secondary" className="mt-2">{Number(embroidery.cost) > 0 ? `+$${Number(embroidery.cost).toFixed(2)}` : 'Included'}</Badge>
          </div>
          <Switch
            id="embroidery"
            checked={customizations?.embroidery || false}
            onCheckedChange={(checked) => handleChange("embroidery", checked)}
          />
        </div>
        )}

        {/* Embroidery Details */}
        {embroidery.available && customizations?.embroidery && (
          <div className="space-y-2">
            <Label htmlFor="embroidery-details">Embroidery Details</Label>
            <Textarea
              id="embroidery-details"
              placeholder="Describe embroidery placement and design (e.g., Gold thread on collar and cuffs)"
              value={customizations?.embroidery_details || ""}
              onChange={(e) => handleChange("embroidery_details", e.target.value)}
              rows={3}
            />
          </div>
        )}

        {/* Special Instructions */}
        <div className="space-y-2">
          <Label htmlFor="instructions">Special Instructions (Optional)</Label>
          <Textarea
            id="instructions"
            placeholder="Any additional requirements or preferences..."
            value={customizations?.special_instructions || ""}
            onChange={(e) => handleChange("special_instructions", e.target.value)}
            rows={4}
          />
          <p className="text-xs text-gray-500">
            Include any specific requests regarding fit, style, or design
          </p>
        </div>
      </CardContent>
    </Card>
  );
}