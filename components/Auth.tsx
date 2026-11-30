import React, { useState, useEffect } from 'react';
import { User, SubjectId } from '../types';
import { WALL_COLORS, FLOOR_COLORS, SUBJECTS } from '../constants';
import { supabase } from '../lib/supabase';

interface AuthProps {
  onLogin: (user: User) => void;
  initialMode?: 'login' | 'signup';
  isRecovering?: boolean;
  onPasswordUpdated?: () => void;
  onBack?: () => void;
}

type AuthView = 'login' | 'signup' | 'reset-request' | 'reset-password' | 'update-password';

const sanitizeEmail = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, '');

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const getAuthErrorMessage = (error: unknown, action: 'sign up' | 'log in') => {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : '';

  if (/failed to fetch|fetch failed|networkerror|load failed/i.test(message)) {
    return 'Unable to reach the account service. Check your connection and confirm the Supabase project URL is active.';
  }

  if (action === 'log in' && /invalid login credentials/i.test(message)) {
    return 'Incorrect email or password. Please try again! ❌';
  }

  return message || `Could not ${action}. Please try again.`;
};

const Auth: React.FC<AuthProps> = ({ onLogin, initialMode = 'login', isRecovering = false, onPasswordUpdated, onBack }) => {
  const [view, setView] = useState<AuthView>(isRecovering ? 'update-password' : initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Don't override the recovery screen with the login screen.
    // (This was the second half of the auto-login bug: mounting Auth
    // with initialMode='login' reset the view away from update-password.)
    if (!isRecovering) {
      setView(initialMode);
    }
  }, [initialMode, isRecovering]);

  useEffect(() => {
    if (isRecovering) {
      setView('update-password');
      setError('');
      setSuccess('');
      setShowPassword(false);
    }
  }, [isRecovering]);

  // Removed localStorage helpers as we are migrating to Supabase

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const normalizedEmail = sanitizeEmail(email);

    if (!username || !normalizedEmail || !password) {
      setError('Please fill in all fields.');
      setLoading(false);
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      setError('Please enter a valid email address.');
      setLoading(false);
      return;
    }

    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            username: username
          }
        }
      });

      if (authError) throw authError;

      if (authData.user) {
        // Create the initial profile record
        const { error: profileError } = await supabase.from('profiles').upsert({
          id: authData.user.id,
          username: username,
          email: normalizedEmail,
          hidden_subject_ids: [],
          progress: {}
        }, { onConflict: 'id' });

        if (profileError) {
          console.error('Profile upsert failed after signup:', profileError);
        }

        setSuccess('Account created! Please check your email for verification (if enabled) or log in now. 🎉');
        setView('login');
        setUsername('');
        setPassword('');
      }
    } catch (err: any) {
      console.error('Sign up failed:', err);
      setError(getAuthErrorMessage(err, 'sign up'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const normalizedEmail = sanitizeEmail(email);

    if (!normalizedEmail || !password) {
      setError('Please enter your email and password.');
      setLoading(false);
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      setError('Please enter a valid email address.');
      setLoading(false);
      return;
    }

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (authError) throw authError;

      if (data.user) {
        // App.tsx will handle the session change and fetch user data
        // but we'll call onLogin with a placeholder if needed, 
        // though App.tsx should ideally listen to onAuthStateChange
        onLogin({
          id: data.user.id,
          username: data.user.user_metadata?.username || 'Teacher',
          email: data.user.email!,
          customSubjects: [],
          hiddenSubjectIds: [],
          classroomDesigns: {},
          progress: {}
        });
      }
    } catch (err: any) {
      setError(getAuthErrorMessage(err, 'log in'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    const normalizedEmail = sanitizeEmail(email);

    if (!normalizedEmail) {
      setError('Enter your email to reset.');
      setLoading(false);
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      setError('Please enter a valid email address.');
      setLoading(false);
      return;
    }

    try {
      // Check if the email exists (Passive check - we won't block if RLS prevents lookup)
      await supabase
        .from('profiles')
        .select('id')
        .eq('email', normalizedEmail);

      // We proceed directly to Supabase Auth. 
      // Supabase is designed to handle this securely without leaking user existence.
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: window.location.origin
      });

      if (error) {
        if (error.message.includes('rate limit')) {
          setError('Too many requests! Please wait a moment. ⏳');
        } else {
          setError('We couldn\'t find an account or something went wrong. 🔍');
        }
      } else {
        setSuccess('Reset link sent! Check your email inbox. 📩');
        // We'll give the user some time to read the success message
        setTimeout(() => setView('login'), 3000);
      }
    } catch (err: any) {
      setError('Something went wrong. Please try again! ❌');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters. 🛡️');
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match! 👯');
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setError(error.message + ' ❌');
      } else {
        setSuccess('Password updated! Please log in with your new password. 🎉');
        // Sign out of the recovery session so the user must log in with
        // the new password — and so their password manager can offer to
        // save it on the login screen. onPasswordUpdated() sends them
        // there; App.tsx sets the view back to login.
        setTimeout(async () => {
          await supabase.auth.signOut();
          if (onPasswordUpdated) onPasswordUpdated();
        }, 2000);
      }
    } catch (err: any) {
      setError('Failed to update password. Please try again! ❌');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    await handleUpdatePassword(e);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#F0F9FF] p-4 sm:p-6 font-['Fredoka'] relative">
      {onBack && (
        <button 
          onClick={onBack}
          className="absolute top-4 left-4 sm:top-8 sm:left-8 text-gray-400 hover:text-blue-500 font-bold transition-colors flex items-center gap-2 text-sm sm:text-base"
        >
          <span className="text-lg sm:text-xl">←</span> Back Home
        </button>
      )}

      <div className="bg-white p-8 sm:p-12 rounded-[2.5rem] sm:rounded-[3.5rem] shadow-2xl w-full max-w-md border-b-[12px] sm:border-b-[16px] border-blue-100 transition-all duration-500 animate-zoom-in">
        
        <div className="text-center mb-8 sm:mb-10">
          <h1 className="text-2xl sm:text-4xl font-bold text-gray-800 mb-2 tracking-tight">
            {view === 'login' && 'Welcome Back!'}
            {view === 'signup' && 'Start Your Journey'}
            {view === 'reset-request' && 'Oops! Forgotten?'}
            {view === 'reset-password' && 'New Secret Key'}
            {view === 'update-password' && 'Update Secret Key'}
          </h1>
          <p className="text-gray-400 font-medium text-xs sm:text-sm">
            {view === 'login' && 'Log in to your magical classroom.'}
            {view === 'signup' && 'Create an account to begin teaching.'}
            {view === 'reset-request' && 'We\'ll help you get back into your room.'}
            {view === 'reset-password' && 'Make it strong and easy to remember!'}
            {view === 'update-password' && 'Almost there! Set your new password below.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-red-50 border-2 border-red-100 text-red-500 rounded-2xl font-bold text-xs sm:text-sm animate-shake text-center">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-green-50 border-2 border-green-100 text-green-600 rounded-2xl font-bold text-xs sm:text-sm text-center">
            {success}
          </div>
        )}

        {view === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">Email Address</label>
              <input
                type="email"
                name="email"
                autoComplete="username"
                placeholder="example@school.com"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between items-center px-4">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
                <button 
                  type="button" 
                  onClick={() => setView('reset-request')}
                  className="text-xs font-bold text-blue-400 hover:text-blue-600 uppercase tracking-wider"
                >
                  Forgot?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full px-6 sm:px-8 py-3 sm:py-4 pr-12 sm:pr-16 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 p-2 hover:bg-white/50 rounded-full transition-colors text-xl sm:text-2xl"
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-500 hover:bg-blue-600 disabled:opacity-60 disabled:cursor-wait text-white font-bold py-4 sm:py-5 rounded-2xl sm:rounded-3xl text-xl sm:text-2xl shadow-xl border-b-8 border-blue-700 transition-all hover:scale-[1.02] active:translate-y-1 active:border-b-0 mt-4 sm:mt-6"
            >
              {loading ? 'Logging in…' : 'Log In 🚀'}
            </button>
          </form>
        )}

        {view === 'signup' && (
          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">Username</label>
              <input
                type="text"
                name="username"
                autoComplete="username"
                placeholder="Teacher Name"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] sm:text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">Email Address</label>
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder="example@school.com"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  className="w-full px-6 sm:px-8 py-3 sm:py-4 pr-12 sm:pr-16 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 p-2 hover:bg-white/50 rounded-full transition-colors text-xl sm:text-2xl"
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-500 hover:bg-blue-600 disabled:opacity-60 disabled:cursor-wait text-white font-bold py-4 sm:py-5 rounded-2xl sm:rounded-3xl text-xl sm:text-2xl shadow-xl border-b-8 border-blue-700 transition-all hover:scale-[1.02] active:translate-y-1 active:border-b-0 mt-4 sm:mt-6"
            >
              {loading ? 'Creating account…' : 'Create Account ✨'}
            </button>
          </form>
        )}

        {view === 'reset-request' && (
          <form onSubmit={handleResetRequest} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">Your Email</label>
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder="example@school.com"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-4 sm:py-5 rounded-2xl sm:rounded-3xl text-xl sm:text-2xl shadow-xl border-b-8 border-orange-700 transition-all hover:scale-[1.02] active:translate-y-1 active:border-b-0 mt-4 sm:mt-6"
            >
              Send Reset Link 📧
            </button>
            <button 
              type="button" 
              onClick={() => setView('login')}
              className="w-full py-2 text-gray-400 font-bold hover:text-gray-600 text-sm"
            >
              Wait, I remember it! 🔙
            </button>
          </form>
        )}

        {view === 'update-password' && (
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">New Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="new-password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  className="w-full px-6 sm:px-8 py-3 sm:py-4 pr-12 sm:pr-16 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 p-2 hover:bg-white/50 rounded-full transition-colors text-xl sm:text-2xl"
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">Confirm New Password</label>
              <input
                type={showPassword ? "text" : "password"}
                name="confirm-password"
                autoComplete="new-password"
                placeholder="••••••••"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-4 sm:py-5 rounded-2xl sm:rounded-3xl text-xl sm:text-2xl shadow-xl border-b-8 border-blue-700 transition-all hover:scale-[1.02] active:translate-y-1 active:border-b-0 mt-4 sm:mt-6"
            >
              {loading ? 'Updating... ⏳' : 'Lock in New Password 🛡️'}
            </button>
          </form>
        )}

        {view === 'reset-password' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">6-Digit Code</label>
              <input
                type="text"
                name="reset-code"
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-center text-xl sm:text-2xl font-black text-gray-700 transition-all shadow-inner tracking-widest"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">New Password</label>
              <input
                type="password"
                name="new-password"
                autoComplete="new-password"
                placeholder="••••••••"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 ml-4 uppercase tracking-wider">Confirm New Password</label>
              <input
                type="password"
                name="confirm-password"
                autoComplete="new-password"
                placeholder="••••••••"
                className="w-full px-6 sm:px-8 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-4 border-blue-50 bg-blue-50/30 focus:border-blue-300 focus:bg-white focus:outline-none text-base sm:text-lg font-bold text-gray-700 transition-all shadow-inner"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-4 sm:py-5 rounded-2xl sm:rounded-3xl text-xl sm:text-2xl shadow-xl border-b-8 border-green-700 transition-all hover:scale-[1.02] active:translate-y-1 active:border-b-0 mt-4 sm:mt-6"
            >
              Reset Password 🔐
            </button>
          </form>
        )}

        <div className="mt-6 sm:mt-8 text-center">
          {(view === 'login' || view === 'signup') && (
            <button 
              onClick={() => setView(view === 'login' ? 'signup' : 'login')}
              className="text-blue-400 font-bold hover:text-blue-600 transition-colors text-xs sm:text-sm"
            >
              {view === 'login' ? "New here? Make an account!" : "Already have one? Log in!"}
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        @keyframes zoom-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-shake { animation: shake 0.3s ease-in-out; }
        .animate-zoom-in { animation: zoom-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </div>
  );
};

export default Auth;



