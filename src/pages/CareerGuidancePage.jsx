import { useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  Compass,
  Download,
  FolderGit2,
  GraduationCap,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ErrorBanner from '../components/ErrorBanner';
import { DEFAULT_DEPARTMENT, DEPARTMENTS, normalizeDepartment } from '../utils/departments';
import {
  downloadCareerPlanPdf,
  requestCareerGuidance,
} from '../services/careerGuidanceApi';

const YEARS = [
  '1st Year (Sem I–II)',
  '2nd Year (Sem III–IV)',
  '3rd Year (Sem V–VI)',
  '4th Year (Sem VII–VIII)',
  'Postgraduate',
];

const INTEREST_OPTIONS = [
  'Web Development',
  'AI & Machine Learning',
  'Data Science & Analytics',
  'Cloud & DevOps',
  'Cybersecurity',
  'Embedded Systems & IoT',
  'VLSI & Electronics',
  'Mobile App Development',
  'UI/UX & Product Design',
  'Robotics & Automation',
  'Research & Higher Studies',
  'Startups & Entrepreneurship',
];

const SKILL_OPTIONS = [
  'Python',
  'C / C++',
  'Java',
  'JavaScript',
  'React',
  'SQL',
  'Git & GitHub',
  'HTML / CSS',
  'Data Structures & Algorithms',
  'Node.js / Express',
  'FastAPI / Flask',
  'Machine Learning / Scikit-Learn',
  'PyTorch / TensorFlow',
  'Pandas & NumPy',
  'Power BI / Tableau',
  'Linux',
  'Docker',
  'AWS / Cloud Basics',
  'Arduino / ESP32',
  'MATLAB / KiCad',
  'Verilog',
  'Figma',
];

const SUBJECT_OPTIONS = [
  'Engineering Mathematics',
  'Data Structures & Algorithms',
  'Database Management Systems (DBMS)',
  'Operating Systems',
  'Computer Networks',
  'Object-Oriented Programming',
  'Machine Learning',
  'Probability & Statistics',
  'Digital Electronics',
  'Signals & Systems',
  'Microcontrollers & Embedded Systems',
  'Software Engineering',
  'Theory of Computation',
  'Control Systems',
];

const STRENGTH_OPTIONS = [
  'Analytical Thinking',
  'Problem Solving',
  'Coding & Implementation',
  'Creativity & Design',
  'Communication & Presentation',
  'Leadership & Teamwork',
  'Research & Deep Focus',
  'Hardware & Lab Troubleshooting',
  'Planning & Organization',
  'Self-Learning',
];

const WORK_TYPES = [
  'Remote',
  'Hybrid',
  'On-site Office',
  'Research Lab',
  'Field & Hardware Lab',
  'Flexible',
];

const TARGET_PATHS = [
  'Job',
  'Internship',
  'Higher Studies',
  'Freelancing',
  'Entrepreneurship',
];

const STEPS = [
  { id: 1, label: 'Academic Profile' },
  { id: 2, label: 'Interests & Skills' },
  { id: 3, label: 'Subjects & Strengths' },
  { id: 4, label: 'Goals & Preferences' },
];

function ChipGroup({ options, selected, onToggle, customPlaceholder, onAddCustom }) {
  const [customValue, setCustomValue] = useState('');

  function handleAdd() {
    const trimmed = customValue.trim();
    if (!trimmed) return;
    onAddCustom(trimmed);
    setCustomValue('');
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(opt)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tealaccent-600 focus-visible:ring-offset-1 ${
                active
                  ? 'border-campus-800 bg-campus-800 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-campus-400 hover:bg-campus-50'
              }`}
            >
              {active && <Check className="h-3 w-3 shrink-0" />}
              {opt}
            </button>
          );
        })}
        {selected
          .filter((item) => !options.includes(item))
          .map((custom) => (
            <button
              key={custom}
              type="button"
              aria-pressed="true"
              onClick={() => onToggle(custom)}
              className="inline-flex items-center gap-1.5 rounded-full border border-tealaccent-700 bg-tealaccent-700 px-3 py-1.5 text-xs font-medium text-white shadow-sm"
            >
              <Check className="h-3 w-3 shrink-0" />
              {custom}
            </button>
          ))}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={customValue}
          onChange={(e) => setCustomValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={customPlaceholder}
          className="input-field py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>
    </div>
  );
}

export default function CareerGuidancePage() {
  const { user } = useAuth();

  const initialDept = (() => {
    const norm = normalizeDepartment(user?.department);
    return DEPARTMENTS.includes(norm) ? norm : DEFAULT_DEPARTMENT;
  })();

  const initialYear = YEARS.includes(user?.year) ? user.year : '3rd Year (Sem V–VI)';

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    department: initialDept,
    academic_year: initialYear,
    interests: [],
    skills: [],
    favourite_subjects: [],
    strengths: [],
    preferred_work_type: 'Hybrid',
    target_path: 'Internship',
    career_goal: '',
  });
  const [validationError, setValidationError] = useState('');

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [guidance, setGuidance] = useState(null);

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [downloadDone, setDownloadDone] = useState(false);

  function toggleItem(field, value) {
    setForm((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((i) => i !== value) : [...prev[field], value],
      };
    });
    setValidationError('');
  }

  function addCustomItem(field, value) {
    setForm((prev) => {
      if (prev[field].some((i) => i.toLowerCase() === value.toLowerCase())) return prev;
      return { ...prev, [field]: [...prev[field], value] };
    });
    setValidationError('');
  }

  function validateStep(targetStep) {
    if (targetStep === 2 && form.interests.length === 0) {
      setValidationError('Please select or add at least one area of interest.');
      return false;
    }
    if (targetStep === 4 && form.career_goal.trim().length < 5) {
      setValidationError('Please describe your career goal (at least a short sentence).');
      return false;
    }
    setValidationError('');
    return true;
  }

  async function handleSubmit() {
    if (!validateStep(2)) {
      setStep(2);
      return;
    }
    if (!validateStep(4)) {
      setStep(4);
      return;
    }

    setLoading(true);
    setApiError('');
    setDownloadError('');
    setDownloadDone(false);

    try {
      const result = await requestCareerGuidance({
        ...form,
        career_goal: form.career_goal.trim(),
      });
      setGuidance(result);
    } catch (err) {
      setApiError(
        err?.message || 'Unable to generate career guidance right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadPdf() {
    if (!guidance) return;
    setDownloading(true);
    setDownloadError('');
    setDownloadDone(false);
    try {
      await downloadCareerPlanPdf(guidance);
      setDownloadDone(true);
    } catch (err) {
      setDownloadError(err?.message || 'Failed to download PDF career plan.');
    } finally {
      setDownloading(false);
    }
  }

  function handleStartAgain() {
    setGuidance(null);
    setApiError('');
    setValidationError('');
    setDownloadError('');
    setDownloadDone(false);
    setStep(1);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
            Student Career Planning
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-campus-900 sm:text-3xl">
            <Compass className="h-7 w-7 text-campus-800" aria-hidden="true" />
            Career Guidance
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Explore tailored career paths, skill gaps, learning roadmaps, and a practical
            3/6/12-month action plan based on your branch, interests, and goals.
          </p>
        </div>

        {guidance && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="btn-primary text-xs"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating PDF...
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  Download Career Plan
                </>
              )}
            </button>
            <button type="button" onClick={handleStartAgain} className="btn-secondary text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Start Again
            </button>
          </div>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <section className="card p-10 sm:p-14 text-center space-y-4">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-campus-50 text-campus-800">
            <Loader2 className="h-7 w-7 animate-spin" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold text-campus-900">
              Building your personalized career plan...
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Matching your branch, skills, subjects, strengths, and career goals.
            </p>
          </div>
        </section>
      )}

      {/* API Error State (never shows fake results) */}
      {!loading && apiError && !guidance && (
        <section className="card p-8 text-center space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-700">
            <AlertCircle className="h-6 w-6" />
          </span>
          <div className="mx-auto max-w-lg">
            <h2 className="font-display text-lg font-bold text-campus-900">
              Could not generate career guidance
            </h2>
            <p className="mt-1 text-sm text-slate-600">{apiError}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button type="button" onClick={() => setApiError('')} className="btn-secondary">
              Edit Answers
            </button>
            <button type="button" onClick={handleSubmit} className="btn-primary">
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        </section>
      )}

      {/* Multi-Step Form */}
      {!loading && !apiError && !guidance && (
        <div className="space-y-5">
          {/* Step Indicator */}
          <nav aria-label="Career guidance steps">
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STEPS.map((s) => {
                const active = step === s.id;
                const complete = step > s.id;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setValidationError('');
                        setStep(s.id);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'border-campus-800 bg-campus-800 text-white shadow-sm'
                          : complete
                          ? 'border-tealaccent-600/30 bg-tealaccent-50 text-tealaccent-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          active
                            ? 'bg-white text-campus-900'
                            : complete
                            ? 'bg-tealaccent-600 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {complete ? <Check className="h-3 w-3" /> : s.id}
                      </span>
                      <span className="truncate">{s.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <section className="card p-6 sm:p-8 space-y-6">
            {validationError && <ErrorBanner message={validationError} />}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-campus-900">
                    Step 1: Academic Profile
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Select your department/branch and current academic year.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cg-dept" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Department / Branch
                    </label>
                    <select
                      id="cg-dept"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      className="input-field"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cg-year" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Academic Year
                    </label>
                    <select
                      id="cg-year"
                      value={form.academic_year}
                      onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                      className="input-field"
                    >
                      {YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-bold text-campus-900">
                    Step 2: Areas of Interest &amp; Current Skills
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Select multiple options or add your own custom entries.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Areas of Interest ({form.interests.length} selected) *
                  </p>
                  <ChipGroup
                    options={INTEREST_OPTIONS}
                    selected={form.interests}
                    onToggle={(v) => toggleItem('interests', v)}
                    onAddCustom={(v) => addCustomItem('interests', v)}
                    customPlaceholder="Add a custom interest (e.g. Game Dev, FinTech)..."
                  />
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Current Technical Skills ({form.skills.length} selected)
                  </p>
                  <ChipGroup
                    options={SKILL_OPTIONS}
                    selected={form.skills}
                    onToggle={(v) => toggleItem('skills', v)}
                    onAddCustom={(v) => addCustomItem('skills', v)}
                    customPlaceholder="Add another skill (e.g. TypeScript, ROS, Tableau)..."
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-bold text-campus-900">
                    Step 3: Favourite Subjects &amp; Strengths
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Tell us which subjects you enjoy and where your strengths stand out.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Favourite Subjects ({form.favourite_subjects.length} selected)
                  </p>
                  <ChipGroup
                    options={SUBJECT_OPTIONS}
                    selected={form.favourite_subjects}
                    onToggle={(v) => toggleItem('favourite_subjects', v)}
                    onAddCustom={(v) => addCustomItem('favourite_subjects', v)}
                    customPlaceholder="Add a subject..."
                  />
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Personal Strengths ({form.strengths.length} selected)
                  </p>
                  <ChipGroup
                    options={STRENGTH_OPTIONS}
                    selected={form.strengths}
                    onToggle={(v) => toggleItem('strengths', v)}
                    onAddCustom={(v) => addCustomItem('strengths', v)}
                    customPlaceholder="Add a strength..."
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-bold text-campus-900">
                    Step 4: Work Style &amp; Career Goals
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Choose your preferred work environment, immediate target, and long-term goal.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cg-work" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Preferred Work Type
                    </label>
                    <select
                      id="cg-work"
                      value={form.preferred_work_type}
                      onChange={(e) => setForm({ ...form, preferred_work_type: e.target.value })}
                      className="input-field"
                    >
                      {WORK_TYPES.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cg-target" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      What are you aiming for right now?
                    </label>
                    <select
                      id="cg-target"
                      value={form.target_path}
                      onChange={(e) => setForm({ ...form, target_path: e.target.value })}
                      className="input-field"
                    >
                      {TARGET_PATHS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="cg-goal" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Career Goal *
                  </label>
                  <textarea
                    id="cg-goal"
                    rows={4}
                    value={form.career_goal}
                    onChange={(e) => {
                      setForm({ ...form, career_goal: e.target.value });
                      setValidationError('');
                    }}
                    placeholder="e.g. I want to land a backend or AI engineering internship next semester and build practical deployed projects."
                    className="input-field resize-y"
                  />
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => {
                  setValidationError('');
                  setStep((s) => Math.max(1, s - 1));
                }}
                className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Back
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 2 && !validateStep(2)) return;
                    setValidationError('');
                    setStep((s) => Math.min(4, s + 1));
                  }}
                  className="btn-primary"
                >
                  Next Step
                </button>
              ) : (
                <button type="button" onClick={handleSubmit} className="btn-primary px-5">
                  <Sparkles className="h-4 w-4" />
                  Get Career Guidance
                </button>
              )}
            </div>
          </section>

          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            Responses stay in your current browser session and provide educational guidance only —
            always verify current course, certification, and job requirements independently.
          </p>
        </div>
      )}

      {/* Results Dashboard */}
      {!loading && guidance && (
        <div className="space-y-6">
          {/* Disclaimer Banner */}
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <strong>Guidance Disclaimer:</strong> {guidance.disclaimer}
          </div>

          {downloadError && <ErrorBanner message={downloadError} />}
          {downloadDone && (
            <div className="flex items-center gap-2 rounded-lg border border-tealaccent-600/20 bg-tealaccent-50 px-4 py-2.5 text-sm font-medium text-tealaccent-800">
              <CheckCircle2 className="h-4 w-4" />
              Downloaded SynoraPulse360_Career_Plan.pdf
            </div>
          )}

          {/* Profile Snapshot */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Department
              </p>
              <p className="mt-1 text-sm font-semibold text-campus-900">
                {guidance.profile_summary?.department}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Academic Year
              </p>
              <p className="mt-1 text-sm font-semibold text-campus-900">
                {guidance.profile_summary?.academic_year}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Target Path
              </p>
              <p className="mt-1 text-sm font-semibold text-tealaccent-800">
                {guidance.profile_summary?.target_path}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Work Style
              </p>
              <p className="mt-1 text-sm font-semibold text-campus-900">
                {guidance.profile_summary?.preferred_work_type}
              </p>
            </div>
          </div>

          {/* Recommended Career Paths */}
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-campus-900">
              <Briefcase className="h-5 w-5 text-campus-800" />
              Recommended Career Paths
            </h2>
            <div className="grid gap-4 lg:grid-cols-3">
              {guidance.recommended_paths.map((path, idx) => (
                <article
                  key={path.title}
                  className={`card flex flex-col p-5 ${
                    idx === 0 ? 'border-tealaccent-600/40 ring-1 ring-tealaccent-600/15' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-campus-800 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      {idx === 0 ? 'Top Match' : `Option ${idx + 1}`}
                    </span>
                    <span className="font-mono text-xs font-bold text-tealaccent-700">
                      {path.fit_score}% match
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-campus-900">
                    {path.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {path.why_it_suits}
                  </p>

                  <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-700">Example Roles</p>
                      <p className="mt-0.5 text-slate-600">{path.job_roles?.join(', ')}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Key Technical Skills</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {path.required_technical_skills?.map((sk) => (
                          <span
                            key={sk}
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Soft Skills</p>
                      <p className="mt-0.5 text-slate-600">
                        {path.required_soft_skills?.join(', ')}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Skills Gap Analysis */}
          {guidance.skills_gap && (
            <section className="card p-6">
              <div className="flex items-center gap-2 mb-3">
                <Target className="h-5 w-5 text-tealaccent-700" />
                <h2 className="font-display text-lg font-bold text-campus-900">
                  Skills Gap Analysis
                </h2>
              </div>
              <p className="text-xs text-slate-500 mb-4">{guidance.skills_gap.note}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-tealaccent-600/20 bg-tealaccent-50/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-tealaccent-800 mb-2">
                    Skills You Already Have ({guidance.skills_gap.matched_skills?.length || 0})
                  </p>
                  {guidance.skills_gap.matched_skills?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {guidance.skills_gap.matched_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-tealaccent-800 border border-tealaccent-600/20"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600">
                      You&apos;re starting fresh — focus on the core skills on the right first.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-campus-200 bg-campus-50/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-campus-800 mb-2">
                    Skills to Build Next ({guidance.skills_gap.skills_to_build?.length || 0})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {guidance.skills_gap.skills_to_build?.map((s) => (
                      <span
                        key={s}
                        className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-campus-800 border border-campus-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Learning Roadmap */}
          <section className="card p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-5 w-5 text-campus-800" />
              <h2 className="font-display text-lg font-bold text-campus-900">
                Beginner-to-Advanced Learning Roadmap
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {guidance.learning_roadmap?.map((stage, idx) => (
                <div
                  key={stage.stage}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <span className="font-mono text-xs font-bold text-tealaccent-700">
                    Stage {idx + 1}
                  </span>
                  <h3 className="mt-1 text-sm font-bold text-campus-900">{stage.stage}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{stage.focus}</p>
                  <p className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                    <strong className="text-slate-700">Outcome:</strong> {stage.outcome}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 3 / 6 / 12-Month Action Plan */}
          {guidance.action_plan && (
            <section className="card p-6">
              <div className="flex items-center gap-2 mb-4">
                <GraduationCap className="h-5 w-5 text-tealaccent-700" />
                <h2 className="font-display text-lg font-bold text-campus-900">
                  3 / 6 / 12-Month Action Plan
                </h2>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { title: 'First 3 Months', key: 'months_3', accent: 'border-t-tealaccent-600' },
                  { title: 'By 6 Months', key: 'months_6', accent: 'border-t-campus-600' },
                  { title: 'By 12 Months', key: 'months_12', accent: 'border-t-campus-900' },
                ].map((block) => (
                  <div
                    key={block.key}
                    className={`rounded-xl border border-slate-200 border-t-4 ${block.accent} bg-white p-4`}
                  >
                    <h3 className="text-sm font-bold text-campus-900 mb-2.5">{block.title}</h3>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {guidance.action_plan[block.key]?.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tealaccent-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Projects, Prep, Certifications, Next Steps */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-campus-900 mb-3">
                <FolderGit2 className="h-4 w-4 text-campus-800" />
                Recommended Projects
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {guidance.recommended_projects?.map((p, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 font-mono font-bold text-tealaccent-700">
                      {i + 1}.
                    </span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-campus-900 mb-3">
                <Award className="h-4 w-4 text-tealaccent-700" />
                Certifications &amp; Resources
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {guidance.certifications_and_resources?.map((c, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tealaccent-600" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-campus-900 mb-3">
                <BookOpen className="h-4 w-4 text-campus-800" />
                Internship &amp; Readiness Preparation
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {guidance.internship_preparation?.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-campus-700" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-campus-900 mb-3">
                <Sparkles className="h-4 w-4 text-tealaccent-700" />
                Practical Next Steps
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {guidance.next_steps?.map((ns, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 font-mono font-bold text-campus-800">{i + 1}.</span>
                    <span>{ns}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
