import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { X, ZoomIn, ZoomOut, RotateCw, Camera, Download, Upload, User, Users, Loader2 } from 'lucide-react';
import { UploadFile } from '@/api/integrations';

// Professional body templates with new full-body silhouettes
const BODY_TEMPLATES = {
  male: {
    name: 'Male Model',
    fullBodyImage: 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68c1e51494315ec2b6d0572e/d2611bb99_Man.png',
    faceArea: { x: 170, y: 30, width: 60, height: 70 },
    clothingAreas: {
      top: { x: 130, y: 110, width: 140, height: 180 },
      bottom: { x: 140, y: 280, width: 120, height: 280 },
      dress: { x: 130, y: 110, width: 140, height: 450 },
      jacket: { x: 120, y: 100, width: 160, height: 200 }
    }
  },
  female: {
    name: 'Female Model',
    fullBodyImage: 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68c1e51494315ec2b6d0572e/c2a707e92_Woman.png',
    faceArea: { x: 170, y: 40, width: 60, height: 70 },
    clothingAreas: {
      top: { x: 135, y: 120, width: 130, height: 160 },
      bottom: { x: 140, y: 270, width: 120, height: 290 },
      dress: { x: 135, y: 120, width: 130, height: 440 },
      jacket: { x: 125, y: 110, width: 150, height: 180 }
    }
  }
};

// Function to draw basic fallback body
const drawBasicBody = (ctx, bodyType) => {
    ctx.strokeStyle = '#333333';
    ctx.fillStyle = bodyType === 'female' ? '#ffdbcc' : '#e8c5a0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(200, 100, 50, 0, Math.PI * 2); // Head
    ctx.rect(185, 150, 30, 30); // Neck
    if (bodyType === 'female') {
        ctx.rect(130, 180, 140, 220); // Body
    } else {
        ctx.rect(120, 180, 160, 220); // Male Body
    }
    ctx.fill();
    ctx.stroke();
};

// Function to remove white/light backgrounds from product images
const removeBackground = (sourceCanvas, threshold = 240) => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = sourceCanvas.width;
  canvas.height = sourceCanvas.height;
  
  ctx.drawImage(sourceCanvas, 0, 0);
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    
    // If pixel is close to white/light gray, make it transparent
    if (r > threshold && g > threshold && b > threshold) {
      data[i + 3] = 0; // Set alpha to 0 (transparent)
    }
    // For light colors close to white, reduce opacity
    else if (r > threshold - 30 && g > threshold - 30 && b > threshold - 30) {
      data[i + 3] = Math.max(0, data[i + 3] * 0.3); // Reduce opacity
    }
  }
  
  ctx.putImageData(imageData, 0, 0);
  return canvas;
};

// Simple body areas for different clothing types
const getClothingArea = (bodyType, clothingType) => {
  return BODY_TEMPLATES[bodyType].clothingAreas[clothingType];
};

export default function VirtualFittingRoom({ userPhotoUrl, productImageUrl, productName, onClose }) {
  const canvasRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [selectedBody, setSelectedBody] = useState('female');
  const [userFaceImage, setUserFaceImage] = useState(userPhotoUrl);
  const [uploading, setUploading] = useState(false);
  const [clothingType, setClothingType] = useState('top');
  const [fittingSettings, setFittingSettings] = useState({
    scale: 1.0,
    opacity: 0.9,
    offsetX: 0,
    offsetY: 0
  });

  // Auto-detect clothing type from product name
  useEffect(() => {
    const text = `${productName || ''}`.toLowerCase();
    let detectedType = 'top';
    
    if (text.includes('dress') || text.includes('gown')) {
      detectedType = 'dress';
    } else if (text.includes('trouser') || text.includes('pants') || text.includes('shalwar')) {
      detectedType = 'bottom';
    } else if (text.includes('jacket') || text.includes('waistcoat')) {
      detectedType = 'jacket';
    }
    
    setClothingType(detectedType);
  }, [productName]);

  // Redraw when anything changes
  useEffect(() => {
    // Function to load images
    const loadImage = (src) => {
        return new Promise((resolve, reject) => {
            if (!src) {
                reject(new Error("Image source is null"));
                return;
            }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load: ${src}`));
            img.src = src;
        });
    };
    
    const drawEverything = async () => {
      setLoading(true);
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      canvas.width = 400;
      canvas.height = 600;

      // Clear canvas with professional background
      const gradient = ctx.createLinearGradient(0, 0, 0, 600);
      gradient.addColorStop(0, '#f8f9fa');
      gradient.addColorStop(1, '#e9ecef');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 400, 600);

      const bodyTemplate = BODY_TEMPLATES[selectedBody];

      // --- RENDER FULL BODY SILHOUETTE ---
      if (bodyTemplate.fullBodyImage) {
        try {
          const bodyImg = await loadImage(bodyTemplate.fullBodyImage);
          
          // Calculate scaling to fit the canvas while maintaining aspect ratio
          const canvasWidth = 400;
          const canvasHeight = 600;
          const hRatio = canvasWidth / bodyImg.width;
          const vRatio = canvasHeight / bodyImg.height;
          const ratio = Math.min(hRatio, vRatio);
          const scaledWidth = bodyImg.width * ratio;
          const scaledHeight = bodyImg.height * ratio;
          const x = (canvasWidth - scaledWidth) / 2;
          const y = (canvasHeight - scaledHeight) / 2;
          
          ctx.drawImage(bodyImg, x, y, scaledWidth, scaledHeight);
          
        } catch (error) {
          console.log('Error loading full body silhouette, using fallback:', error);
          drawBasicBody(ctx, selectedBody);
        }
      } else {
        // Draw basic body as a fallback if no full body image is provided
        drawBasicBody(ctx, selectedBody);
      }

      // Draw face if uploaded - with better positioning
      if (userFaceImage) {
        try {
          const faceImg = await loadImage(userFaceImage);
          const faceArea = bodyTemplate.faceArea;
          
          // Create circular mask for face
          ctx.save();
          ctx.beginPath();
          ctx.arc(
            faceArea.x + faceArea.width / 2,
            faceArea.y + faceArea.height / 2,
            Math.min(faceArea.width, faceArea.height) / 2,
            0,
            Math.PI * 2
          );
          ctx.clip();
          
          // Draw face with proper aspect ratio
          ctx.drawImage(faceImg, faceArea.x, faceArea.y, faceArea.width, faceArea.height);
          ctx.restore();
          
          // Add subtle border around face
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(
            faceArea.x + faceArea.width / 2,
            faceArea.y + faceArea.height / 2,
            Math.min(faceArea.width, faceArea.height) / 2,
            0,
            Math.PI * 2
          );
          ctx.stroke();
          
        } catch (error) {
            console.log('Face image failed to load:', error)
        }
      }

      // Draw clothing if available - with background removal and better blending
      if (productImageUrl) {
        try {
          const clothingImg = await loadImage(productImageUrl);
          
          // Create a temporary canvas to process the clothing image
          const tempCanvas = document.createElement('canvas');
          const tempCtx = tempCanvas.getContext('2d');
          tempCanvas.width = clothingImg.width;
          tempCanvas.height = clothingImg.height;
          
          // Draw the clothing image to temp canvas
          tempCtx.drawImage(clothingImg, 0, 0);
          
          // Remove background from clothing image
          const processedCanvas = removeBackground(tempCanvas, 235);
          
          const area = getClothingArea(selectedBody, clothingType);
          const finalArea = {
            x: area.x + fittingSettings.offsetX,
            y: area.y + fittingSettings.offsetY,
            width: area.width * fittingSettings.scale,
            height: area.height * fittingSettings.scale
          };

          ctx.save();
          ctx.globalAlpha = fittingSettings.opacity;
          
          // Use 'multiply' blend mode for more natural clothing appearance
          ctx.globalCompositeOperation = 'source-over';
          
          // Add subtle shadow for clothing depth
          ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetX = 2;
          ctx.shadowOffsetY = 2;
          
          ctx.drawImage(processedCanvas, finalArea.x, finalArea.y, finalArea.width, finalArea.height);
          ctx.restore();
          
        } catch (error) {
          console.log('Clothing loading error:', error);
        }
      }
      
      setLoading(false);
    };

    drawEverything();
  }, [selectedBody, userFaceImage, clothingType, fittingSettings, productImageUrl, productName]);

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const result = await UploadFile({ file });
      setUserFaceImage(result.file_url);
    } catch (error) {
      console.error('Error uploading photo:', error);
      alert('Failed to upload photo. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const adjustSetting = (key, delta) => {
    setFittingSettings(prev => {
      let newValue = prev[key] + delta;
      if (key === 'scale') {
        newValue = Math.max(0.3, Math.min(2, newValue));
      } else if (key === 'opacity') {
        newValue = Math.max(0.1, Math.min(1, newValue));
      }
      return { ...prev, [key]: newValue };
    });
  };

  const downloadImage = () => {
    const canvas = canvasRef.current;
    const link = document.createElement('a');
    link.download = `virtual-tryOn-${productName || 'item'}.png`;
    link.href = canvas.toDataURL('image/png', 1.0);
    link.click();
  };

  return (
    <div className="fixed inset-0 bg-black/95 z-50 flex">
      {/* Main Display Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="p-4 border-b border-gray-700 bg-gray-900 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-semibold text-white">Virtual Try-On</h2>
            <p className="text-sm text-gray-300">Try on {productName}</p>
          </div>
          <Button size="sm" variant="ghost" className="text-white hover:bg-gray-700" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </header>

        {/* Body Selection */}
        <div className="p-4 bg-gray-800 border-b border-gray-700">
          <div className="flex items-center gap-4">
            <span className="text-white font-medium">Body Type:</span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={selectedBody === 'female' ? 'default' : 'outline'}
                onClick={() => setSelectedBody('female')}
                className={selectedBody === 'female' ? 'bg-pink-600' : ''}
              >
                <Users className="w-4 h-4 mr-2" />
                Female
              </Button>
              <Button
                size="sm"
                variant={selectedBody === 'male' ? 'default' : 'outline'}
                onClick={() => setSelectedBody('male')}
                className={selectedBody === 'male' ? 'bg-blue-600' : ''}
              >
                <User className="w-4 h-4 mr-2" />
                Male
              </Button>
            </div>

            <div className="ml-auto">
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
                id="face-upload"
                disabled={uploading}
              />
              <label
                htmlFor="face-upload"
                className="cursor-pointer flex items-center px-3 py-1 bg-pink-600 hover:bg-pink-700 rounded text-white text-sm"
              >
                {uploading ? (
                  <>
                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2"></div>
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-3 h-3 mr-2" />
                    {userFaceImage ? 'Change Face' : 'Upload Face'}
                  </>
                )}
              </label>
            </div>
          </div>
        </div>

        {/* Canvas Display */}
        <div className="flex-1 flex items-center justify-center bg-gradient-to-b from-gray-100 to-gray-200 p-6">
          <div className="bg-white p-4 rounded-2xl shadow-2xl relative">
            {loading && (
                <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                    <Loader2 className="w-12 h-12 animate-spin text-pink-500" />
                </div>
            )}
            <canvas
              ref={canvasRef}
              className="rounded-lg border-2 border-gray-300"
              width={400}
              height={600}
            />
          </div>
        </div>
      </div>

      {/* Controls Panel */}
      <div className="w-80 bg-gray-900 border-l border-gray-700 p-6 overflow-y-auto">
        <h3 className="text-lg font-semibold text-white mb-6">Fitting Controls</h3>

        {/* Clothing Type */}
        <div className="mb-6 p-4 bg-gray-800 rounded-lg">
          <h4 className="text-sm font-medium text-white mb-2">Clothing Type</h4>
          <div className="grid grid-cols-2 gap-2">
            {['top', 'bottom', 'dress', 'jacket'].map(type => (
              <Button
                key={type}
                size="sm"
                variant={clothingType === type ? 'default' : 'ghost'}
                onClick={() => setClothingType(type)}
                className={`text-xs ${clothingType === type ? 'bg-pink-600' : 'text-gray-300'}`}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </Button>
            ))}
          </div>
        </div>

        {/* Size Controls */}
        <div className="mb-6">
          <label className="text-sm font-medium text-gray-300 mb-3 block">Size</label>
          <div className="flex gap-2 mb-3">
            <Button size="sm" variant="outline" onClick={() => adjustSetting('scale', -0.1)}>
              <ZoomOut className="w-4 h-4 mr-1" />
              Smaller
            </Button>
            <Button size="sm" variant="outline" onClick={() => adjustSetting('scale', 0.1)}>
              <ZoomIn className="w-4 h-4 mr-1" />
              Bigger
            </Button>
          </div>
          <div className="text-xs text-gray-400 text-center">Scale: {(fittingSettings.scale * 100).toFixed(0)}%</div>
        </div>

        {/* Position Controls */}
        <div className="mb-6">
          <label className="text-sm font-medium text-gray-300 mb-3 block">Position</label>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="outline" onClick={() => adjustSetting('offsetX', -5)}>← Left</Button>
            <Button size="sm" variant="outline" onClick={() => adjustSetting('offsetX', 5)}>Right →</Button>
            <Button size="sm" variant="outline" onClick={() => adjustSetting('offsetY', -5)}>↑ Up</Button>
            <Button size="sm" variant="outline" onClick={() => adjustSetting('offsetY', 5)}>↓ Down</Button>
          </div>
        </div>

        {/* Opacity */}
        <div className="mb-6">
          <label className="text-sm font-medium text-gray-300 mb-3 block">Clothing Opacity</label>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => adjustSetting('opacity', -0.1)}>
              Less Transparent
            </Button>
            <Button size="sm" variant="outline" onClick={() => adjustSetting('opacity', 0.1)}>
              More Transparent
            </Button>
          </div>
          <div className="text-xs text-gray-400 text-center mt-1">Opacity: {(fittingSettings.opacity * 100).toFixed(0)}%</div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <Button onClick={downloadImage} className="w-full bg-pink-600 hover:bg-pink-700">
            <Download className="w-4 h-4 mr-2" />
            Save Image
          </Button>
        </div>
      </div>
    </div>
  );
}