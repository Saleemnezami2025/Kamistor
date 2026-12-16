import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { User } from '@/api/entities';
import LoginModal from '../components/LoginModal';
import Seo from '../components/Seo';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [showLogin, setShowLogin] = useState(false);
  const [message, setMessage] = useState('');

  // Already signed in as admin? Go straight to the dashboard.
  const checkUser = useCallback(async (afterLogin = false) => {
    if (!localStorage.getItem('token')) {
      if (afterLogin) setMessage('');
      return;
    }
    try {
      const currentUser = await User.me();
      if (currentUser.role === 'admin') {
        navigate(createPageUrl('Admin'));
      } else if (currentUser.role === 'tailor') {
        navigate(createPageUrl('Atelier'));
      } else if (afterLogin) {
        setMessage("This account doesn't have admin access.");
      }
    } catch (error) {
      // Not signed in
    }
  }, [navigate]);

  useEffect(() => { checkUser(); }, [checkUser]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-cream px-4 py-16">
      <Seo title="Admin sign in | Kamistor" path="/AdminLogin" noindex />
      <div className="w-full max-w-sm text-center">
        <p className="eyebrow">Kamistor</p>
        <h1 className="mt-2 font-display text-5xl">Admin</h1>
        <p className="mt-3 text-sm text-ink-muted">Sign in with an administrator account to manage the store.</p>
        {message && <p role="alert" className="mt-4 text-sm text-rose-600">{message}</p>}
        <button type="button" onClick={() => setShowLogin(true)} className="btn-ink mt-8 w-full">Sign in</button>
        <p className="mt-6 text-xs text-ink-muted">
          Tailors sign in at <a href={createPageUrl('Atelier')} className="underline underline-offset-2">the Atelier</a>.
        </p>
      </div>
      <LoginModal
        isOpen={showLogin}
        onClose={() => {
          setShowLogin(false);
          checkUser(true);
        }}
      />
    </div>
  );
}
