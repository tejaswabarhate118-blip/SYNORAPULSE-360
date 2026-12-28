// Computes keyword, category, location, and date proximity hints to surface
// "Possible Match" suggestions between Lost and Found reports.

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'inside', 'left',
  'found', 'lost', 'item', 'very', 'small', 'large', 'into', 'have', 'after', 'during',
]);

function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
  );
}

function dayDifference(dateA, dateB) {
  const a = new Date(`${dateA}T00:00:00`).getTime();
  const b = new Date(`${dateB}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.abs(a - b) / (1000 * 60 * 60 * 24);
}

export function findPossibleMatches(report, allReports) {
  const oppositeType = report.type === 'lost' ? 'found' : 'lost';
  const sourceTokens = tokenize(`${report.itemName} ${report.description}`);
  const sourceLocTokens = tokenize(report.location);

  const matches = [];

  for (const candidate of allReports) {
    if (
      candidate.id === report.id ||
      candidate.type !== oppositeType ||
      candidate.status !== 'open'
    ) {
      continue;
    }

    const candTokens = tokenize(`${candidate.itemName} ${candidate.description}`);
    const candLocTokens = tokenize(candidate.location);

    const sharedKeywords = [...sourceTokens].filter((t) => candTokens.has(t));
    const sharedLoc = [...sourceLocTokens].filter((t) => candLocTokens.has(t));
    const sameCategory =
      report.category &&
      candidate.category &&
      report.category.toLowerCase() === candidate.category.toLowerCase();
    const diffDays = dayDifference(report.date, candidate.date);

    let score = 0;
    if (sameCategory) score += 25;
    score += Math.min(sharedKeywords.length * 14, 45);
    score += Math.min(sharedLoc.length * 12, 24);
    if (diffDays <= 1) score += 16;
    else if (diffDays <= 4) score += 8;

    if (score >= 42) {
      matches.push({
        report: candidate,
        score: Math.min(score, 98),
        reasons: [
          sameCategory ? 'Same category' : null,
          sharedKeywords.length
            ? `Keywords: ${sharedKeywords.slice(0, 3).join(', ')}`
            : null,
          sharedLoc.length ? `Nearby location` : null,
          diffDays <= 2 ? `Within ${Math.round(diffDays)} day(s)` : null,
        ].filter(Boolean),
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 3);
}
