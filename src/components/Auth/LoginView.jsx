import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { HarixLogo } from './HarixLogo';
import gymLoginImage from '../../../assets/Login_gym.png';
import agroLoginImage from '../../../assets/login_ag.jpeg';
import tuitionLoginImage from '../../../assets/Login_tu.png';
import harixBrandLogo from '../../../assets/logo.jpeg';
import {
  Lock,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

const loginSlides = [
  { image: gymLoginImage, title: 'Fitness business, in sync.', description: 'Manage memberships, trainers, attendance, and growth from one place.', label: 'GYM360' },
  { image: agroLoginImage, title: 'Grow your agro business.', description: 'Bring billing, inventory, branches, and customer management together.', label: 'AGRO360' },
  { image: tuitionLoginImage, title: 'Make every class count.', description: 'Keep students, batches, fees, and learning progress organized.', label: 'TUITION360' }
];

export const LoginView = ({ onLoginSuccess }) => {
  const { login } = useApp();
  const [username, setUsername] = useState(() => {
    try { return localStorage.getItem('hts_remembered_username') || ''; } catch { return ''; }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % loginSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');

    if (!username.trim()) {
      setErrorMsg('Please enter your user name.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      if (rememberMe) localStorage.setItem('hts_remembered_username', username.trim());
      else localStorage.removeItem('hts_remembered_username');
      const result = await login(username.trim(), password);
      if (result?.success) onLoginSuccess?.();
      else setErrorMsg(result?.message || 'Invalid username or password.');
    } catch {
      setErrorMsg('Authentication error occurred. Check that the API server is running.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-white font-sans text-slate-900 lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      <section className="relative isolate min-h-[280px] overflow-hidden bg-slate-950 sm:min-h-[360px] lg:order-2 lg:min-h-screen" aria-label="Harix product showcase">
        <AnimatePresence initial={false}>
          <motion.img
            key={loginSlides[activeSlide].image}
            src={loginSlides[activeSlide].image}
            alt={`${loginSlides[activeSlide].label} business software showcase`}
            className="absolute inset-0 h-full w-full object-cover"
            initial={{ opacity: 0, scale: 1.035 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1 }, scale: { duration: 6, ease: 'linear' } }}
          />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-[#06152e]/90 via-[#06152e]/15 to-[#06152e]/20" />

        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-5 text-white sm:p-8 lg:p-12">
          <div className="max-w-lg">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              >
                <span className="mb-3 inline-flex rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[10px] font-bold tracking-[0.18em] backdrop-blur-sm">{loginSlides[activeSlide].label}</span>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">{loginSlides[activeSlide].title}</h1>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-white/85 sm:text-sm">{loginSlides[activeSlide].description}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="mb-1 flex shrink-0 items-center gap-1.5" aria-label={`Slide ${activeSlide + 1} of ${loginSlides.length}`}>
            {loginSlides.map((slide, index) => (
              <button
                key={slide.label}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={`Show ${slide.label}`}
                aria-current={activeSlide === index ? 'true' : undefined}
                className={`h-2 rounded-full transition-all duration-300 ${activeSlide === index ? 'w-7 bg-white' : 'w-2 bg-white/55 hover:bg-white/80'}`}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="flex min-h-[620px] flex-col bg-white px-5 py-6 sm:px-10 sm:py-8 lg:order-1 lg:min-h-screen lg:px-12 lg:py-8 xl:px-20">
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="h-28 w-64 shrink-0 self-center overflow-hidden"
        >
          <img src={harixBrandLogo} alt="Harix Tech Solutions" className="h-full w-full object-cover object-center" />
        </motion.div>
        <div className="flex flex-1 items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.12, ease: 'easeOut' }}
          className="w-full max-w-md"
        >
          <div className="mb-7">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#1768bc]">Welcome back</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Sign in to your account</h2>
            <p className="mt-2 text-sm text-slate-500">Enter your staff username and password to continue.</p>
          </div>

          {errorMsg && (
            <div role="alert" className="mb-5 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-5">
            <div>
              <label htmlFor="login-username" className="mb-2 block text-sm font-semibold text-slate-700">Staff ID / Username</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="login-username" type="text" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Enter your username" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#1768bc] focus:ring-4 focus:ring-[#1768bc]/10" />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-2 block text-sm font-semibold text-slate-700">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#1768bc] focus:ring-4 focus:ring-[#1768bc]/10" />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-slate-600">
              <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-[#1768bc] focus:ring-[#1768bc]" />
              Remember me
            </label>

            <button type="submit" disabled={isLoading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1768bc] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/15 transition duration-200 hover:-translate-y-0.5 hover:bg-[#e58a00] hover:shadow-xl hover:shadow-orange-500/20 focus:outline-none focus:ring-4 focus:ring-[#1768bc]/20 disabled:cursor-wait disabled:opacity-70">
              {isLoading ? <><RefreshCw className="h-4 w-4 animate-spin" /><span>Signing in...</span></> : <><span>Sign in</span><ArrowRight className="h-4 w-4" /></>}
            </button>
          </form>

          <p className="mt-7 text-center text-[11px] text-slate-400">Harix Tech Solutions - Secure staff access</p>
        </motion.div>
        </div>
      </section>
    </main>
  );
};

export default LoginView;
