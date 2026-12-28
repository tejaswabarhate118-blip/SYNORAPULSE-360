"""Question parsing, semantic similarity clustering, and topic analysis for Smart PYQ Analyzer."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Common academic phrasing equivalences to boost semantic matching of differently worded questions.
_SYNONYM_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(differentiate between|distinguish between|compare and contrast|compare|contrast|difference between)\b"), "compare"),
    (re.compile(r"\b(advantages and disadvantages|merits and demerits|pros and cons|benefits and drawbacks|benefits and limitations)\b"), "pros cons"),
    (re.compile(r"\b(explain in detail|explain briefly|elaborate on|describe|discuss|write a short note on|short notes on|write short note on)\b"), "explain"),
    (re.compile(r"\b(define|what is meant by|what do you mean by|what is|state the definition of)\b"), "define"),
    (re.compile(r"\b(derive the expression|derive|prove that|show that)\b"), "prove"),
    (re.compile(r"\b(implement|write an algorithm|write a program|write code|construct|design)\b"), "implement"),
    (re.compile(r"\b(time complexity|running time|computational complexity|asymptotic complexity)\b"), "time complexity"),
    (re.compile(r"\b(space complexity|memory complexity|auxiliary space)\b"), "space complexity"),
    (re.compile(r"\b(eigen\s*values?)\b"), "eigenvalue"),
    (re.compile(r"\b(eigen\s*vectors?)\b"), "eigenvector"),
    (re.compile(r"\b(cayley[\s\-–]+hamilton\s*theorem)\b"), "cayley hamilton theorem"),
    (re.compile(r"\b(euler'?s?\s*theorem)\b"), "euler theorem"),
    (re.compile(r"\b(normal\s*form|canonical\s*form)\b"), "normal form"),
    (re.compile(r"\b(maximum and minimum values?|maxima and minima|maxima,?\s*minima)\b"), "maxima minima"),
    (re.compile(r"\b(saddle\s*points?)\b"), "saddle point"),
    (re.compile(r"\b(change the order of integration|change order of integration|reverse the order of integration)\b"), "change order integration"),
    (re.compile(r"\b(triple\s*integrals?)\b"), "triple integral"),
    (re.compile(r"\b(double\s*integrals?)\b"), "double integral"),
    (re.compile(r"\b(homogeneous\s*system\s*of\s*linear\s*equations?|homogeneous\s*linear\s*equations?)\b"), "homogeneous linear system"),
    (re.compile(r"\b(solve the system of equations|solve the equations|test for the consistency and solve|consistency and solve)\b"), "solve linear system"),
    (re.compile(r"\b(rank of (?:the )?matrix|find (?:the )?rank of)\b"), "rank matrix"),
    (re.compile(r"\b(expand\s+.{0,25}as far as (?:the )?terms? of third degree|expand in powers of x and y)\b"), "taylor expansion third degree"),
    (re.compile(r"\b(trace the curve)\b"), "trace curve"),
    (re.compile(r"\b(reduction\s*formula)\b"), "reduction formula"),
    (re.compile(r"\b(jacobian|transformation of variables)\b"), "jacobian"),
    (re.compile(r"\b(area bounded by|find the area of)\b"), "area bounded curve"),
    (re.compile(r"\b(with example|with suitable example|with an example|illustrate with example|give example)\b"), "example"),
    (re.compile(r"\b(diagram|neat sketch|labeled diagram|block diagram|architecture diagram|schematic)\b"), "diagram"),
]

# Boilerplate lines commonly found in university exam headers, footers, and watermarks.
_NOISE_LINE_RE = re.compile(
    r"^(?:"
    r".*https?://.*|.*www\..*|"
    r".*(?:\*\s*){2,}end(?:\s*\*){2,}.*|"
    r"page\s*\d+(?:\s*of\s*\d+)?|"
    r"\d{1,3}|"  # standalone page number
    r"\d{6,}|"   # numeric watermarks like 51702257 / 055131156
    r"dr\.?\s*babasaheb.*|.*technological university.*|.*university examination.*|"
    r"bachelor of technology.*|b\.?tech\b.*|m\.?tech\b.*|b\.?sc\b.*|bca\b.*|mca\b.*|"
    r"regular\s+(?:winter|summer)\s+examination.*|summer\s+20\d{2}.*|winter\s+20\d{2}.*|"
    r"course\s*:.*|branch\s*:.*|semester\s*:?.*|subject\s*code.*|course\s*code.*|"
    r"time\s*:.*|duration\s*:.*|date\s*:.*|\[?\s*total\s*marks.*|max(?:imum)?\s*marks.*|"
    r"instructions\s*to\s*the\s*students.*|instructions\s*:.*|note\s*:.*|"
    r"each\s*question\s*carries.*|question\s*no\.?\s*1\s*will\s*be\s*compulsory.*|"
    r"candidates\s*are\s*required\s*to\s*attempt.*|use\s*of\s*non-?programmable.*|"
    r"assume\s*suitable\s*data.*|the\s*level\s*of\s*question.*|mentioned\s*in\s*\(.*|"
    r"\(?co\s*\d\)?\s*marks?|"
    r"\(?co\s*\d\)?"
    r")$",
    re.IGNORECASE,
)

# Section header like "Q1. Objective type questions. (Compulsory Question) 12"
_SECTION_HEADER_RE = re.compile(
    r"^Q\s*[.|lI1]?\s*(\d{1,2})\s*[.)\-:]?\s*(.+)$",
    re.IGNORECASE,
)
# Normalize OCR mistake "Ql." / "QI." -> "Q1."
_OCR_Q_PREFIX_RE = re.compile(r"^Q\s*[lI|]\s*([.)\-:])", re.IGNORECASE)

# Subquestion markers: "A) ...", "(a) ...", "1) ...", "1. ..."
_LETTER_SUB_RE = re.compile(r"^(?:\(?([A-Da-d])\)?[.)]|[A-Da-d]\))\s*(.+)$")
_NUMERIC_SUB_RE = re.compile(r"^(\d{1,2})\s*[.)]?\s+(.+)$")

_MARKS_SUFFIX_RE = re.compile(
    r"\s*(?:[\[(]\s*(\d{1,2})\s*(?:marks?|m|pts?|points?)?\s*[\])]|\s(\d{1,2})\s*(?:marks?|pts?)|\s+(\d{1,2}))\s*$",
    re.IGNORECASE,
)
_CO_INLINE_RE = re.compile(r"\s*\(?\s*CO\s*\d\s*\)?\s*", re.IGNORECASE)
_WATERMARK_INLINE_RE = re.compile(r"\b\d{6,}\b")
_URL_INLINE_RE = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)

# Strip MCQ options (A) ... B) ... C) ... D) ...) for cleaner semantic similarity vectors
_MCQ_OPTION_SPLIT_RE = re.compile(
    r"(?:\s|^)(?:\(?[a-dA-D]\)[.)]?|[a-d]\.)\s+",
)

_STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by",
    "from", "as", "is", "are", "was", "were", "be", "been", "being", "that", "this", "these",
    "those", "it", "its", "if", "then", "than", "into", "about", "using", "given", "also",
    "can", "will", "would", "could", "should", "may", "might", "must", "each", "any", "all",
    "between", "their", "them", "they", "how", "why", "what", "when", "where", "which", "who",
    "suitable", "appropriate", "following", "below", "above", "explain", "define", "describe",
    "discuss", "write", "state", "list", "show", "prove", "derive", "compare", "differentiate",
    "distinguish", "note", "short", "brief", "briefly", "detail", "detailed", "example",
    "examples", "question", "questions", "answer", "marks", "part", "section", "implement",
    "construct", "design", "draw", "diagram", "algorithm", "program", "code", "two", "three",
    "four", "five", "one", "give", "find", "calculate", "solve", "evaluate", "analyze",
    "analyse", "illustrate", "mention", "types", "type", "pros", "cons", "applications",
    "none", "both", "correct", "value", "called", "used", "mainly", "equals", "represents",
    "terms", "powers", "respect", "where", "hence", "verify", "test", "examine",
}

_TOPIC_DICTIONARY: list[tuple[str, str]] = [
    # Engineering Mathematics – I
    ("Eigenvalues & Eigenvectors", r"eigen\s*values?|eigen\s*vectors?"),
    ("Cayley-Hamilton Theorem", r"cayley[\s\-–]+hamilton"),
    ("Matrix Rank & Normal Form", r"\brank\b.*matrix|normal\s*form|canonical\s*form"),
    ("System of Linear Equations", r"homogeneous\s*system|linear\s*equations?|system\s*of\s*equations|consistency\s*and\s*solve|\bax\s*=\s*[bo0]\b"),
    ("Euler's Theorem & Homogeneous Functions", r"euler'?s?\s*theorem|homogeneous\s*function"),
    ("Partial Differentiation", r"partial\s*deriv|\b[∂d]u\b|\b[∂d]\s*2?\s*[uz]\b|d\^?2\s*[uz]"),
    ("Jacobian & Variable Transformation", r"jacobian|transformation\s*of\s*variables|∂\s*\(\s*[uv]"),
    ("Taylor & Maclaurin Series", r"taylor\s*series|maclaurin|third\s*degree|powers\s*of\s*x\s*and\s*y"),
    ("Maxima & Minima", r"maxima|minima|maximum\s*and\s*minimum|saddle\s*point|maximum\s*value"),
    ("Reduction Formula", r"reduction\s*formula|sin\^?n\s*[xθ]|cos\^?n\s*[xθ]"),
    ("Curve Tracing (Polar / Cartesian)", r"trace\s*the\s*curve|cardioid|cycloid|leaved\s*rose|asymptote|polar\s*curve"),
    ("Double Integration & Area", r"double\s*integral|area\s*bounded|area\s*of\s*the\s*circle|order\s*of\s*integration|polar\s*co-?ordinate"),
    ("Triple Integration & Volume", r"triple\s*integral|volume\s*of|dz\s*dx\s*dy|dx\s*dy\s*dz"),
    # Computer Science / General Engineering
    ("Binary Search", r"binary\s*search"),
    ("Time & Space Complexity", r"time\s*complexity|space\s*complexity|asymptotic"),
    ("Linked List", r"linked\s*list"),
    ("Stack & Queue", r"\bstack\b|\bqueue\b|postfix|infix"),
    ("Sorting Algorithms", r"merge\s*sort|quick\s*sort|heap\s*sort|bubble\s*sort|insertion\s*sort"),
    ("Graph Traversal", r"graph\s*traversal|breadth\s*first|depth\s*first|dijkstra"),
    ("Dynamic Programming", r"dynamic\s*programming|memoization"),
    ("Hashing", r"\bhashing\b|collision\s*resolution"),
    ("Deadlock & Banker's Algorithm", r"deadlock|banker'?s?\s*algorithm"),
    ("Paging & Virtual Memory", r"\bpaging\b|virtual\s*memory|segmentation|page\s*replacement"),
    ("Database Normalization", r"normalization|\b1nf\b|\b2nf\b|\b3nf\b|\bbcnf\b"),
    ("Transactions & ACID", r"acid\s*properties|concurrency\s*control|serializability"),
    ("OSI / TCP-IP Model", r"osi\s*model|tcp/ip|sliding\s*window"),
    ("Machine Learning", r"linear\s*regression|logistic\s*regression|decision\s*tree|neural\s*network|svm|k-?means"),
]


@dataclass
class ExtractedQuestion:
    paper_index: int
    file_name: str
    year: int
    question_number: str
    section: str
    marks: int | None
    is_mcq: bool
    raw_text: str
    clean_text: str
    normalized_text: str


def _strip_inline_noise(line: str) -> str:
    """Clean URLs, CO tags, and numeric watermarks without harming math notation."""
    cleaned = _URL_INLINE_RE.sub("", line)
    cleaned = _CO_INLINE_RE.sub(" ", cleaned)
    cleaned = _WATERMARK_INLINE_RE.sub("", cleaned)
    cleaned = re.sub(r"(?:\*\s*){2,}end(?:\s*\*){2,}", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\.{5,}", " ", cleaned)  # long fill-in-the-blank dots
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _extract_trailing_marks(text: str) -> tuple[str, int | None]:
    """Extract optional trailing marks value (e.g. '[6 marks]', '(10)', or trailing '6')."""
    match = _MARKS_SUFFIX_RE.search(text)
    if not match:
        return text.strip(), None
    raw_num = match.group(1) or match.group(2) or match.group(3)
    try:
        val = int(raw_num)
    except (TypeError, ValueError):
        return text.strip(), None
    if 1 <= val <= 25:
        stripped = text[: match.start()].strip()
        # Only strip bare trailing digits if preceded by whitespace and not part of an equation
        if match.group(3) and re.search(r"[=+\-*/^<>]\s*$", stripped):
            return text.strip(), None
        return stripped, val
    return text.strip(), None


def _is_section_instruction(text: str) -> bool:
    """Detect section headers like 'Objective type questions' or 'Solve Any Two of the following'."""
    lower = text.lower()
    return any(
        phrase in lower
        for phrase in (
            "objective type",
            "compulsory question",
            "solve the following",
            "solve any",
            "attempt any",
            "answer any",
        )
    )


def _strip_mcq_options_for_matching(text: str) -> str:
    """Keep the question stem for similarity matching so MCQ distractors don't dilute scores."""
    parts = _MCQ_OPTION_SPLIT_RE.split(text)
    if len(parts) >= 3 and len(parts[0].strip()) >= 15:
        return parts[0].strip()
    return text


def normalize_for_similarity(text: str) -> str:
    """Normalize a question semantically for TF-IDF + synonym comparison."""
    stem = _strip_mcq_options_for_matching(text).lower()
    # Keep math symbols useful while spacing punctuation
    stem = stem.replace("∂", " partial ").replace("∫", " integral ")
    stem = re.sub(r"[^a-z0-9\s\-\^]", " ", stem)
    for pattern, replacement in _SYNONYM_PATTERNS:
        stem = pattern.sub(replacement, stem)
    tokens = [tok for tok in stem.split() if len(tok) > 1 or tok in {"x", "y", "z", "n"}]
    return " ".join(tokens)


def extract_subject_info(raw_text: str) -> str | None:
    """Detect subject code/name from paper header if present."""
    for line in raw_text.splitlines()[:20]:
        m = re.search(r"subject\s*code\s*&?\s*name\s*:\s*(.+)", line, re.IGNORECASE)
        if m:
            return _strip_inline_noise(m.group(1))
    return None


def split_into_questions_structured(raw_text: str) -> list[dict[str, Any]]:
    """Split raw extracted exam paper text into structured question records."""
    lines = [_strip_inline_noise(line) for line in raw_text.splitlines()]
    lines = [l for l in lines if l]

    results: list[dict[str, Any]] = []
    seen_header_q1 = False
    current_q: str | None = None
    current_section: str = ""
    current_section_marks: int | None = None
    current_sub_label: str = ""
    is_objective_section = False
    buffer: list[str] = []

    def is_noise(line: str) -> bool:
        if _NOISE_LINE_RE.match(line):
            return True
        if len(line) <= 2 and not line.isdigit():
            return True
        return False

    def flush() -> None:
        nonlocal buffer, current_sub_label
        if not buffer:
            return
        joined = re.sub(r"\s+", " ", " ".join(buffer)).strip()
        buffer = []

        joined, marks = _extract_trailing_marks(joined)
        if marks is None and is_objective_section:
            marks = 1
        elif marks is None and current_section_marks is not None and current_q and current_q != "Q1":
            marks = 6

        if len(joined) < 16 or len(joined.split()) < 3:
            current_sub_label = ""
            return
        if is_noise(joined) or _is_section_instruction(joined):
            current_sub_label = ""
            return

        q_num = ""
        if current_q and current_sub_label:
            q_num = f"{current_q}.{current_sub_label}"
        elif current_q:
            q_num = current_q
        elif current_sub_label:
            q_num = current_sub_label

        is_mcq = is_objective_section or bool(
            re.search(r"\b[Aa]\)\s+.+\b[Bb]\)\s+", joined)
            or re.search(r"\b[aA]\.\s+.+\b[bB]\.\s+", joined)
        )

        results.append(
            {
                "question_number": q_num or f"Q{len(results) + 1}",
                "section": current_section,
                "marks": marks,
                "is_mcq": is_mcq,
                "text": joined,
            }
        )
        current_sub_label = ""

    for raw_line in lines:
        line = _OCR_Q_PREFIX_RE.sub(r"Q1\1", raw_line)

        # Detect major question/section header (Q1, Q2, ..., Q6)
        sec_match = _SECTION_HEADER_RE.match(line)
        if sec_match and line.upper().startswith("Q") and sec_match.group(1) in {"1", "2", "3", "4", "5", "6", "7", "8"}:
            q_idx = sec_match.group(1)
            rest = sec_match.group(2).strip()
            # Ensure it's a real Q-header (not just random word starting with Q)
            if _is_section_instruction(rest) or re.match(r"^Q\s*[.1lI|\d]", raw_line, re.IGNORECASE):
                flush()
                seen_header_q1 = True
                current_q = f"Q{q_idx}"
                rest_clean, sec_marks = _extract_trailing_marks(rest)
                is_objective_section = "objective" in rest_clean.lower() or (q_idx == "1" and "compulsory" in rest_clean.lower())
                current_section_marks = sec_marks
                current_section = f"{current_q} – {rest_clean}" if rest_clean else current_q
                # If the section line itself is a full question (not just "Solve the following"), keep it
                if not _is_section_instruction(rest_clean) and len(rest_clean.split()) >= 5:
                    buffer.append(rest_clean)
                continue

        # Skip university header/instructions before Q1 when paper clearly has Q1
        if not seen_header_q1 and is_noise(line):
            continue
        if is_noise(line):
            continue

        # Inside Q1 (Objective MCQs): numbered items 1..15 start a new subquestion
        if is_objective_section:
            num_match = re.match(r"^(\d{1,2})\s*[.)]?\s+(.+)$", line)
            if num_match:
                num_val = int(num_match.group(1))
                rest = num_match.group(2).strip()
                # Guard against lines starting with a year or large number
                if 1 <= num_val <= 25 and not re.match(r"^[a-dA-D][.)]\s", rest):
                    # Check if this looks like a new MCQ stem (not a continuation starting with a number)
                    prev_text = " ".join(buffer)
                    has_options = bool(re.search(r"\b[cCdD][.)]\s|\bnone\b", prev_text, re.IGNORECASE))
                    if not buffer or has_options or (num_val <= 15 and rest[0].isupper()):
                        flush()
                        current_sub_label = str(num_val)
                        buffer.append(rest)
                        continue
            # Also handle standalone number line e.g. "6" followed on next line by question stem
            if re.match(r"^\d{1,2}$", line) and 1 <= int(line) <= 20:
                flush()
                current_sub_label = line
                continue

        # Descriptive subquestions: A) ..., B) ..., C) ..., (a) ..., (b) ...
        if not is_objective_section:
            sub_match = _LETTER_SUB_RE.match(line)
            if sub_match:
                letter = (sub_match.group(1) or line[0]).upper()
                rest = sub_match.group(2).strip()
                flush()
                current_sub_label = letter
                buffer.append(rest)
                continue
            # Standalone subquestion label like "A)" or "B)"
            if re.match(r"^\(?[A-Da-d]\)?[.)]?$", line) and current_q:
                flush()
                current_sub_label = re.sub(r"[^A-Za-z]", "", line).upper()
                continue

        # Fallback for generic numbered papers without Q1..Q6 headers
        if not seen_header_q1:
            gen_match = _NUMERIC_SUB_RE.match(line)
            if gen_match and int(gen_match.group(1)) <= 30:
                flush()
                current_sub_label = f"Q{gen_match.group(1)}"
                buffer.append(gen_match.group(2).strip())
                continue

        if buffer:
            buffer.append(line)
        elif line.endswith("?") or len(line.split()) >= 5:
            buffer.append(line)

    flush()

    # Deduplicate identical questions within the same paper
    seen: set[str] = set()
    unique: list[dict[str, Any]] = []
    for item in results:
        key = normalize_for_similarity(item["text"])
        if key and key not in seen:
            seen.add(key)
            unique.append(item)

    return unique


def split_into_questions(raw_text: str) -> list[str]:
    """Convenience wrapper returning clean question text strings."""
    return [item["text"] for item in split_into_questions_structured(raw_text)]


def _compute_similarity_matrix(norm_texts: list[str]) -> np.ndarray:
    """Blend word n-gram and character n-gram TF-IDF cosine similarity for robust semantic matching."""
    n = len(norm_texts)
    if n == 0:
        return np.zeros((0, 0), dtype=float)
    if n == 1:
        return np.ones((1, 1), dtype=float)

    word_vec = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    word_mat = word_vec.fit_transform(norm_texts)
    word_sim = cosine_similarity(word_mat)

    char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True, min_df=1)
    char_mat = char_vec.fit_transform(norm_texts)
    char_sim = cosine_similarity(char_mat)

    blended = 0.65 * word_sim + 0.35 * char_sim
    np.fill_diagonal(blended, 1.0)
    return blended


def _extract_topics(questions: list[ExtractedQuestion]) -> list[dict[str, Any]]:
    """Detect important academic topics and count their occurrences and years."""
    topic_counts: Counter[str] = Counter()
    topic_years: dict[str, set[int]] = defaultdict(set)
    topic_papers: dict[str, set[int]] = defaultdict(set)

    for q in questions:
        text_lower = _strip_mcq_options_for_matching(q.clean_text).lower()
        for label, pattern in _TOPIC_DICTIONARY:
            if re.search(pattern, text_lower, re.IGNORECASE):
                topic_counts[label] += 1
                topic_years[label].add(q.year)
                topic_papers[label].add(q.paper_index)

    # Supplement with top TF-IDF domain keywords if few dictionary hits
    if len(topic_counts) < 6 and len(questions) >= 2:
        cleaned_docs = [
            " ".join(
                w
                for w in re.sub(
                    r"[^a-z0-9\s]",
                    " ",
                    _strip_mcq_options_for_matching(q.clean_text).lower(),
                ).split()
                if len(w) > 3 and w not in _STOPWORDS
            )
            for q in questions
        ]
        cleaned_docs = [d for d in cleaned_docs if d.strip()]
        if cleaned_docs:
            try:
                vec = TfidfVectorizer(ngram_range=(1, 2), max_features=20)
                mat = vec.fit_transform(cleaned_docs)
                scores = np.asarray(mat.mean(axis=0)).ravel()
                terms = vec.get_feature_names_out()
                ranked = sorted(zip(terms, scores), key=lambda x: x[1], reverse=True)
                existing_lower = {k.lower() for k in topic_counts.keys()}
                for term, _ in ranked:
                    if term.lower() in existing_lower:
                        continue
                    label = term.title()
                    matching_qs = [
                        q
                        for q in questions
                        if re.search(rf"\b{re.escape(term)}\b", q.clean_text.lower())
                    ]
                    if matching_qs:
                        topic_counts[label] = len(matching_qs)
                        for q in matching_qs:
                            topic_years[label].add(q.year)
                            topic_papers[label].add(q.paper_index)
                        existing_lower.add(term.lower())
                    if len(topic_counts) >= 12:
                        break
            except ValueError:
                pass

    return [
        {
            "topic": topic,
            "frequency": count,
            "paper_count": len(topic_papers[topic]),
            "years": sorted(topic_years[topic]),
        }
        for topic, count in topic_counts.most_common(12)
    ]


def _cluster_questions(
    questions: list[ExtractedQuestion],
    threshold: float,
) -> list[dict[str, Any]]:
    """Group semantically equivalent questions across papers using connected components."""
    n = len(questions)
    if n == 0:
        return []

    norm_texts = [q.normalized_text for q in questions]
    sim_matrix = _compute_similarity_matrix(norm_texts)

    parent = list(range(n))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: int, b: int) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    for i in range(n):
        for j in range(i + 1, n):
            if sim_matrix[i, j] >= threshold:
                union(i, j)

    groups: dict[int, list[int]] = defaultdict(list)
    for idx in range(n):
        groups[find(idx)].append(idx)

    repeated: list[dict[str, Any]] = []
    for member_indices in groups.values():
        if len(member_indices) < 2:
            continue

        member_qs = [questions[i] for i in member_indices]
        distinct_papers = {q.paper_index for q in member_qs}
        if len(distinct_papers) < 2:
            continue

        pair_scores = [
            float(sim_matrix[i, j])
            for idx_a, i in enumerate(member_indices)
            for j in member_indices[idx_a + 1 :]
        ]
        confidence = round(sum(pair_scores) / len(pair_scores), 3) if pair_scores else 1.0

        best_idx = max(
            member_indices,
            key=lambda i: sum(float(sim_matrix[i, j]) for j in member_indices if j != i),
        )
        representative = _strip_mcq_options_for_matching(questions[best_idx].clean_text)
        years = sorted({q.year for q in member_qs})
        source_files = sorted({q.file_name for q in member_qs})

        occurrences = sorted(
            [
                {
                    "file_name": q.file_name,
                    "year": q.year,
                    "question_number": q.question_number,
                    "section": q.section,
                    "marks": q.marks,
                    "text": q.clean_text,
                    "similarity": round(float(sim_matrix[best_idx, idx]), 3),
                }
                for idx, q in zip(member_indices, member_qs)
            ],
            key=lambda o: (o["year"], o["file_name"]),
        )

        paper_count = len(distinct_papers)
        if paper_count >= 3 or (paper_count >= 2 and confidence >= 0.65):
            priority = "High"
        elif paper_count >= 2 and confidence >= 0.45:
            priority = "Medium"
        else:
            priority = "Normal"

        repeated.append(
            {
                "question": representative,
                "paper_count": paper_count,
                "occurrence_count": len(member_qs),
                "years": years,
                "source_files": source_files,
                "similarity_score": confidence,
                "priority": priority,
                "occurrences": occurrences,
            }
        )

    repeated.sort(
        key=lambda g: (g["paper_count"], g["similarity_score"], g["occurrence_count"]),
        reverse=True,
    )
    return repeated


def analyze_papers(
    papers: list[dict[str, Any]],
    similarity_threshold: float = 0.42,
) -> dict[str, Any]:
    """Analyze multiple extracted papers and return complete dashboard metrics."""
    threshold = max(0.15, min(0.95, float(similarity_threshold)))

    all_questions: list[ExtractedQuestion] = []
    paper_summaries: list[dict[str, Any]] = []
    year_counts: Counter[int] = Counter()
    year_papers: dict[int, set[int]] = defaultdict(set)

    for idx, paper in enumerate(papers):
        file_name = paper["file_name"]
        file_type = paper.get("file_type", "PDF")
        year = int(paper["year"])
        page_count = int(paper.get("page_count", 0))
        text = paper.get("text", "") or ""
        used_ocr = bool(paper.get("used_ocr", False))
        warning = paper.get("warning")
        error = paper.get("error")

        if error or not text.strip():
            paper_summaries.append(
                {
                    "file_name": file_name,
                    "file_type": file_type,
                    "year": year,
                    "page_count": page_count,
                    "question_count": 0,
                    "used_ocr": used_ocr,
                    "subject": None,
                    "status": "error",
                    "warning": warning,
                    "error": error or "No readable questions could be extracted from this file.",
                }
            )
            continue

        subject = extract_subject_info(text)
        parsed = split_into_questions_structured(text)
        if not parsed:
            paper_summaries.append(
                {
                    "file_name": file_name,
                    "file_type": file_type,
                    "year": year,
                    "page_count": page_count,
                    "question_count": 0,
                    "used_ocr": used_ocr,
                    "subject": subject,
                    "status": "error",
                    "warning": warning,
                    "error": "Text was extracted, but no individual exam questions could be identified.",
                }
            )
            continue

        for item in parsed:
            all_questions.append(
                ExtractedQuestion(
                    paper_index=idx,
                    file_name=file_name,
                    year=year,
                    question_number=item["question_number"],
                    section=item["section"],
                    marks=item["marks"],
                    is_mcq=item["is_mcq"],
                    raw_text=item["text"],
                    clean_text=item["text"],
                    normalized_text=normalize_for_similarity(item["text"]),
                )
            )

        year_counts[year] += len(parsed)
        year_papers[year].add(idx)

        paper_summaries.append(
            {
                "file_name": file_name,
                "file_type": file_type,
                "year": year,
                "page_count": page_count,
                "question_count": len(parsed),
                "used_ocr": used_ocr,
                "subject": subject,
                "status": "ok",
                "warning": warning,
                "error": None,
            }
        )

    repeated_questions = _cluster_questions(all_questions, threshold)
    topics = _extract_topics(all_questions)

    year_distribution = [
        {
            "year": yr,
            "question_count": count,
            "paper_count": len(year_papers[yr]),
        }
        for yr, count in sorted(year_counts.items())
    ]

    high_priority_questions = [
        {
            "question": group["question"],
            "paper_count": group["paper_count"],
            "years": group["years"],
            "source_files": group["source_files"],
            "similarity_score": group["similarity_score"],
            "priority": group["priority"],
        }
        for group in repeated_questions
        if group["priority"] == "High"
    ]
    if not high_priority_questions:
        high_priority_questions = [
            {
                "question": group["question"],
                "paper_count": group["paper_count"],
                "years": group["years"],
                "source_files": group["source_files"],
                "similarity_score": group["similarity_score"],
                "priority": group["priority"],
            }
            for group in repeated_questions[:5]
        ]

    successful_papers = sum(1 for p in paper_summaries if p["status"] == "ok")

    return {
        "similarity_threshold": round(threshold, 2),
        "summary": {
            "total_papers": len(paper_summaries),
            "analyzed_papers": successful_papers,
            "failed_papers": len(paper_summaries) - successful_papers,
            "total_questions": len(all_questions),
            "repeated_groups": len(repeated_questions),
            "high_priority_count": len(high_priority_questions),
            "detected_years": sorted(year_counts.keys()),
        },
        "papers": paper_summaries,
        "repeated_questions": repeated_questions,
        "topics": topics,
        "year_distribution": year_distribution,
        "high_priority_questions": high_priority_questions,
    }
