import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import BrandMark from '../components/BrandMark';
import { isValidEmail } from '../utils/validation';
import { DEFAULT_DEPARTMENT, DEPARTMENTS } from '../utils/departments';

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#102A4C] placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20';

const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold tracking-wide text-[#102A4C]';

const SELECT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#102A4C] transition-colors hover:border-slate-400 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20';

const SUBMIT_CLASS =
  'inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

const ROLE_META = {
  student: {
    id: 'student',
    label: 'Student',
    fullLabel: 'Student Login',
    icon: GraduationCap,
    subtitle: 'Sign in to your SYNORAPULSE 360 account',
    emailLabel: 'Student Email',
    emailPlaceholder: 'Enter your college email',
    buttonText: 'Sign in as Student',
  },
  teacher: {
    id: 'teacher',
    label: 'Teacher',
    fullLabel: 'Teacher Login',
    icon: BookOpen,
    subtitle: 'Sign in with your faculty account to continue',
    emailLabel: 'Teacher Email',
    emailPlaceholder: 'Enter your faculty email',
    buttonText: 'Sign in as Teacher',
  },
  admin: {
    id: 'admin',
    label: 'Admin',
    fullLabel: 'Admin Login',
    icon: ShieldCheck,
    subtitle: 'Sign in with your administrator account to continue',
    emailLabel: 'Admin Email',
    emailPlaceholder: 'Enter your admin email',
    buttonText: 'Sign in as Admin',
  },
};

const YEAR_OPTIONS = [
  { label: 'First Year', value: '1st Year (Sem I–II)', sems: ['Semester I', 'Semester II'] },
  { label: 'Second Year', value: '2nd Year (Sem III–IV)', sems: ['Semester III', 'Semester IV'] },
  { label: 'Third Year', value: '3rd Year (Sem V–VI)', sems: ['Semester V', 'Semester VI'] },
  { label: 'Final Year', value: '4th Year (Sem VII–VIII)', sems: ['Semester VII', 'Semester VIII'] },
];

export default function LoginPage({ initialRole }) {
  const { login, signupStudent, resetPassword, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const paramPortal = new URLSearchParams(location.search).get('portal');
  const resolvedInitial =
    initialRole ||
    (paramPortal === 'admin' || paramPortal === 'teacher' ? paramPortal : 'student');

  const [loginPortal, setLoginPortal] = useState(resolvedInitial); // 'student' | 'teacher' | 'admin'
  const [mode, setMode] = useState('login'); // 'login' | 'signup' (signup only under student)
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forgot Password modal state (email-based via Firebase Authentication)
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [resetSending, setResetSending] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    mobileNumber: '',
    password: '',
    rollNumber: '',
    department: DEFAULT_DEPARTMENT,
    engineeringYear: '3rd Year (Sem V–VI)',
    semester: 'Semester V',
    division: '',
  });

  const fromPath = location.state?.from;

  useEffect(() => {
    setForm((prev) => ({ ...prev, email: '', password: '' }));
    if (initialRole) {
      setLoginPortal(initialRole);
      setMode('login');
      setError('');
      return;
    }
    const param = new URLSearchParams(location.search).get('portal');
    if (param === 'admin' || param === 'teacher') {
      setLoginPortal(param);
      setMode('login');
      setError('');
    } else if (param === 'student') {
      setLoginPortal('student');
      setError('');
    }
  }, [location.search, initialRole]);

  function selectPortal(portal) {
    setLoginPortal(portal);
    if (portal !== 'student') {
      setMode('login');
    }
    setForm((prev) => ({ ...prev, email: '', password: '' }));
    setShowPassword(false);
    setError('');
  }

  function handleYearChange(yearValue) {
    const match = YEAR_OPTIONS.find((y) => y.value === yearValue) || YEAR_OPTIONS[0];
    setForm((prev) => ({
      ...prev,
      engineeringYear: match.value,
      semester: match.sems[0],
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const isSignup = mode === 'signup' && loginPortal === 'student';

    if (isSignup && !form.name.trim()) {
      setError('Full name is required to create a student account.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setError('Please enter a valid institutional email address.');
      return;
    }
    if (isSignup && !/^[6-9]\d{9}$/.test(form.mobileNumber)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!form.password || form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (isSignup) {
      if (!form.rollNumber.trim()) {
        setError('Roll number or student ID is required.');
        return;
      }
      if (!form.division) {
        setError('Please select your division.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const signedInUser = isSignup
        ? await signupStudent({
            name: form.name,
            email: form.email,
            mobileNumber: form.mobileNumber,
            password: form.password,
            department: form.department,
            division: form.division,
            year: form.engineeringYear,
            rollNumber: form.rollNumber,
          })
        : await login(form.email, form.password);

      if (!isSignup && loginPortal === 'admin' && signedInUser.role !== 'admin') {
        await logout();
        setError(
          'Access denied. This account does not have admin privileges. Please use Student Login instead.'
        );
        return;
      }

      if (!isSignup && loginPortal === 'teacher' && signedInUser.role !== 'teacher') {
        await logout();
        setError('This account is not authorized for Teacher Login.');
        return;
      }

      showToast(
        isSignup
          ? `Student account created for ${signedInUser.name}.`
          : `Signed in as ${signedInUser.name} (${signedInUser.role}).`
      );

      if (fromPath && fromPath !== '/login' && fromPath !== '/teacher-login') {
        const isAdminOnly = fromPath.startsWith('/admin');
        const isTeacherOnly = fromPath.startsWith('/teacher');
        const isStudentOnly =
          fromPath === '/dashboard' ||
          fromPath.startsWith('/pyq-analyzer') ||
          fromPath.startsWith('/career-guidance') ||
          fromPath.startsWith('/subject-notices') ||
          fromPath.startsWith('/my-marks') ||
          fromPath.startsWith('/leave');

        if (isAdminOnly && signedInUser.role !== 'admin') {
          navigate(signedInUser.role === 'teacher' ? '/teacher' : '/dashboard', { replace: true });
        } else if (isTeacherOnly && signedInUser.role !== 'teacher') {
          navigate(signedInUser.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
        } else if (isStudentOnly && signedInUser.role !== 'student') {
          navigate(signedInUser.role === 'admin' ? '/admin' : '/teacher', { replace: true });
        } else {
          navigate(fromPath, { replace: true });
        }
      } else if (signedInUser.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (signedInUser.role === 'teacher') {
        navigate('/teacher', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(
        err?.message ||
          (isSignup
            ? 'Could not create student account. Please try again.'
            : 'Invalid email or password. Please check your credentials and try again.')
      );
    } finally {
      setSubmitting(false);
    }
  }

  function openResetModal() {
    setResetEmail(form.email || '');
    setResetError('');
    setResetSuccess('');
    setResetOpen(true);
  }

  function closeResetModal() {
    if (resetSending) return;
    setResetOpen(false);
    setResetError('');
    setResetSuccess('');
  }

  async function handleResetSubmit(e) {
    e.preventDefault();
    if (resetSending) return;

    setResetError('');
    setResetSuccess('');

    if (!isValidEmail(resetEmail)) {
      setResetError('Please enter a valid email address.');
      return;
    }

    setResetSending(true);
    try {
      await resetPassword(resetEmail);
      setResetSuccess('Password reset link sent. Please check your email.');
    } catch (err) {
      setResetError(err?.message || 'Unable to send reset link. Please try again.');
    } finally {
      setResetSending(false);
    }
  }

  const activeMeta = ROLE_META[loginPortal];
  const isSignup = mode === 'signup' && loginPortal === 'student';
  const activeYearOption =
    YEAR_OPTIONS.find((y) => y.value === form.engineeringYear) || YEAR_OPTIONS[0];

  return (
    <div className="relative min-h-screen w-full overflow-hidden text-[#102A4C]">
      {/* Full-Screen Campus Background Image (exact LandingPage asset) */}
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/campus-auth.jpg')" }}
        aria-hidden="true"
      />
      {/* Soft Navy Overlay for Readability */}
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[#081F3A]/68"
        aria-hidden="true"
      />

      {/* Foreground Content */}
      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Minimal Top Navigation */}
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1]"
          >
            <BrandMark light />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-[#081F3A]/50 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-white/50 hover:bg-[#081F3A]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </header>

        {/* Centered Authentication Card */}
        <main className="mx-auto flex w-full flex-1 items-center justify-center px-4 pb-12 pt-2 sm:px-6">
          <section
            aria-label={isSignup ? 'Create student account' : 'Sign in'}
            className={`w-full rounded-xl border border-white/40 bg-white/35 p-7 shadow-[0_20px_50px_rgba(8,31,58,0.28)] backdrop-blur-[6px] sm:p-9 ${
              isSignup ? 'max-w-[560px]' : 'max-w-[490px]'
            }`}
          >
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="mb-4">
                <BrandMark />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#102A4C]">
                {isSignup ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                {isSignup
                  ? 'Register as a student on SYNORAPULSE 360'
                  : 'Sign in to your SYNORAPULSE 360 account'}
              </p>
            </div>

            {/* Always-Visible 3-Role Selector */}
            <div
              role="tablist"
              aria-label="Select login role"
              className="mb-5 grid grid-cols-3 gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1"
            >
              {Object.values(ROLE_META).map((role) => {
                const isActive = loginPortal === role.id;
                const Icon = role.icon;
                return (
                  <button
                    key={role.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    title={role.fullLabel}
                    onClick={() => selectPortal(role.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                      isActive
                        ? 'bg-[#102A4C] text-white shadow-sm'
                        : 'text-slate-600 hover:bg-white hover:text-[#102A4C]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#CCFBF1]' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    <span>{role.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Student Sign Up toggle — ONLY under Student Login */}
            {loginPortal === 'student' && (
              <div className="mb-5 flex border-b border-[#CBD5E1]">
                <button
                  type="button"
                  aria-pressed={!isSignup}
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`flex-1 border-b-2 pb-2.5 text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                    !isSignup
                      ? 'border-[#0F766E] text-[#102A4C]'
                      : 'border-transparent text-[#475569] hover:text-[#102A4C]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  aria-pressed={isSignup}
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  className={`flex-1 border-b-2 pb-2.5 text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                    isSignup
                      ? 'border-[#0F766E] text-[#102A4C]'
                      : 'border-transparent text-[#475569] hover:text-[#102A4C]'
                  }`}
                >
                  Student Sign Up
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {isSignup && (
                <>
                  <div>
                    <label htmlFor="auth-name" className={LABEL_CLASS}>
                      Full Name
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. Rohan Sharma"
                        className={`${INPUT_CLASS} pl-9`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-roll" className={LABEL_CLASS}>
                      Roll Number / Student ID
                    </label>
                    <div className="relative">
                      <Hash
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-roll"
                        type="text"
                        required
                        value={form.rollNumber}
                        onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                        placeholder="e.g. CSE24-112"
                        className={`${INPUT_CLASS} pl-9`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-dept" className={LABEL_CLASS}>
                      Department / Branch
                    </label>
                    <select
                      id="auth-dept"
                      required
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      className={SELECT_CLASS}
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <div>
                      <label htmlFor="auth-year" className={LABEL_CLASS}>
                        Engineering Year
                      </label>
                      <select
                        id="auth-year"
                        value={form.engineeringYear}
                        onChange={(e) => handleYearChange(e.target.value)}
                        className={SELECT_CLASS}
                      >
                        {YEAR_OPTIONS.map((yr) => (
                          <option key={yr.value} value={yr.value}>
                            {yr.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="auth-sem" className={LABEL_CLASS}>
                        Semester
                      </label>
                      <select
                        id="auth-sem"
                        value={form.semester}
                        onChange={(e) => setForm({ ...form, semester: e.target.value })}
                        className={SELECT_CLASS}
                      >
                        {activeYearOption.sems.map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="auth-div" className={LABEL_CLASS}>
                        Division *
                      </label>
                      <select
                        id="auth-div"
                        required
                        value={form.division}
                        onChange={(e) => setForm({ ...form, division: e.target.value })}
                        className={SELECT_CLASS}
                      >
                        <option value="">Select</option>
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className={LABEL_CLASS}>
                  {isSignup ? 'College Email' : activeMeta.emailLabel}
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder={isSignup ? 'Enter your college email' : activeMeta.emailPlaceholder}
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
              </div>

              {isSignup && (
                <div>
                  <label htmlFor="auth-mobile" className={LABEL_CLASS}>
                    Mobile Number *
                  </label>
                  <div className="relative">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-mobile"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      maxLength={10}
                      required
                      value={form.mobileNumber}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setForm({ ...form, mobileNumber: digitsOnly });
                      }}
                      placeholder="Enter your 10-digit mobile number"
                      className={`${INPUT_CLASS} pl-9`}
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className={LABEL_CLASS}>
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={isSignup ? 'Minimum 6 characters' : 'Enter your password'}
                    className={`${INPUT_CLASS} pl-9 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#475569] transition-colors hover:text-[#102A4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {!isSignup && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openResetModal()}
                      className="text-xs font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded"
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}
              </div>

              <button type="submit" disabled={submitting} className={`${SUBMIT_CLASS} mt-2`}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {isSignup ? 'Creating account...' : 'Signing in...'}
                  </>
                ) : isSignup ? (
                  'Create Student Account'
                ) : (
                  activeMeta.buttonText
                )}
              </button>
            </form>

            <div className="mt-5 flex items-center gap-2 border-t border-[#102A4C]/15 pt-4 text-xs font-medium text-[#334155]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
              <span>Secure campus access &middot; SYNORAPULSE 360</span>
            </div>
          </section>
        </main>
      </div>

      {/* Password Reset Modal */}
      {resetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeResetModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#081F3A]/60 px-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-xl border border-white/75 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="reset-password-title"
                  className="text-lg font-bold tracking-tight text-[#102A4C]"
                >
                  Reset Password
                </h2>
                <p className="mt-1 text-xs text-[#475569]">
                  Enter your registered email address to receive a password reset link.
                </p>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                disabled={resetSending}
                aria-label="Close reset password dialog"
                className="rounded-md p-1 text-[#475569] transition-colors hover:bg-slate-100 hover:text-[#102A4C] disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {resetError && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {resetError}
              </div>
            )}

            {resetSuccess && (
              <div
                role="status"
                className="mt-4 rounded-md border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
              >
                {resetSuccess}
              </div>
            )}

            <form onSubmit={handleResetSubmit} className="mt-4 space-y-4" noValidate>
              <div>
                <label htmlFor="reset-email" className={LABEL_CLASS}>
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={resetSending}
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white pl-9 pr-3 text-sm text-[#102A4C] placeholder:text-[#64748B] transition-colors hover:border-[#94A3B8] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={resetSending}
                  className="inline-flex h-10 items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#102A4C] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetSending}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#0F766E] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resetSending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Sending...
                    </>
                  ) : (
                    'Send Reset Link'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
