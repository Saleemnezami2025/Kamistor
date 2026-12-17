import React, { useEffect, useRef, useState } from 'react';
import { auth } from '@/api/apiClient';
import { toast } from 'sonner';

// Google's official "Continue with Google" button (Google Identity Services).
// It only appears once GOOGLE_CLIENT_ID is set in backend/.env; until then it renders nothing.

let configPromise = null;
const loadConfig = () => {
  if (!configPromise) {
    configPromise = auth.googleConfig().then((c) => c?.client_id || null).catch(() => {
      configPromise = null; // try again next time the modal opens
      return null;
    });
  }
  return configPromise;
};

let scriptPromise = null;
const loadScript = () => {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { scriptPromise = null; reject(new Error('Google sign-in could not load')); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
};

// Google keeps one callback per page; point it at whichever button is on screen now
let currentHandler = null;
let initializedFor = null;

export default function GoogleSignInButton({ mode = 'signin', onSuccess, onBusy }) {
  const box = useRef(null);
  const [clientId, setClientId] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadConfig().then((id) => { if (alive) setClientId(id); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let alive = true;

    currentHandler = async ({ credential }) => {
      onBusy?.(true);
      try {
        const res = await auth.google(credential);
        if (res?.token) {
          toast.success(res.created ? 'Welcome to Kamistor! Your account is ready.' : 'Signed in with Google');
          onSuccess?.(res);
        }
      } catch (error) {
        toast.error(error.response?.data?.error || 'Google sign-in did not work. Please try again.');
      } finally {
        onBusy?.(false);
      }
    };

    loadScript().then(() => {
      if (!alive || !box.current) return;
      const gid = window.google.accounts.id;
      if (initializedFor !== clientId) {
        gid.initialize({
          client_id: clientId,
          callback: (r) => currentHandler?.(r),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          itp_support: true,
        });
        initializedFor = clientId;
      }
      box.current.innerHTML = '';
      gid.renderButton(box.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: mode === 'signup' ? 'signup_with' : 'continue_with',
        logo_alignment: 'center',
        width: Math.min(400, Math.max(200, box.current.offsetWidth || 320)),
      });
    }).catch(() => alive && setFailed(true));

    return () => { alive = false; };
  }, [clientId, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!clientId || failed) return null;

  return (
    <div>
      <div ref={box} className="flex min-h-[44px] w-full justify-center" />
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-gray-400">
        <span className="h-px flex-1 bg-gray-200" />
        or use your email
        <span className="h-px flex-1 bg-gray-200" />
      </div>
    </div>
  );
}
