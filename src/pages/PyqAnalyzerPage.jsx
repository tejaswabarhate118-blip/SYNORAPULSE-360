import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileImage,
  FileSearch,
  FileText,
  Layers,
  Loader2,
  Printer,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import ErrorBanner from '../components/ErrorBanner';
import {
  analyzePapers,
  checkPyqAnalyzerHealth,
  downloadAnalysisReport,
  getPyqAnalyzerApiUrl,
} from '../services/pyqAnalyzerApi';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'png', 'jpg', 'jpeg']);
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
const CURRENT_YEAR = new Date().getFullYear();

const STEPS = [
  { id: 1, label: 'Upload Papers' },
  { id: 2, label: 'Confirm Years' },
  { id: 3, label: 'Analyze' },
  { id: 4, label: 'View Results' },
  { id: 5, label: 'Download Report' },
];

function getFileExtension(name = '') {
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function guessYearFromFilename(name) {
  const match = name.match(/\b(199\d|20\d{2})\b/);
  return match ? Number(match[1]) : CURRENT_YEAR;
}

function fileTypeBadge(ext) {
  if (ext === 'pdf') return 'bg-red-50 text-red-700 border-red-200';
  if (ext === 'docx') return 'bg-campus-50 text-campus-800 border-campus-200';
  return 'bg-tealaccent-50 text-tealaccent-800 border-tealaccent-600/20';
}

function priorityBadge(priority) {
  if (priority === 'High') return 'bg-red-50 text-red-700 border-red-200';
  if (priority === 'Medium') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export default function PyqAnalyzerPage() {
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(1);
  const [papers, setPapers] = useState([]); // { id, file, name, ext, size, year }
  const [similarityThreshold, setSimilarityThreshold] = useState(0.42);
  const [dragging, setDragging] = useState(false);
  const [validationError, setValidationError] = useState('');

  const [health, setHealth] = useState({ checking: true, online: false, ocrAvailable: false });
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analysisError, setAnalysisError] = useState('');
  const [result, setResult] = useState(null);

  const [expandedGroups, setExpandedGroups] = useState({});
  const [checkedRevision, setCheckedRevision] = useState({});
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [downloadDone, setDownloadDone] = useState(false);

  async function refreshHealth() {
    setHealth((prev) => ({ ...prev, checking: true }));
    const status = await checkPyqAnalyzerHealth();
    setHealth({ checking: false, ...status });
  }

  useEffect(() => {
    refreshHealth();
  }, []);

  function addFiles(fileList) {
    setValidationError('');
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const errors = [];
    const accepted = [];
    const existingKeys = new Set(papers.map((p) => `${p.name}_${p.size}`));

    for (const file of incoming) {
      const ext = getFileExtension(file.name);
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        errors.push(`"${file.name}" has an unsupported format. Allowed: PDF, DOCX, PNG, JPG, JPEG.`);
        continue;
      }
      if (file.size === 0) {
        errors.push(`"${file.name}" is empty.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`"${file.name}" exceeds the 15 MB size limit.`);
        continue;
      }
      const key = `${file.name}_${file.size}`;
      if (existingKeys.has(key)) {
        errors.push(`"${file.name}" is already added.`);
        continue;
      }
      existingKeys.add(key);
      accepted.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
        ext,
        size: file.size,
        year: guessYearFromFilename(file.name),
      });
    }

    if (accepted.length > 0) {
      setPapers((prev) => [...prev, ...accepted]);
    }
    if (errors.length > 0) {
      setValidationError(errors.join(' '));
    }
  }

  function removePaper(id) {
    setPapers((prev) => prev.filter((p) => p.id !== id));
    setValidationError('');
  }

  function updatePaperYear(id, value) {
    setPapers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, year: value } : p))
    );
  }

  function validateYears() {
    for (const p of papers) {
      const yr = Number(p.year);
      if (!Number.isInteger(yr) || yr < 1990 || yr > 2100) {
        setValidationError(`Please enter a valid year (1990–2100) for "${p.name}".`);
        return false;
      }
    }
    setValidationError('');
    return true;
  }

  async function runAnalysis() {
    if (!validateYears()) {
      setStep(2);
      return;
    }

    setStep(3);
    setAnalyzing(true);
    setUploadProgress(0);
    setAnalysisError('');
    setDownloadDone(false);
    setDownloadError('');

    try {
      const data = await analyzePapers({
        files: papers.map((p) => p.file),
        years: papers.map((p) => Number(p.year)),
        similarityThreshold,
        onProgress: (pct) => setUploadProgress(pct),
      });
      setResult(data);
      setExpandedGroups(
        data.repeated_questions?.length ? { 0: true } : {}
      );
      setCheckedRevision({});
      setStep(4);
    } catch (err) {
      setAnalysisError(
        err?.message ||
          `Unable to connect to the Smart PYQ Analyzer backend at ${getPyqAnalyzerApiUrl()}.`
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDownloadReport() {
    if (!result) return;
    setDownloading(true);
    setDownloadError('');
    setDownloadDone(false);
    try {
      await downloadAnalysisReport(result);
      setDownloadDone(true);
    } catch (err) {
      setDownloadError(err?.message || 'Failed to download PDF report.');
    } finally {
      setDownloading(false);
    }
  }

  function resetAll() {
    setStep(1);
    setPapers([]);
    setResult(null);
    setValidationError('');
    setAnalysisError('');
    setDownloadError('');
    setDownloadDone(false);
    setUploadProgress(0);
    setExpandedGroups({});
    setCheckedRevision({});
  }

  const maxTopicFreq = useMemo(() => {
    if (!result?.topics?.length) return 1;
    return Math.max(...result.topics.map((t) => t.frequency), 1);
  }, [result]);

  const maxYearCount = useMemo(() => {
    if (!result?.year_distribution?.length) return 1;
    return Math.max(...result.year_distribution.map((y) => y.question_count), 1);
  }, [result]);

  const yearOptions = useMemo(() => {
    const list = [];
    for (let y = CURRENT_YEAR + 1; y >= 2005; y -= 1) {
      list.push(y);
    }
    return list;
  }, []);

  const hasImageOrPdf = papers.some((p) => p.ext === 'png' || p.ext === 'jpg' || p.ext === 'jpeg');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 print:hidden">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
            Student Study Tool
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-campus-900 sm:text-3xl">
            <FileSearch className="h-7 w-7 text-campus-800" aria-hidden="true" />
            Smart PYQ Analyzer
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Upload multiple previous-year question papers to extract questions, detect repeated
            concepts across years, prioritize revision, and export a printable PDF report.
          </p>
        </div>

        {/* Backend Status Pill */}
        <div className="flex items-center gap-2">
          {health.checking ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Checking analyzer service...
            </span>
          ) : health.online ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-tealaccent-600/20 bg-tealaccent-50 px-3 py-1.5 text-xs font-semibold text-tealaccent-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Analyzer Ready{health.ocrAvailable ? ' · OCR Enabled' : ''}
            </span>
          ) : (
            <button
              type="button"
              onClick={refreshHealth}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Backend Offline · Retry
            </button>
          )}
        </div>
      </div>

      {/* Offline Backend Warning */}
      {!health.checking && !health.online && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 print:hidden">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">Analyzer backend is currently unreachable</p>
                <p className="mt-0.5 text-xs text-amber-800">
                  Start the FastAPI backend at{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                    {getPyqAnalyzerApiUrl()}
                  </code>{' '}
                  to extract questions, run semantic matching, and generate PDF reports.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={refreshHealth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Check again
            </button>
          </div>
        </div>
      )}

      {/* Multi-Step Progress Bar */}
      <nav aria-label="Analyzer workflow steps" className="print:hidden">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((s) => {
            const isActive = step === s.id;
            const isComplete = step > s.id;
            const canClick =
              (s.id === 1) ||
              (s.id === 2 && papers.length > 0) ||
              (s.id === 4 && Boolean(result)) ||
              (s.id === 5 && Boolean(result));

            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setStep(s.id)}
                  className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border-campus-800 bg-campus-800 text-white shadow-sm'
                      : isComplete
                      ? 'border-tealaccent-600/30 bg-tealaccent-50 text-tealaccent-800 hover:bg-tealaccent-100/70'
                      : 'border-slate-200 bg-white text-slate-500'
                  } ${!canClick ? 'cursor-not-allowed opacity-70' : ''}`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isActive
                        ? 'bg-white text-campus-900'
                        : isComplete
                        ? 'bg-tealaccent-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isComplete ? <Check className="h-3 w-3" /> : s.id}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* STEP 1: Upload Papers */}
      {step === 1 && (
        <section className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-campus-900">
              Step 1: Upload Question Papers
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Add two or more papers from the same subject to detect repeated questions across
              years. Supported formats: PDF, DOCX, PNG, JPG, and JPEG (max 15 MB each).
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tealaccent-600 ${
              dragging
                ? 'border-tealaccent-600 bg-tealaccent-50/50'
                : 'border-slate-300 bg-slate-50/70 hover:border-campus-600 hover:bg-campus-50/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg"
              className="sr-only"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-campus-800 text-white shadow-sm">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm font-semibold text-campus-900">
              Click to browse or drag &amp; drop question papers here
            </p>
            <p className="mt-1 text-xs text-slate-500">
              PDF (text or scanned), DOCX, PNG, JPG, JPEG &middot; Multiple files supported
            </p>
          </div>

          {validationError && <ErrorBanner message={validationError} />}

          {papers.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Selected Papers ({papers.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setPapers([])}
                  className="text-xs font-medium text-slate-500 hover:text-red-600"
                >
                  Clear all
                </button>
              </div>
              <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                {papers.map((p) => {
                  const Icon = p.ext === 'pdf' || p.ext === 'docx' ? FileText : FileImage;
                  return (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon className="h-5 w-5 shrink-0 text-campus-700" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{p.name}</p>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                            <span
                              className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${fileTypeBadge(
                                p.ext
                              )}`}
                            >
                              {p.ext}
                            </span>
                            <span>{formatFileSize(p.size)}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePaper(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-700"
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {hasImageOrPdf && health.online && !health.ocrAvailable && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              <strong>Heads up:</strong> Tesseract OCR is not installed on the backend right now.
              Image files (PNG/JPG/JPEG) and scanned PDFs will report an OCR-unavailable message
              instead of extracted questions. Text-based PDF and DOCX files work fully.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <p className="text-xs text-slate-500">
              {papers.length === 0
                ? 'Upload at least 1 paper to continue (2+ recommended for repetition detection).'
                : `${papers.length} paper(s) ready for year confirmation.`}
            </p>
            <button
              type="button"
              disabled={papers.length === 0}
              onClick={() => {
                setValidationError('');
                setStep(2);
              }}
              className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue to Confirm Years
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Confirm Paper Years & Similarity Threshold */}
      {step === 2 && (
        <section className="card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-campus-900">
              Step 2: Confirm Paper Years &amp; Matching Sensitivity
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Verify the exam year for each uploaded paper so repetition tracking and year-wise
              charts are accurate.
            </p>
          </div>

          {validationError && <ErrorBanner message={validationError} />}

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Paper</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Type</th>
                  <th className="px-4 py-3 hidden md:table-cell">Size</th>
                  <th className="px-4 py-3 w-36">Exam Year</th>
                  <th className="px-4 py-3 text-right w-20">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {papers.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-slate-900 max-w-[260px] truncate">
                      {p.name}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span
                        className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${fileTypeBadge(
                          p.ext
                        )}`}
                      >
                        {p.ext}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 hidden md:table-cell">
                      {formatFileSize(p.size)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Exam year for ${p.name}`}
                        value={p.year}
                        onChange={(e) => updatePaperYear(p.id, Number(e.target.value))}
                        className="input-field py-1.5 text-sm"
                      >
                        {yearOptions.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const next = papers.filter((item) => item.id !== p.id);
                          setPapers(next);
                          if (next.length === 0) setStep(1);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Configurable Semantic Similarity Threshold */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="similarity-threshold"
                className="inline-flex items-center gap-2 text-sm font-semibold text-campus-900"
              >
                <SlidersHorizontal className="h-4 w-4 text-tealaccent-700" />
                Semantic Similarity Threshold
              </label>
              <span className="rounded-full bg-campus-800 px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
                {Math.round(similarityThreshold * 100)}%
              </span>
            </div>
            <input
              id="similarity-threshold"
              type="range"
              min="0.25"
              max="0.85"
              step="0.01"
              value={similarityThreshold}
              onChange={(e) => setSimilarityThreshold(Number(e.target.value))}
              className="mt-3 w-full accent-tealaccent-600"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-500">
              <span>Broader matching (25%)</span>
              <span>Balanced default (42%)</span>
              <span>Strict matching (85%)</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary">
              Back to Upload
            </button>
            <button type="button" onClick={runAnalysis} className="btn-primary">
              <Sparkles className="h-4 w-4" />
              Analyze {papers.length} Paper{papers.length === 1 ? '' : 's'}
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Analyzing / Progress / Error */}
      {step === 3 && (
        <section className="card p-8 sm:p-12 text-center space-y-5">
          {analyzing ? (
            <>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-campus-50 text-campus-800">
                <Loader2 className="h-7 w-7 animate-spin" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-campus-900">
                  {uploadProgress < 100 ? 'Uploading question papers...' : 'Analyzing questions...'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Extracting text, normalizing questions, running semantic comparison, and detecting
                  key topics.
                </p>
              </div>
              <div className="mx-auto max-w-md">
                <div className="flex justify-between text-xs font-medium text-slate-500 mb-1.5">
                  <span>Upload progress</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-tealaccent-600 transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="mx-auto max-w-lg space-y-4">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-700">
                <AlertCircle className="h-7 w-7" />
              </span>
              <h2 className="font-display text-xl font-bold text-campus-900">Analysis Failed</h2>
              <p className="text-sm text-slate-600">{analysisError}</p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary">
                  Back to Settings
                </button>
                <button type="button" onClick={runAnalysis} className="btn-primary">
                  <RefreshCw className="h-4 w-4" />
                  Retry Analysis
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* STEP 4: Smart Analysis Dashboard */}
      {step === 4 && result && (
        <div className="space-y-6">
          {/* Print Header */}
          <div className="hidden print:block border-b border-slate-300 pb-4 mb-4">
            <h1 className="font-display text-2xl font-bold text-campus-900">
              Smart PYQ Analysis Report
            </h1>
            <p className="text-sm text-slate-600">
              SYNORAPULSE 360 &middot; Similarity Threshold:{' '}
              {Math.round(result.similarity_threshold * 100)}%
            </p>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div>
              <h2 className="font-display text-lg font-bold text-campus-900">
                Step 4: Analysis Results
              </h2>
              <p className="text-xs text-slate-500">
                Similarity threshold: {Math.round(result.similarity_threshold * 100)}% &middot;
                Years: {result.summary.detected_years?.join(', ') || '—'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setStep(2)} className="btn-secondary text-xs">
                Adjust Threshold
              </button>
              <button type="button" onClick={() => setStep(5)} className="btn-primary text-xs">
                <Download className="h-3.5 w-3.5" />
                Download Report
              </button>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Papers Analyzed
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold text-campus-900">
                {result.summary.analyzed_papers}
                <span className="ml-1 text-sm font-medium text-slate-400">
                  / {result.summary.total_papers}
                </span>
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Questions Extracted
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold text-campus-900">
                {result.summary.total_questions}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Repeated Groups
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold text-tealaccent-700">
                {result.summary.repeated_groups}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                High-Priority Revision
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold text-campus-900">
                {result.summary.high_priority_count}
              </p>
            </div>
          </div>

          {/* Paper Extraction Status */}
          <section className="card overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-semibold text-campus-900">Uploaded Papers Breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">File Name</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Year</th>
                    <th className="px-5 py-3">Questions</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {result.papers.map((p, idx) => (
                    <tr key={`${p.file_name}-${idx}`}>
                      <td className="px-5 py-3 font-medium text-slate-900">
                      <p>{p.file_name}</p>
                      {p.subject && <p className="text-[11px] font-normal text-slate-500">{p.subject}</p>}
                    </td>
                      <td className="px-5 py-3 text-xs text-slate-600">{p.file_type}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{p.year}</td>
                      <td className="px-5 py-3 text-xs font-semibold text-slate-800">
                        {p.question_count}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {p.status === 'ok' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-tealaccent-600/20 bg-tealaccent-50 px-2 py-0.5 font-semibold text-tealaccent-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Analyzed{p.used_ocr ? ' (OCR)' : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                            <AlertCircle className="h-3 w-3" />
                            No readable questions
                          </span>
                        )}
                        {p.error && <p className="mt-1 text-[11px] text-red-600">{p.error}</p>}
                        {p.warning && <p className="mt-1 text-[11px] text-amber-700">{p.warning}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Repeated Questions */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-campus-800" />
                <h3 className="text-sm font-semibold text-campus-900">
                  Most Repeated Questions ({result.repeated_questions.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500">Sorted by paper count &amp; confidence</span>
            </div>

            {result.repeated_questions.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No repeated question groups matched at{' '}
                <strong>{Math.round(result.similarity_threshold * 100)}%</strong> similarity. Try
                lowering the threshold in Step 2 or uploading more papers from the same subject.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {result.repeated_questions.map((group, idx) => {
                  const isOpen = Boolean(expandedGroups[idx]);
                  const confPct = Math.round(group.similarity_score * 100);
                  return (
                    <li key={idx} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${priorityBadge(
                                group.priority
                              )}`}
                            >
                              {group.priority} Priority
                            </span>
                            <span className="text-xs font-semibold text-campus-800">
                              {group.paper_count} papers
                            </span>
                            <span className="text-xs text-slate-500">
                              Years: {group.years.join(', ')}
                            </span>
                            {group.source_files?.length > 0 && (
                              <span className="text-xs text-slate-500">
                                Sources: {group.source_files.join(', ')}
                              </span>
                            )}
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                              {confPct}% confidence
                            </span>
                          </div>
                          <p className="text-sm font-semibold leading-snug text-slate-900">
                            {group.question}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGroups((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 print:hidden"
                        >
                          {isOpen ? (
                            <>
                              Hide wordings <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              Show wordings <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </div>

                      {isOpen && (
                        <ul className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                          {group.occurrences.map((occ, occIdx) => (
                            <li key={occIdx} className="text-xs text-slate-700 leading-relaxed">
                              <span className="mr-1.5 inline-flex rounded bg-campus-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                                {occ.year}
                              </span>
                              <span className="mr-1 font-semibold text-slate-800">
                                {occ.file_name}
                              </span>
                              {occ.question_number && (
                                <span className="mr-1.5 inline-flex rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700">
                                  {occ.question_number}
                                </span>
                              )}
                              {occ.marks != null && (
                                <span className="mr-1.5 inline-flex rounded border border-tealaccent-600/20 bg-tealaccent-50 px-1.5 py-0.5 text-[10px] font-semibold text-tealaccent-800">
                                  {occ.marks}m
                                </span>
                              )}
                              <span className="text-slate-700">{occ.text}</span>
                              <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                                ({Math.round(occ.similarity * 100)}%)
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Topics & Year-Wise Distribution */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="h-4 w-4 text-tealaccent-700" />
                <h3 className="text-sm font-semibold text-campus-900">
                  Important Topics &amp; Frequency
                </h3>
              </div>
              {result.topics.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No recurring topics detected yet.</p>
              ) : (
                <ul className="space-y-3">
                  {result.topics.map((t) => (
                    <li key={t.topic}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-800">{t.topic}</span>
                        <span className="text-slate-500">
                          {t.frequency}x &middot; {t.years.join(', ')}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-tealaccent-600"
                          style={{ width: `${Math.max(8, (t.frequency / maxTopicFreq) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="h-4 w-4 text-campus-800" />
                <h3 className="text-sm font-semibold text-campus-900">
                  Year-Wise Question Distribution
                </h3>
              </div>
              {result.year_distribution.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No year distribution data available.</p>
              ) : (
                <ul className="space-y-3">
                  {result.year_distribution.map((row) => (
                    <li key={row.year}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-mono font-semibold text-campus-900">{row.year}</span>
                        <span className="text-slate-500">
                          {row.question_count} questions &middot; {row.paper_count} paper
                          {row.paper_count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-campus-800"
                          style={{
                            width: `${Math.max(10, (row.question_count / maxYearCount) * 100)}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* High-Priority Revision Checklist */}
          {result.high_priority_questions.length > 0 && (
            <section className="card p-5">
              <h3 className="text-sm font-semibold text-campus-900 mb-3">
                High-Priority Revision Questions
              </h3>
              <ul className="space-y-2">
                {result.high_priority_questions.map((item, idx) => {
                  const checked = Boolean(checkedRevision[idx]);
                  return (
                    <li key={idx}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm transition-colors hover:bg-slate-100">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedRevision((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-tealaccent-600 focus:ring-tealaccent-600"
                        />
                        <span className={`flex-1 ${checked ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                          {item.question}
                          <span className="ml-2 text-xs text-slate-500">
                            ({item.paper_count} papers &middot; {item.years.join(', ')})
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* STEP 5: Download Report */}
      {step === 5 && result && (
        <section className="card p-6 sm:p-10 space-y-6">
          <div className="mx-auto max-w-xl text-center space-y-3">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-campus-800 text-white shadow-sm">
              <Download className="h-6 w-6" />
            </span>
            <h2 className="font-display text-2xl font-bold text-campus-900">
              Step 5: Download Analysis Report
            </h2>
            <p className="text-sm text-slate-600">
              Export a formatted, printable PDF containing uploaded papers, years, summary
              statistics, repeated questions with frequency and confidence, important topics, and
              your high-priority revision checklist.
            </p>
          </div>

          <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center sm:grid-cols-4">
            <div>
              <p className="font-display text-xl font-bold text-campus-900">
                {result.summary.analyzed_papers}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Papers</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-campus-900">
                {result.summary.total_questions}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Questions</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-tealaccent-700">
                {result.summary.repeated_groups}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Repeated</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-campus-900">
                {result.topics.length}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Topics</p>
            </div>
          </div>

          {downloadError && (
            <div className="mx-auto max-w-xl">
              <ErrorBanner message={downloadError} />
            </div>
          )}

          {downloadDone && (
            <div className="mx-auto flex max-w-xl items-center justify-center gap-2 rounded-lg border border-tealaccent-600/20 bg-tealaccent-50 px-4 py-2.5 text-sm font-medium text-tealaccent-800">
              <CheckCircle2 className="h-4 w-4" />
              Report downloaded as Smart_PYQ_Analysis_Report.pdf
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button type="button" onClick={() => setStep(4)} className="btn-secondary">
              Back to Results
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              disabled={downloading}
              className="btn-primary px-6 py-2.5"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating PDF...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download Analysis Report
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep(4);
                setTimeout(() => window.print(), 150);
              }}
              className="btn-secondary"
            >
              <Printer className="h-4 w-4" />
              Print View
            </button>
          </div>

          <div className="border-t border-slate-100 pt-5 text-center">
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-campus-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Start a new analysis
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
