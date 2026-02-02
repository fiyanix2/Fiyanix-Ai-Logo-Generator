
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { initializeApp, getApp, getApps } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut, 
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  AuthError,
  Auth
} from 'firebase/auth';
import { Button } from './components/Button';
import { LogoDisplay } from './components/LogoDisplay';
import { generateLogo } from './services/geminiService';
import { GeneratedLogo, ImageSize, LogoRequest, LogoStyle, LogoLayout } from './types';

// Robust environment variable accessor for browser environments
const getVercelEnv = (key: string): string => {
  try {
    // Check process.env (common in build/edge environments)
    // @ts-ignore
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      // @ts-ignore
      return process.env[key];
    }
    // Check import.meta.env (Vite/Modern ESM standard)
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[`VITE_${key}`]) {
      // @ts-ignore
      return import.meta.env[`VITE_${key}`];
    }
  } catch (e) {
    console.debug(`Environment variable ${key} not found.`);
  }
  return "";
};

const STYLES: LogoStyle[] = ['Minimalist', 'Modern', '3D', 'Vintage', 'Mascot', 'Abstract'];
const LAYOUTS: LogoLayout[] = ['Combined', 'Icon Only', 'Wordmark'];

// Fixed the missing default export and implemented mandatory API key selection flow for Gemini 3 Pro
const App: React.FC = () => {
  // --- Refs for singleton instances ---
  const authRef = useRef<Auth | null>(null);
  const providerRef = useRef<GoogleAuthProvider | null>(null);

  // --- Auth State ---
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // --- App State ---
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<{message: string} | null>(null);
  
  // --- Studio State ---
  const [brandName, setBrandName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [size, setSize] = useState<ImageSize>('1K');
  const [selectedStyle, setSelectedStyle] = useState<LogoStyle>('Minimalist');
  const [selectedLayout, setSelectedLayout] = useState<LogoLayout>('Combined');
  const [customPrimary, setCustomPrimary] = useState<string>('#f97316');
  const [customSecondary, setCustomSecondary] = useState<string>('#000000');
  const [generatedLogo, setGeneratedLogo] = useState<GeneratedLogo | null>(null);

  // Initial Firebase Setup
  useEffect(() => {
    const init = () => {
      try {
        const config = {
          apiKey: getVercelEnv("FIREBASE_API_KEY"),
          authDomain: getVercelEnv("FIREBASE_AUTH_DOMAIN"),
          projectId: getVercelEnv("FIREBASE_PROJECT_ID"),
          storageBucket: getVercelEnv("FIREBASE_STORAGE_BUCKET"),
          messagingSenderId: getVercelEnv("FIREBASE_MESSAGING_SENDER_ID"),
          appId: getVercelEnv("FIREBASE_APP_ID")
        };

        if (!config.apiKey) {
          console.warn("Fiyanix: FIREBASE_API_KEY is missing.");
          return;
        }

        const app = !getApps().length ? initializeApp(config) : getApp();
        authRef.current = getAuth(app);
        providerRef.current = new GoogleAuthProvider();

        const unsubscribe = onAuthStateChanged(authRef.current, (fbUser) => {
          setUser(fbUser);
          setCheckingAuth(false);
        });

        return unsubscribe;
      } catch (e) {
        console.error("Fiyanix: Firebase Initialization failed:", e);
      }
    };

    const unsubscribe = init();

    const safetyTimeout = setTimeout(() => {
      if (checkingAuth && !authRef.current) {
        setCheckingAuth(false);
        setError({ message: "System Configuration Error: Firebase environment variables are missing." });
      }
    }, 4000);

    return () => {
      if (unsubscribe) unsubscribe();
      clearTimeout(safetyTimeout);
    };
  }, []);

  // Check for mandatory API key selection as required by Google GenAI SDK guidelines for Pro models
  useEffect(() => {
    const checkKey = async () => {
      // @ts-ignore
      if (window.aistudio && typeof window.aistudio.hasSelectedApiKey === 'function') {
        // @ts-ignore
        const has = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(has);
      } else {
        setHasApiKey(true);
      }
    };
    checkKey();
  }, []);

  const handleOpenKeySelector = async () => {
    // @ts-ignore
    if (window.aistudio && typeof window.aistudio.openSelectKey === 'function') {
      // @ts-ignore
      await window.aistudio.openSelectKey();
      // Assume success after trigger to mitigate race conditions as per instructions
      setHasApiKey(true);
    }
  };

  const getFriendlyErrorMessage = (error: AuthError) => {
    switch (error.code) {
      case 'auth/invalid-email': return 'Identity Fault: Invalid email format.';
      case 'auth/user-disabled': return 'Access Revoked: Account disabled.';
      case 'auth/user-not-found': return 'Entry Refused: No architect found.';
      case 'auth/wrong-password': return 'Security Breach: Incorrect password.';
      case 'auth/email-already-in-use': return 'Conflict: Email already exists.';
      case 'auth/weak-password': return 'Policy Fault: Password is too weak.';
      default: return error.message;
    }
  };

  const handleGoogleLogin = async () => {
    if (!authRef.current || !providerRef.current) return;
    setError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(authRef.current, providerRef.current);
    } catch (err: any) {
      setError({ message: getFriendlyErrorMessage(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authRef.current) return;
    setError(null);
    setAuthLoading(true);
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(authRef.current, email, password);
      } else {
        await signInWithEmailAndPassword(authRef.current, email, password);
      }
    } catch (err: any) {
      setError({ message: getFriendlyErrorMessage(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!authRef.current) return;
    await signOut(authRef.current);
    setGeneratedLogo(null);
  };

  const handleGenerate = async () => {
    if (!brandName || !description) return;
    
    setIsGenerating(true);
    setError(null);

    try {
      const url = await generateLogo({
        brandName,
        description,
        size,
        style: selectedStyle,
        layout: selectedLayout,
        colors: {
          name: 'Custom',
          primary: customPrimary,
          secondary: customSecondary,
          isCustom: true
        }
      });

      const newLogo: GeneratedLogo = {
        id: Math.random().toString(36).substr(2, 9),
        url,
        prompt: description,
        brandName,
        layout: selectedLayout,
        timestamp: Date.now()
      };

      setGeneratedLogo(newLogo);
    } catch (err: any) {
      // Handle the key reset requirement if the API returns a 404
      if (err.message === "API_KEY_RESET_REQUIRED") {
        setHasApiKey(false);
        setError({ message: "API key session expired. Please re-select your key." });
      } else {
        setError({ message: err.message || "Failed to generate logo." });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-orange-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full space-y-8 bg-zinc-900/50 p-10 rounded-[2.5rem] border border-zinc-800 backdrop-blur-xl shadow-2xl">
          <div className="text-center">
            <h1 className="text-4xl font-black italic tracking-tighter text-orange-600">FIYANIX</h1>
            <p className="text-zinc-500 text-sm mt-2">The Intelligent Logo Architect</p>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <input 
              type="email" 
              placeholder="Email" 
              className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-orange-600 outline-none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input 
              type="password" 
              placeholder="Password" 
              className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-orange-600 outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" isLoading={authLoading} className="w-full h-12">
              {isSignUp ? 'Create Profile' : 'Sign In'}
            </Button>
          </form>

          <div className="relative py-4 flex items-center">
            <div className="flex-grow border-t border-zinc-800"></div>
            <span className="px-4 text-[10px] text-zinc-600 font-bold">OR</span>
            <div className="flex-grow border-t border-zinc-800"></div>
          </div>

          <Button variant="secondary" onClick={handleGoogleLogin} className="w-full h-12 gap-3" disabled={authLoading}>
            Google Identity
          </Button>

          <button 
            onClick={() => setIsSignUp(!isSignUp)}
            className="w-full text-xs text-zinc-500 hover:text-orange-500 transition-colors font-bold uppercase tracking-widest"
          >
            {isSignUp ? 'Back to login' : 'New architect? Join now'}
          </button>

          {error && <p className="text-red-500 text-[10px] text-center font-mono mt-4 uppercase tracking-tighter">{error.message}</p>}
        </div>
      </div>
    );
  }

  // Display key selection prompt if no API key is active
  if (!hasApiKey) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full space-y-8 bg-zinc-900/50 p-10 rounded-[2.5rem] border border-zinc-800 backdrop-blur-xl shadow-2xl text-center">
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-white uppercase tracking-tighter">Configuration Required</h2>
            <p className="text-zinc-400 text-sm">
              Gemini 3 Pro generation requires a valid API key from a paid Google Cloud project.
            </p>
            <div className="p-4 bg-orange-600/10 border border-orange-600/20 rounded-xl text-orange-500 text-xs">
              Review billing documentation at: <br/>
              <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="underline font-bold">ai.google.dev/gemini-api/docs/billing</a>
            </div>
          </div>
          <Button onClick={handleOpenKeySelector} className="w-full">
            Select API Key
          </Button>
          <button onClick={handleLogout} className="text-zinc-600 text-[10px] font-bold uppercase tracking-widest hover:text-zinc-400 mt-4 block mx-auto">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col font-sans">
      <header className="p-6 md:p-8 flex items-center justify-between border-b border-zinc-900/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center font-black italic">F</div>
          <span className="font-black italic text-xl tracking-tighter">FIYANIX</span>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Architect</span>
            <span className="text-xs font-mono">{user.email}</span>
          </div>
          <button onClick={handleLogout} className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center hover:bg-orange-600 transition-colors">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
             </svg>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center max-w-7xl mx-auto w-full px-4 py-12">
        {generatedLogo ? (
          <LogoDisplay logo={generatedLogo} onClear={() => setGeneratedLogo(null)} />
        ) : (
          <div className="w-full grid lg:grid-cols-2 gap-12 items-start">
            <section className="space-y-8 bg-zinc-900/40 p-8 rounded-[2rem] border border-zinc-800/50 backdrop-blur-md">
              <div>
                <h2 className="text-3xl font-black mb-2 uppercase tracking-tighter italic">Studio Workspace</h2>
                <p className="text-zinc-500 text-sm">Define your brand's unique visual signature.</p>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Brand Name</label>
                  <input 
                    type="text" 
                    placeholder="Enter brand name"
                    className="w-full bg-black border border-zinc-800 rounded-2xl px-5 py-4 text-lg focus:border-orange-600 outline-none transition-all"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Brand Narrative</label>
                  <textarea 
                    placeholder="Describe your brand essence..."
                    className="w-full bg-black border border-zinc-800 rounded-2xl px-5 py-4 h-32 text-sm focus:border-orange-600 outline-none transition-all resize-none"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Artistic Direction</label>
                    <select 
                      className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-orange-600 outline-none"
                      value={selectedStyle}
                      onChange={(e) => setSelectedStyle(e.target.value as LogoStyle)}
                    >
                      {STYLES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Composition</label>
                    <select 
                      className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:border-orange-600 outline-none"
                      value={selectedLayout}
                      onChange={(e) => setSelectedLayout(e.target.value as LogoLayout)}
                    >
                      {LAYOUTS.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                   <div className="space-y-2">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Resolution</label>
                    <div className="flex gap-2">
                      {(['1K', '2K', '4K'] as ImageSize[]).map((s) => (
                        <button
                          key={s}
                          onClick={() => setSize(s)}
                          className={`flex-1 py-2 rounded-lg text-[10px] font-bold border transition-all ${
                            size === s ? 'bg-orange-600 border-orange-600 text-white' : 'bg-black border-zinc-800 text-zinc-500 hover:border-zinc-700'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Colors</label>
                    <div className="flex gap-2">
                      <input type="color" value={customPrimary} onChange={(e) => setCustomPrimary(e.target.value)} className="w-full h-10 rounded-lg bg-black border border-zinc-800 p-1 cursor-pointer" />
                      <input type="color" value={customSecondary} onChange={(e) => setCustomSecondary(e.target.value)} className="w-full h-10 rounded-lg bg-black border border-zinc-800 p-1 cursor-pointer" />
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={handleGenerate} 
                  isLoading={isGenerating} 
                  className="w-full h-16 text-lg tracking-widest uppercase italic font-black mt-4"
                  disabled={!brandName || !description}
                >
                  Generate Blueprint
                </Button>
                {error && <p className="text-red-500 text-[10px] text-center font-mono mt-2 uppercase tracking-tighter">{error.message}</p>}
              </div>
            </section>

            <div className="hidden lg:flex flex-col items-center justify-center space-y-8 h-full">
              <div className="w-80 h-80 rounded-[3rem] border-2 border-dashed border-zinc-800 flex items-center justify-center text-center p-8 group hover:border-orange-600/30 transition-all">
                <div>
                   <div className="w-16 h-16 bg-zinc-900 rounded-2xl mx-auto flex items-center justify-center group-hover:bg-orange-600/10 transition-colors mb-4">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-zinc-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                     </svg>
                   </div>
                   <p className="text-zinc-600 text-[10px] font-bold uppercase tracking-widest leading-relaxed">Awaiting input for generation</p>
                </div>
              </div>
              <p className="max-w-xs text-center text-zinc-700 text-[10px] font-mono italic leading-relaxed">
                "Design is the silent ambassador of your brand."
              </p>
            </div>
          </div>
        )}
      </main>

      <footer className="p-8 border-t border-zinc-900/50 flex items-center justify-between text-[10px] text-zinc-700 font-mono">
        <div>FIYANIX STUDIO ENGINE v4.0</div>
        <div className="flex gap-6 uppercase font-bold tracking-widest">
          <a href="#" className="hover:text-orange-500">Protocol</a>
          <a href="#" className="hover:text-orange-500">Archives</a>
        </div>
      </footer>
    </div>
  );
};

export default App;
