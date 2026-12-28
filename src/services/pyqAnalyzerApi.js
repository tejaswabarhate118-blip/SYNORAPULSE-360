const DEFAULT_API_BASE = (
  import.meta.env.VITE_ANALYZER_API_URL ||
  import.meta.env.VITE_API_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '');

let activeApiBase = DEFAULT_API_BASE;

function getCandidateUrls() {
  const candidates = [activeApiBase, DEFAULT_API_BASE];
  if (DEFAULT_API_BASE.includes('localhost')) {
    candidates.push(DEFAULT_API_BASE.replace('localhost', '127.0.0.1'));
  } else if (DEFAULT_API_BASE.includes('127.0.0.1')) {
    candidates.push(DEFAULT_API_BASE.replace('127.0.0.1', 'localhost'));
  }
  return Array.from(new Set(candidates));
}

export function getPyqAnalyzerApiUrl() {
  return activeApiBase;
}

export async function checkPyqAnalyzerHealth(timeoutMs = 6000) {
  for (const base of getCandidateUrls()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}/health`, { signal: controller.signal });
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.status === 'ok') {
        activeApiBase = base;
        return {
          online: true,
          ocrAvailable: Boolean(data?.ocr_available),
          version: data?.version || '',
          supportedFormats: data?.supported_formats || ['PDF', 'DOCX', 'PNG', 'JPG', 'JPEG'],
        };
      }
    } catch {
      // try next candidate URL
    } finally {
      clearTimeout(timer);
    }
  }
  return { online: false, ocrAvailable: false };
}

export function analyzePapers({ files, years, similarityThreshold = 0.42, onProgress }) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    formData.append('years', JSON.stringify(years.map((y) => Number(y))));
    formData.append('similarity_threshold', String(similarityThreshold));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${activeApiBase}/api/analyze-papers`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const payload = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(payload);
        } else {
          reject(new Error(payload.detail || `Analysis failed (${xhr.status}).`));
        }
      } catch {
        reject(new Error(`Unexpected response from analyzer backend (${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          `Cannot reach the Smart PYQ Analyzer backend at ${activeApiBase}. Make sure the FastAPI server is running.`
        )
      );
    };

    xhr.send(formData);
  });
}

export async function downloadAnalysisReport(analysis) {
  let res;
  try {
    res = await fetch(`${activeApiBase}/api/generate-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(analysis),
    });
  } catch {
    throw new Error(
      `Cannot reach the Smart PYQ Analyzer backend at ${activeApiBase} to generate the PDF report.`
    );
  }

  if (!res.ok) {
    let message = `Could not generate PDF report (${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) message = errBody.detail;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Smart_PYQ_Analysis_Report.pdf';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
