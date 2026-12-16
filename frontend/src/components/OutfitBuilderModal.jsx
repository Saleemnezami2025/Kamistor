import React from 'react';
import OutfitBuilder from './OutfitBuilder';

export default function OutfitBuilderModal({ isOpen, onClose, category = 'women' }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-7xl h-[90vh] max-h-[900px] shadow-2xl flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <OutfitBuilder onClose={onClose} initialCategory={category} />
        </div>
      </div>
    </div>
  );
}