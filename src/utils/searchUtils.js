export function normalizeWhitespace(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function normalizeText(value) {
  return normalizeWhitespace(value).toLowerCase();
}

export function extractHostname(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function suggestTitleFromText(content, fallbackTitle = '') {
  const cleaned = String(content ?? '').trim();
  if (cleaned) {
    const firstLine = cleaned.split(/\r?\n/)[0].trim();
    if (firstLine.length <= 72) {
      return firstLine;
    }
    const truncated = firstLine.slice(0, 72).replace(/\s+\S*$/, '').trim();
    return `${truncated || firstLine.slice(0, 69)}...`;
  }
  const cleanFallback = String(fallbackTitle ?? '').trim();
  return cleanFallback || 'Untitled Note';
}

/**
 * Splits text into matched/unmatched segments for safe React highlighting.
 */
export function getSearchSegments(text, query) {
  const str = String(text ?? '');
  const trimmed = String(query ?? '').trim();
  if (!trimmed || !str) {
    return [{ text: str, match: false }];
  }

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = str.split(regex);
  if (parts.length === 1) {
    return [{ text: str, match: false }];
  }

  const lowerQuery = trimmed.toLowerCase();
  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      match: part.toLowerCase() === lowerQuery,
    }));
}

export function searchAll({ knowledge = [], flashcards = [], query = '' }) {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) {
    return {
      knowledgeMatches: [],
      flashcardMatches: [],
      total: 0,
    };
  }

  const scoreKnowledge = (item) => {
    const title = normalizeText(item.title);
    const content = normalizeText(item.content);
    const notes = normalizeText(item.notes);
    const source = normalizeText(`${item.sourceTitle || ''} ${item.sourceUrl || ''}`);
    const tags = (item.tags || []).map((t) => normalizeText(t));

    let score = 0;
    const matchedFields = [];

    if (title.includes(normalizedQuery)) {
      score += title.startsWith(normalizedQuery) ? 10 : 6;
      matchedFields.push('title');
    }
    if (tags.some((t) => t.includes(normalizedQuery))) {
      score += 5;
      matchedFields.push('tags');
    }
    if (notes.includes(normalizedQuery)) {
      score += 4;
      matchedFields.push('notes');
    }
    if (content.includes(normalizedQuery)) {
      score += 3;
      matchedFields.push('content');
    }
    if (source.includes(normalizedQuery)) {
      score += 1;
      matchedFields.push('source');
    }

    return { score, matchedFields };
  };

  const scoreFlashcard = (card) => {
    const question = normalizeText(card.question);
    const answer = normalizeText(card.answer);
    const explanation = normalizeText(card.explanation);
    const tags = (card.tags || []).map((t) => normalizeText(t));

    let score = 0;
    const matchedFields = [];

    if (question.includes(normalizedQuery)) {
      score += 8;
      matchedFields.push('question');
    }
    if (answer.includes(normalizedQuery)) {
      score += 5;
      matchedFields.push('answer');
    }
    if (tags.some((t) => t.includes(normalizedQuery))) {
      score += 4;
      matchedFields.push('tags');
    }
    if (explanation.includes(normalizedQuery)) {
      score += 2;
      matchedFields.push('explanation');
    }

    return { score, matchedFields };
  };

  const knowledgeMatches = knowledge
    .map((item) => ({ item, ...scoreKnowledge(item) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const flashcardMatches = flashcards
    .map((card) => ({ card, ...scoreFlashcard(card) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return {
    knowledgeMatches,
    flashcardMatches,
    total: knowledgeMatches.length + flashcardMatches.length,
  };
}
