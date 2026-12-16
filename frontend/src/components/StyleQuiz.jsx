import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { StyleProfile } from '@/api/entities';
import { Loader2, Upload } from 'lucide-react';
import { UploadFile } from '@/api/integrations';

const quizSteps = [
  { 
    id: 'gender', 
    title: 'What are you shopping for?', 
    options: [
      { value: 'women', label: 'Women\'s Fashion' },
      { value: 'men', label: 'Men\'s Fashion' },
      { value: 'kids', label: 'Kids Fashion' }
    ]
  },
  { 
    id: 'age', 
    title: 'What is your age range?', 
    options: [
      { value: 18, label: '18-25' },
      { value: 30, label: '26-35' },
      { value: 40, label: '36-45' },
      { value: 50, label: '46-55' },
      { value: 60, label: '55+' }
    ]
  },
  { 
    id: 'photo', 
    title: 'Upload your photo', 
    subtitle: 'Upload your face photo for virtual try-on experience',
    type: 'photo'
  },
  { 
    id: 'style', 
    title: 'What is your preferred style?', 
    options: [
      { value: 'casual', label: 'Casual' },
      { value: 'elegant', label: 'Elegant' },
      { value: 'traditional', label: 'Traditional' },
      { value: 'modern', label: 'Modern' }
    ]
  },
  { 
    id: 'occasions', 
    title: 'What occasions are you shopping for?', 
    options: [
      { value: 'wedding', label: 'Wedding' },
      { value: 'eid', label: 'Eid' },
      { value: 'daily', label: 'Daily Wear' },
      { value: 'party', label: 'Party' }
    ], 
    multiple: true 
  },
  { 
    id: 'colors', 
    title: 'Which colors do you prefer?', 
    options: [
      { value: 'Reds & Pinks', label: 'Reds & Pinks' },
      { value: 'Blues & Greens', label: 'Blues & Greens' },
      { value: 'Earth Tones', label: 'Earth Tones' },
      { value: 'Neutrals', label: 'Neutrals' }
    ], 
    multiple: true 
  },
  { 
    id: "fit", 
    title: "How do you like your clothes to fit?", 
    options: [
      { value: "slim", label: "Slim Fit" },
      { value: "regular", label: "Regular Fit" },
      { value: "loose", label: "Loose Fit" }
    ]
  },
  { 
    id: "size", 
    title: "What is your typical size?", 
    options: [
      { value: "XS", label: "XS" },
      { value: "S", label: "S" },
      { value: "M", label: "M" },
      { value: "L", label: "L" },
      { value: "XL", label: "XL" },
      { value: "XXL", label: "XXL" }
    ]
  },
];

export default function StyleQuiz({ onComplete, user }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleAnswer = (questionId, answer, isMultiple) => {
    if (isMultiple) {
        const currentAnswers = answers[questionId] || [];
        const newAnswers = currentAnswers.includes(answer) 
            ? currentAnswers.filter(a => a !== answer)
            : [...currentAnswers, answer];
        setAnswers(prev => ({...prev, [questionId]: newAnswers}));
    } else {
        setAnswers(prev => ({...prev, [questionId]: answer}));
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const result = await UploadFile({ file });
      setAnswers(prev => ({...prev, photo: result.file_url}));
    } catch (error) {
      console.error('Error uploading photo:', error);
      alert('Failed to upload photo. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleNext = () => {
    if (step < quizSteps.length - 1) {
      setStep(step + 1);
    } else {
      handleSubmit();
    }
  };

  const canProceed = () => {
    const currentStep = quizSteps[step];
    if (currentStep.id === 'photo') return true; // Photo is optional
    if (currentStep.multiple) {
      return answers[currentStep.id] && answers[currentStep.id].length > 0;
    }
    return answers[currentStep.id];
  };
  
  const handleSubmit = async () => {
    setLoading(true);
    const finalProfileData = {
      gender: answers.gender,
      age: answers.age,
      profile_photo: answers.photo || null,
      style: answers.style?.toLowerCase(),
      occasions: answers.occasions?.map(o => o.toLowerCase()),
      colors: answers.colors,
      fit: answers.fit?.toLowerCase(),
      size: answers.size,
      user_email: user ? user.email : 'guest'
    };
    
    try {
      if (user) {
        // Check if a profile exists to update, otherwise create
        const existing = await StyleProfile.filter({ user_email: user.email });
        if (existing.length > 0) {
          const updatedProfile = await StyleProfile.update(existing[0].id, finalProfileData);
          onComplete(updatedProfile);
        } else {
          const newProfile = await StyleProfile.create(finalProfileData);
          onComplete(newProfile);
        }
      } else {
        // For guests, we just pass the data without saving
        onComplete(finalProfileData);
      }
    } catch (error) {
      console.error("Error saving style profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const currentStep = quizSteps[step];

  return (
    <div className="p-8 flex flex-col h-full">
      <div className="flex-1">
        <h3 className="text-2xl font-bold text-center mb-2">{currentStep.title}</h3>
        {currentStep.subtitle && (
          <p className="text-center text-gray-500 mb-2">{currentStep.subtitle}</p>
        )}
        <p className="text-center text-gray-500 mb-8">
          {currentStep.multiple ? 'You can select more than one.' : 
           currentStep.type === 'photo' ? 'This helps us show you virtual try-on with your face.' : 
           'Select one.'}
        </p>

        {/* Photo Upload Step */}
        {currentStep.type === 'photo' ? (
          <div className="max-w-md mx-auto">
            <div className="border-2 border-dashed border-pink-300 rounded-lg p-8 text-center">
              {answers.photo ? (
                <div className="space-y-4">
                  <img 
                    src={answers.photo} 
                    alt="Your uploaded photo" 
                    className="w-32 h-32 mx-auto rounded-full object-cover border-4 border-pink-200"
                  />
                  <p className="text-green-600 font-medium">Photo uploaded successfully!</p>
                  <p className="text-sm text-pink-600">✨ Virtual try-on is now enabled for you!</p>
                  <Button
                    variant="outline"
                    onClick={() => setAnswers(prev => ({...prev, photo: null}))}
                  >
                    Change Photo
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <Upload className="w-16 h-16 text-pink-400 mx-auto" />
                  <div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      id="photo-upload"
                      disabled={uploading}
                    />
                    <label
                      htmlFor="photo-upload"
                      className={`cursor-pointer inline-flex items-center px-6 py-3 border border-pink-300 rounded-lg text-pink-600 hover:bg-pink-50 ${uploading ? 'opacity-50' : ''}`}
                    >
                      {uploading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4 mr-2" />
                          Upload Your Face Photo
                        </>
                      )}
                    </label>
                  </div>
                  <p className="text-xs text-gray-500">
                    Upload a clear face photo to enable virtual try-on experience
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Regular Options */
          <div className="grid grid-cols-2 gap-4 max-w-lg mx-auto">
            {currentStep.options?.map(option => {
              const optionValue = typeof option === 'string' ? option : option.value;
              const optionLabel = typeof option === 'string' ? option : option.label;
              
              const isSelected = currentStep.multiple 
                  ? (answers[currentStep.id] || []).includes(optionValue)
                  : answers[currentStep.id] === optionValue;
              
              return (
                <button
                  key={optionValue}
                  onClick={() => handleAnswer(currentStep.id, optionValue, currentStep.multiple)}
                  className={`p-6 rounded-lg text-lg font-semibold border-2 transition-all duration-200 text-center ${
                    isSelected ? 'bg-pink-500 text-white border-pink-500 shadow-lg scale-105' : 'bg-white hover:bg-pink-50 border-gray-200 hover:border-pink-300'
                  }`}
                >
                  <div className="text-sm">{optionLabel}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>
      
      <div className="flex justify-between items-center mt-8">
        <Button variant="ghost" onClick={() => setStep(s => Math.max(0, s-1))} disabled={step === 0}>
          Back
        </Button>
        <div className="flex-1 text-center text-sm text-gray-500">
          Step {step + 1} of {quizSteps.length}
        </div>
        <Button 
          onClick={handleNext} 
          disabled={!canProceed() || uploading} 
          className="bg-pink-600 hover:bg-pink-700"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin"/>
          ) : (
            step === quizSteps.length - 1 ? 'Get My Results' : 'Next'
          )}
        </Button>
      </div>
    </div>
  );
}