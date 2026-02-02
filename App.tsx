
import React, { useState, useEffect, useCallback } from 'react';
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
  AuthError
} from 'firebase/auth';
import { Button } from './components/Button';
import { LogoDisplay } from './components/LogoDisplay';
import { generateLogo } from './services/geminiService';
import { GeneratedLogo, ImageSize, LogoRequest, LogoStyle, LogoLayout } from './types';

/**
 * FIREBASE CONFIGURATION
 * Replace these placeholders with your project details from the Firebase Console.
 */
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Initialize Firebase safely
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

const STYLES: LogoStyle[] = ['Minimalist', 'Modern', '3D', 'Vintage', 'Mascot', 'Abstract'];
const LAYOUTS: LogoLayout[] = ['Combined', 'Icon Only', 'Wordmark'];

const App: React.FC = () => {
  // Auth State
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // App State
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<{message: string} | null>(null);
  
  // Studio State
  const [brandName, setBrandName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [size, setSize] = useState<ImageSize>('1K');
  const [selectedStyle, setSelectedStyle] = useState<LogoStyle>('Minimalist');
  const [selectedLayout, setSelectedLayout] = useState<LogoLayout>('Combined');
  const [customPrimary, setCustomPrimary] = useState<string>('#f97316');
  const [customSecondary, setCustomSecondary] = useState<string>('#000000');
  const [generatedLogo, setGeneratedLogo] = useState<GeneratedLogo | null>(null);

  // Helper to map Firebase errors to friendly messages
  const getFriendlyErrorMessage = (error: AuthError) => {
    switch (error.code) {
      case 'auth/invalid-email': return 'Identity Fault: Invalid email format.';
      case 'auth/user-disabled': return 'Access Revoked: This account has been disabled.';
      case 'auth/user-not-found': return 'Entry Refused: No architect found with these credentials.';
      case 'auth/wrong-password': return 'Security Breach: Incorrect password.';
      case 'auth/email-already-in-use': return 'Conflict: This email is already registered in the lab.';
      case 'auth/weak-password': return 'Policy Fault: Password must be at least 6 characters.';
      case 'auth/invalid-credential': return 'Auth Error: Check your Firebase config or credentials.';
      case 'auth/operation-not-allowed': return 'Protocol Disabled: Enable this auth method in Firebase console.';
      default: return error.message;
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setCheckingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setError({ message: getFriendlyErrorMessage(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAuthLoading(true);
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      setError({ message: getFriendlyErrorMessage(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setGeneratedLogo(null);
  };

  const checkGeminiAuth = useCallback(async () => {
    try {
      // @ts-ignore
      if (window.aistudio?.hasSelectedApiKey) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(selected);
      }
    } catch (e) {
      console.error("AI Node check failed", e);
    }
  }, []);

  useEffect(() => {
    if (user) checkGeminiAuth();
  }, [user, checkGeminiAuth]);

  const handleSelectKey = async () => {
    // @ts-ignore
    await window.aistudio.openSelectKey();
    setHasApiKey(true);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) {
      setError({ message: "Identity Protocol Fault: Brand name is required." });
      return;
    }
    setError(null);
    setIsGenerating(true);

    try {
      const request: LogoRequest = {
        brandName,
        description: description || "Professional high-end branding",
        size,
        style: selectedStyle,
        layout: selectedLayout,
        colors: { name: 'Custom', primary: customPrimary, secondary: customSecondary, isCustom: true }
      };
      const imageUrl = await generateLogo(request);
      setGeneratedLogo({
        id: Math.random().toString(36).substr(2, 9),
        url: imageUrl,
        prompt: description,
        brandName: brandName,
        layout: selectedLayout,
        timestamp: Date.now()
      });
      document.getElementById('result-area')?.scrollIntoView({ behavior: 'smooth' });
    } catch (err: any) {
      if (err.message === "API_KEY_RESET_REQUIRED") {
        setHasApiKey(false);
        setError({ message: "Session Expired: Re-authorize Gemini design node." });
      } else {
        setError({ message: err.message || "Synthesis Error: Laboratory core failed to generate." });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center">
        <div className="w-14 h-14 border-2 border-zinc-900 border-t-orange-600 rounded-full animate-spin"></div>
        <p className="mt-6 text-zinc-800 text-[10px] font-black uppercase tracking-[0.5em] animate-pulse">Establishing Node Link</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-6 relative overflow-hidden bg-studio">
        <div className="scanline"></div>
        <div className="max-w-md w-full z-10">
          <div className="text-center mb-10">
            <div className="w-24 h-24 bg-orange-600 rounded-[2rem] mx-auto flex items-center justify-center shadow-2xl shadow-orange-900/40 transform -rotate-6 mb-8 border-2 border-black/20">
              <span className="text-5xl font-black text-black">F</span>
            </div>
            <h1 className="text-4xl font-black tracking-tighter uppercase text-white mb-2 leading-none">FIYANIX<span className="text-orange-600">.AI</span></h1>
            <p className="text-zinc-600 text-[10px] font-black uppercase tracking-[0.5em]">Central Identity Laboratory</p>
          </div>

          <div className="bg-zinc-950/80 border border-zinc-900 p-10 rounded-[3rem] backdrop-blur-3xl shadow-[0_0_100px_-20px_rgba(249,115,22,0.1)]">
            <form onSubmit={handleEmailAuth} className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Email Address</label>
                <input 
                  type="email" 
                  required 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-15 bg-zinc-900/30 border border-zinc-800 rounded-2xl px-6 text-sm text-white focus:outline-none focus:ring-1 focus:ring-orange-600/50 transition-all placeholder:text-zinc-800" 
                  placeholder="architect@fiyanix.ai"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Secure Password</label>
                <input 
                  type="password" 
                  required 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-15 bg-zinc-900/30 border border-zinc-800 rounded-2xl px-6 text-sm text-white focus:outline-none focus:ring-1 focus:ring-orange-600/50 transition-all placeholder:text-zinc-800" 
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" isLoading={authLoading} className="w-full h-16 rounded-2xl text-[11px] uppercase tracking-[0.3em] orange-glow border border-orange-500/10">
                {isSignUp ? "Initialize Account" : "Enter Laboratory"}
              </Button>
            </form>

            <div className="relative flex items-center justify-center py-8">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-zinc-900"></div></div>
              <span className="relative px-6 bg-transparent text-[9px] text-zinc-800 font-black uppercase tracking-[0.4em]">Protocol Sync</span>
            </div>

            <button 
              onClick={handleGoogleLogin}
              disabled={authLoading}
              className="w-full h-15 rounded-2xl bg-white text-black font-black text-[11px] uppercase tracking-[0.2em] hover:bg-zinc-200 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </button>

            <button 
              onClick={() => setIsSignUp(!isSignUp)}
              className="w-full mt-8 text-[10px] text-zinc-700 hover:text-orange-500 uppercase font-black tracking-widest transition-colors"
            >
              {isSignUp ? "Already Registered? Sign In" : "Request Laboratory Access"}
            </button>
          </div>

          {error && (
            <div className="mt-8 bg-red-950/20 border border-red-900/40 p-5 rounded-2xl animate-in fade-in slide-in-from-top-4">
              <p className="text-center text-[10px] text-red-500 font-black uppercase tracking-tight leading-relaxed">
                {error.message}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!hasApiKey) {
    return (
      <div className="min-h-screen bg-black bg-studio flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-950 border border-zinc-900 p-12 rounded-[4rem] shadow-2xl text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[2px] bg-orange-600/30"></div>
          <div className="w-24 h-24 bg-zinc-900 rounded-[2.5rem] mx-auto flex items-center justify-center mb-10 border border-zinc-800">
             <svg className="w-12 h-12 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
             </svg>
          </div>
          <h2 className="text-3xl font-black text-white mb-4 uppercase tracking-tighter">Initialize Core</h2>
          <p className="text-zinc-500 text-sm mb-12 leading-relaxed px-4 font-medium">Please authorize the Fiyanix Neural Design Node (Gemini 3 Pro) to activate your studio environment.</p>
          <Button onClick={handleSelectKey} className="w-full h-16 rounded-2xl text-[12px] font-black uppercase tracking-[0.3em] orange-glow border border-orange-500/10">Authorize Node</Button>
          <button onClick={handleLogout} className="mt-12 text-[10px] text-zinc-700 uppercase font-black hover:text-white transition-colors tracking-[0.5em]">Relinquish Access</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col selection:bg-orange-600/30">
      <nav className="h-16 border-b border-zinc-900 bg-black/95 backdrop-blur-3xl flex items-center px-8 justify-between z-50 sticky top-0">
        <div className="flex items-center gap-5">
          <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center border border-black/20 shadow-lg shadow-orange-900/20 transform rotate-6">
            <span className="font-black text-black text-lg">F</span>
          </div>
          <h1 className="font-black text-lg tracking-tighter uppercase hidden sm:block">FIYANIX<span className="text-orange-600"> STUDIO</span></h1>
        </div>
        
        <div className="flex items-center gap-6">
           <div className="flex items-center gap-5 pl-6 border-l border-zinc-900">
             <div className="text-right hidden md:block">
               <p className="text-[11px] font-black text-white uppercase tracking-tight truncate max-w-[150px]">{user.displayName || user.email?.split('@')[0] || 'Architect'}</p>
               <p className="text-[8px] text-zinc-600 font-bold uppercase tracking-widest truncate max-w-[120px]">{user.email}</p>
             </div>
             <img src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'F'}&background=18181b&color=f97316`} alt="Profile" className="w-10 h-10 rounded-full border border-zinc-800 bg-zinc-900" />
             <button onClick={handleLogout} className="p-2.5 text-zinc-700 hover:text-orange-500 transition-all bg-zinc-900/50 rounded-xl group hover:bg-zinc-800">
               <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
               </svg>
             </button>
           </div>
        </div>
      </nav>

      <main className="flex-1 flex flex-col overflow-y-auto custom-scrollbar bg-studio">
        <div className="bg-zinc-950/40 border-b border-zinc-900 p-8 md:p-14">
          <div className="max-w-6xl mx-auto space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-14">
              <section className="space-y-8">
                <h3 className="text-[11px] font-black text-orange-600 uppercase tracking-[0.5em] flex items-center gap-4">
                  <div className="h-px flex-1 bg-zinc-900"></div>
                  01. BRAND
                </h3>
                <div className="space-y-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Identity Name</label>
                    <input type="text" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="e.g. Lumos" className="w-full h-15 bg-zinc-900/20 border border-zinc-800 rounded-2xl px-6 text-xl font-bold placeholder:text-zinc-800 focus:outline-none focus:ring-1 focus:ring-orange-600/50 transition-all shadow-inner" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Brand Thesis</label>
                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Explain the soul and mission of your brand..." className="w-full bg-zinc-900/20 border border-zinc-800 rounded-2xl px-6 py-5 min-h-[160px] text-sm leading-relaxed placeholder:text-zinc-800 focus:outline-none focus:ring-1 focus:ring-orange-600/50 transition-all resize-none shadow-inner" />
                  </div>
                </div>
              </section>

              <section className="space-y-8">
                <h3 className="text-[11px] font-black text-orange-600 uppercase tracking-[0.5em] flex items-center gap-4">
                  <div className="h-px flex-1 bg-zinc-900"></div>
                  02. STYLE
                </h3>
                <div className="space-y-10">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Architecture</label>
                    <div className="grid grid-cols-3 gap-2.5">
                      {STYLES.map(s => (
                        <button key={s} onClick={() => setSelectedStyle(s)} className={`h-11 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${selectedStyle === s ? 'bg-orange-600 border-orange-500 text-black shadow-lg shadow-orange-900/20' : 'bg-zinc-900/20 border-zinc-800 text-zinc-600 hover:border-zinc-700 hover:text-zinc-400'}`}>{s}</button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Composition</label>
                    <div className="bg-zinc-900/40 p-1.5 rounded-2xl border border-zinc-800 flex gap-1">
                      {LAYOUTS.map(l => (
                        <button key={l} onClick={() => setSelectedLayout(l)} className={`flex-1 h-11 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${selectedLayout === l ? 'bg-zinc-800 text-orange-500 shadow-xl' : 'text-zinc-700 hover:text-zinc-400'}`}>{l}</button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-8">
                <h3 className="text-[11px] font-black text-orange-600 uppercase tracking-[0.5em] flex items-center gap-4">
                  <div className="h-px flex-1 bg-zinc-900"></div>
                  03. COLOR
                </h3>
                <div className="space-y-10">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Primary</label>
                      <div className="flex items-center gap-4 bg-zinc-900/20 border border-zinc-800 rounded-2xl p-3.5 h-15">
                        <input type="color" value={customPrimary} onChange={(e) => setCustomPrimary(e.target.value)} className="w-9 h-9 rounded-xl bg-transparent cursor-pointer border-none" />
                        <span className="text-[11px] font-mono text-zinc-500 uppercase font-black tracking-tight">{customPrimary}</span>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Secondary</label>
                      <div className="flex items-center gap-4 bg-zinc-900/20 border border-zinc-800 rounded-2xl p-3.5 h-15">
                        <input type="color" value={customSecondary} onChange={(e) => setCustomSecondary(e.target.value)} className="w-9 h-9 rounded-xl bg-transparent cursor-pointer border-none" />
                        <span className="text-[11px] font-mono text-zinc-500 uppercase font-black tracking-tight">{customSecondary}</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-zinc-700 uppercase tracking-widest ml-1">Fidelity</label>
                    <div className="flex gap-2.5">
                      {(['1K', '2K', '4K'] as ImageSize[]).map(res => (
                        <button key={res} onClick={() => setSize(res)} className={`flex-1 h-11 rounded-xl text-[11px] font-black transition-all border ${size === res ? 'bg-white text-black border-white shadow-xl' : 'bg-zinc-900/20 text-zinc-700 border-zinc-800 hover:border-zinc-700'}`}>{res}</button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
            
            <div className="flex flex-col items-center space-y-12 pt-8">
              {error && (
                <div className="bg-red-950/20 border border-red-900/30 px-10 py-6 rounded-3xl max-w-xl w-full text-center shadow-2xl">
                  <p className="text-[12px] font-black text-red-400 uppercase tracking-[0.1em]">{error.message}</p>
                </div>
              )}
              <Button onClick={handleGenerate} isLoading={isGenerating} className="w-full max-w-2xl h-24 text-2xl rounded-[3rem] uppercase tracking-[0.5em] shadow-2xl orange-glow group overflow-hidden relative border border-orange-500/10">
                <span className="relative z-10">Synthesize Identity</span>
                <div className="absolute inset-0 bg-gradient-to-r from-orange-600 via-orange-500 to-orange-400 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
              </Button>
            </div>
          </div>
        </div>

        <div id="result-area" className="flex-1 min-h-[800px] relative bg-black flex flex-col items-center justify-center overflow-hidden">
          {isGenerating ? (
            <div className="flex flex-col items-center justify-center p-12 text-center z-10 animate-in fade-in duration-1000">
               <div className="relative mb-20">
                 <div className="w-48 h-48 border-b-2 border-orange-600 rounded-full animate-spin"></div>
                 <div className="absolute inset-0 flex items-center justify-center">
                   <div className="w-24 h-24 bg-zinc-950 border border-zinc-800 rounded-[2rem] animate-pulse flex items-center justify-center shadow-3xl">
                     <span className="text-orange-600 font-black text-xl tracking-tighter">FX</span>
                   </div>
                 </div>
               </div>
               <h2 className="text-5xl font-black text-white mb-6 uppercase tracking-tighter">Synthesizing...</h2>
               <p className="text-zinc-800 text-[11px] font-black uppercase tracking-[1em] animate-pulse">Laboratory Core Active</p>
            </div>
          ) : generatedLogo ? (
            <div className="w-full h-full z-10 py-24"><LogoDisplay logo={generatedLogo} onClear={() => setGeneratedLogo(null)} /></div>
          ) : (
            <div className="flex flex-col items-center justify-center p-20 text-center z-10 opacity-[0.05] group cursor-default transition-all duration-1000">
               <div className="w-64 h-64 mb-16 bg-zinc-950 rounded-[5rem] border-4 border-dashed border-zinc-900 flex items-center justify-center transform group-hover:scale-110 transition-all duration-1000">
                  <svg className="w-32 h-32 text-zinc-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
               </div>
               <h2 className="text-6xl font-black mb-6 tracking-[1em] uppercase text-zinc-900">Lab Idle</h2>
            </div>
          )}
        </div>
      </main>
      
      <footer className="h-16 border-t border-zinc-900 bg-black flex items-center px-10 justify-between text-[10px] font-black uppercase tracking-[0.6em] text-zinc-900">
        <div className="flex items-center gap-4">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_15px_rgba(16,185,129,0.4)]"></span>
          FIYANIX STUDIO ENGINE v4.5.1
        </div>
        <div className="flex gap-12">
          <span className="hidden lg:block">ENCRYPTED IDENTITY ARCHITECTURE</span>
          <span className="text-orange-950/30">NEURAL CORE 3.0</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
