
import React, { useState, useEffect } from 'react';
import { X, Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { User } from '@/api/entities'; // Changed from User as UserEntity
import { StyleProfile } from '@/api/entities'; // Changed from StyleProfile in '@/api/entities'
import StyleQuiz from './StyleQuiz';
import StyleRecommendations from './StyleRecommendations';

export default function AIHelper({ onClose }) {
  const [view, setView] = useState('loading'); // loading, welcome, quiz, recommendations
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const checkUserAndProfile = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setView('welcome');
        return;
      }
      
      try {
        const currentUser = await User.me(); // Using 'User' directly now
        setUser(currentUser);
        const existingProfile = await StyleProfile.filter({ user_email: currentUser.email });
        if (existingProfile.length > 0) {
          setProfile(existingProfile[0]);
          setView('recommendations');
        } else {
          setView('welcome');
        }
      } catch (error) {
        // Not logged in, show welcome for guest
        setView('welcome');
      }
    };
    checkUserAndProfile();
  }, []);
  
  const handleQuizComplete = (newProfile) => {
    setProfile(newProfile);
    setView('recommendations');
  };

  const renderContent = () => {
    switch (view) {
      case 'loading':
        return <div className="flex flex-col items-center justify-center h-full"><Loader2 className="w-12 h-12 animate-spin text-pink-500" /><p className="mt-4 text-gray-600">Loading your personal stylist...</p></div>;
      case 'welcome':
        return (
          <div className="text-center flex flex-col items-center justify-center h-full p-8">
            <Sparkles className="w-16 h-16 text-pink-500 mb-4" />
            <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome to Your Personal Stylist</h2>
            <p className="text-gray-600 mb-8 max-w-md">Answer a few quick questions to discover outfits tailored perfectly for you. Let's find your look!</p>
            <Button size="lg" className="bg-pink-600 hover:bg-pink-700" onClick={() => setView('quiz')}>
              Find My Style
            </Button>
            {profile && <Button variant="link" onClick={() => setView('recommendations')}>View My Recommendations</Button>}
          </div>
        );
      case 'quiz':
        return <StyleQuiz onComplete={handleQuizComplete} user={user} />;
      case 'recommendations':
        return <StyleRecommendations profile={profile} onRetakeQuiz={() => setView('quiz')} />;
      default:
        return <div>Error</div>;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div 
        className="bg-white rounded-2xl w-full max-w-4xl h-[90vh] max-h-[800px] shadow-2xl flex flex-col overflow-hidden" 
        onClick={(e) => e.stopPropagation()}
      >
        <header className="p-4 border-b flex justify-between items-center bg-gray-50">
          <div className="flex items-center gap-3">
            <Sparkles className="w-6 h-6 text-pink-500" />
            <h2 className="text-lg font-semibold text-gray-800">AI Personal Stylist</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-200">
            <X className="w-5 h-5" />
          </button>
        </header>
        <main className="flex-1 overflow-y-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
