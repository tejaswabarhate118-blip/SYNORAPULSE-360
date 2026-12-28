export const DEPARTMENTS = [
  'Computer Science and Engineering (CSE)',
  'Information Technology (IT)',
  'Artificial Intelligence and Machine Learning (AI & ML)',
  'Artificial Intelligence and Data Science (AI & DS)',
  'Electronics and Telecommunication Engineering (ENTC)',
];

export const DEFAULT_DEPARTMENT = DEPARTMENTS[0];

export function normalizeDepartment(value) {
  if (!value) return '';
  const trimmed = String(value).trim();
  if (/^computer science\s*(&|and)\s*engineering$/i.test(trimmed)) {
    return DEPARTMENTS[0];
  }
  return trimmed;
}
