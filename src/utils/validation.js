export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function validatePdfFile(file, maxMb = 10) {
  if (!file) return 'Please choose a PDF file to upload.';
  const isPdfName = file.name.toLowerCase().endsWith('.pdf');
  const isPdfMime = !file.type || file.type === 'application/pdf';
  if (!isPdfName || !isPdfMime) {
    return 'Only PDF documents (.pdf) are accepted.';
  }
  if (file.size === 0) {
    return 'The selected PDF file appears to be empty.';
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `File size exceeds the ${maxMb} MB limit.`;
  }
  return null;
}

export function validateImageFile(file, maxMb = 5) {
  if (!file) return null;
  if (!file.type || !file.type.startsWith('image/')) {
    return 'Please select a valid image file (PNG, JPG, or WebP).';
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `Image size exceeds the ${maxMb} MB limit.`;
  }
  return null;
}

export function requireFields(obj, rules) {
  const errors = {};
  for (const [key, label] of Object.entries(rules)) {
    const val = obj[key];
    if (val === undefined || val === null || String(val).trim() === '') {
      errors[key] = `${label} is required.`;
    }
  }
  return errors;
}
