import React, { useState } from 'react';
import { X, LogIn, UserPlus, Gift, Mail, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { auth } from '@/api/apiClient';
import { createPageUrl } from '@/utils';
import { toast } from 'sonner';
import GoogleSignInButton from '@/components/GoogleSignInButton';

export default function LoginModal({ isOpen, onClose }) {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: ''
  });
  const [mfaToken, setMfaToken] = useState(null);
  const [code, setCode] = useState('');

  if (!isOpen) return null;

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      toast.error('Please enter both email and password');
      return;
    }

    setLoading(true);
    try {
      const response = await auth.login({
        email: formData.email,
        password: formData.password
      });

      // Two-step sign-in: ask for the 6-digit code from the authenticator app
      if (response?.mfa_required) {
        setMfaToken(response.mfa_token);
        return;
      }

      if (response && response.token) {
        toast.success('Login successful!');
        // Clear form
        setFormData({ email: '', password: '', full_name: '' });
        // Close modal - this will trigger initializeAppState in Layout
        setTimeout(() => {
          onClose();
        }, 100); // Small delay to ensure token is saved
      } else {
        toast.error('Login failed. Please try again.');
      }
    } catch (error) {
      toast.error(error.response?.data?.error === 'Invalid credentials' ? 'Wrong email or password.' : (error.response?.data?.error || 'Login failed. Please check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password || !formData.full_name) {
      toast.error('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await auth.register({
        email: formData.email,
        password: formData.password,
        full_name: formData.full_name
      });
      
      if (response && response.token) {
        toast.success('Registration successful!');
        // Clear form
        setFormData({ email: '', password: '', full_name: '' });
        // Close modal - this will trigger initializeAppState in Layout
        setTimeout(() => {
          onClose();
        }, 100); // Small delay to ensure token is saved
      } else {
        toast.error('Registration failed. Please try again.');
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await auth.loginMfa(mfaToken, code);
      toast.success('Login successful!');
      setMfaToken(null);
      setCode('');
      setFormData({ email: '', password: '', full_name: '' });
      setTimeout(() => onClose(), 100);
    } catch (error) {
      toast.error(error.response?.data?.error || "That code didn't work");
      if (error.response?.status === 401) setMfaToken(null);
    } finally {
      setLoading(false);
    }
  };

  const renderCodeForm = () => (
    <form onSubmit={submitCode} className="p-8 space-y-6">
      <div className="text-center">
        <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <ShieldCheck className="w-8 h-8 text-pink-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Enter your code</h2>
        <p className="text-gray-600">Open your authenticator app and type the 6-digit code for Kamistor.</p>
      </div>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        autoFocus
        value={code}
        onChange={(e) => setCode(e.target.value)}
        aria-label="6-digit code"
        className="w-full px-4 py-3 text-center text-2xl tracking-[0.4em] border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-pink-500"
        required
      />
      <Button type="submit" disabled={loading} className="w-full bg-pink-600 hover:bg-pink-700 text-white py-3 text-lg">
        {loading ? 'Checking...' : 'Sign in'}
      </Button>
      <button type="button" onClick={() => { setMfaToken(null); setCode(''); }} className="w-full text-sm text-gray-500 hover:text-gray-700">Back</button>
    </form>
  );

  const renderForm = () => (
    <form onSubmit={isLogin ? handleLogin : handleRegister} className="p-8 space-y-6">
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
          {isLogin ? <LogIn className="w-8 h-8 text-pink-600" /> : <UserPlus className="w-8 h-8 text-pink-600" />}
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {isLogin ? 'Welcome Back' : 'Create Account'}
        </h2>
        <p className="text-gray-600">
          {isLogin ? 'Login to your account' : 'Sign up to get started'}
        </p>
      </div>

      <GoogleSignInButton
        mode={isLogin ? 'signin' : 'signup'}
        onBusy={setLoading}
        onSuccess={() => {
          setFormData({ email: '', password: '', full_name: '' });
          setTimeout(() => onClose(), 100);
        }}
      />

      {!isLogin && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Full Name
          </label>
          <div className="relative">
            <input
              type="text"
              name="full_name"
              value={formData.full_name}
              onChange={handleInputChange}
              className="w-full px-4 py-3 pl-11 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-pink-500"
              placeholder="Enter your full name"
              required={!isLogin}
            />
            <UserPlus className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Email
        </label>
        <div className="relative">
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleInputChange}
            className="w-full px-4 py-3 pl-11 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-pink-500"
            placeholder="Enter your email"
            required
          />
          <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Password
        </label>
        <div className="relative">
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleInputChange}
            className="w-full px-4 py-3 pl-11 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-pink-500"
            placeholder="Enter your password"
            required
          />
          <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        </div>
        {isLogin && (
          <a href="/ResetPassword" className="mt-2 inline-block text-sm text-pink-600 hover:text-pink-700">Forgot password?</a>
        )}
      </div>

      <Button
        type="submit"
        disabled={loading}
        className="w-full bg-pink-600 hover:bg-pink-700 text-white py-3 text-lg"
      >
        {loading ? 'Please wait...' : (isLogin ? 'Login' : 'Sign Up')}
      </Button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => {
            setIsLogin(!isLogin);
            setFormData({ email: '', password: '', full_name: '' });
          }}
          className="text-pink-600 hover:text-pink-700 text-sm font-medium"
        >
          {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Login'}
        </button>
      </div>

      {/* Tailors and sellers apply separately (photo ID check), then work from their own app */}
      <div className="rounded-lg border border-gray-200 p-4 text-center">
        <p className="text-sm font-semibold text-gray-900">Are you a tailor or a seller?</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <a href="/Join" onClick={onClose} className="rounded-full border border-pink-600 px-4 py-1.5 text-sm font-semibold text-pink-700 hover:bg-pink-50">Sign up as a tailor</a>
          <a href="/Join?type=seller" onClick={onClose} className="rounded-full border border-gray-300 px-4 py-1.5 text-sm font-semibold text-gray-800 hover:bg-gray-50">Sell on Kamistor</a>
        </div>
        {isLogin && (
          <p className="mt-2 text-xs text-gray-500">
            Already approved? Tailors sign in at <a href="/Atelier" onClick={onClose} className="font-semibold text-pink-700 underline">the Atelier</a>, sellers at the <a href="/Seller" onClick={onClose} className="font-semibold text-pink-700 underline">Seller Centre</a>.
          </p>
        )}
      </div>

      {!isLogin && (
        <div className="mt-6 p-4 bg-pink-50 rounded-lg border border-pink-200">
          <div className="flex items-center justify-center gap-2 text-pink-700 mb-2">
            <Gift className="w-5 h-5" />
            <span className="font-semibold">New User Benefits</span>
          </div>
          <ul className="text-sm text-pink-600 space-y-1">
            <li>• Get your unique referral code instantly</li>
            <li>• Earn store credits when friends use your code</li>
            <li>• Use store credits for future purchases</li>
            <li>• 10% discount for each successful referral</li>
          </ul>
        </div>
      )}
    </form>
  );

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div 
        className="bg-white rounded-2xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden" 
        onClick={(e) => e.stopPropagation()}
      >
        <header className="p-4 border-b flex justify-between items-center bg-gray-50">
          <h2 className="text-lg font-semibold text-gray-800">
            Account Access
          </h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-200">
            <X className="w-5 h-5" />
          </button>
        </header>
        
        <main className="flex-1">
          {mfaToken ? renderCodeForm() : renderForm()}
        </main>
      </div>
    </div>
  );
}