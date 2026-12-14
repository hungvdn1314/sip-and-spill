import { MAX_CUSTOM_PROMPT_LENGTH, MAX_RULE_LENGTH } from './constants';

function collapseSpaces(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function stripOuterQuotes(raw: string): string {
  return raw.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
}

function capitalizeFirst(raw: string): string {
  if (!raw) return '';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function lowercaseFirstIfNormalWord(raw: string): string {
  if (!raw) return '';
  const first = raw.charAt(0);
  if (/^["'“”‘’]/.test(first)) {
    return raw;
  }
  const second = raw.charAt(1);
  // Preserve acronyms like VIP, OK, AI when first 2 letters are uppercase
  if (
    first !== first.toLowerCase() &&
    second !== '' &&
    second !== second.toLowerCase() &&
    second === second.toUpperCase()
  ) {
    return raw;
  }
  return first.toLowerCase() + raw.slice(1);
}

export function formatKingsCupForbiddenWord(
  raw: string,
  maxLength = MAX_RULE_LENGTH
): string {
  const cleaned = collapseSpaces(raw);
  if (!cleaned) return '';

  if (/^(cấm|không được|đừng|luật)(?:\s|:|$)/i.test(cleaned)) {
    return cleaned.slice(0, maxLength).trim();
  }

  const word = stripOuterQuotes(cleaned);
  if (!word) return '';

  const full = `Cấm nói từ "${word}" — ai lỡ miệng uống 1 ngụm!`;
  if (full.length <= maxLength) {
    return full;
  }

  const shorter = `Cấm nói từ "${word}"!`;
  if (shorter.length <= maxLength) {
    return shorter;
  }

  const prefix = 'Cấm nói từ "';
  const suffix = '"';
  const maxWordLen = Math.max(1, maxLength - prefix.length - suffix.length);
  return `${prefix}${word.slice(0, maxWordLen).trim()}${suffix}`;
}

export function formatKingsCupHouseRule(
  raw: string,
  maxLength = MAX_RULE_LENGTH
): string {
  const cleaned = collapseSpaces(raw);
  if (!cleaned) return '';

  if (
    /^(luật|cấm|không được|đừng|ai|trước khi|mỗi khi|phải)(?:\s|:|$)/i.test(
      cleaned
    )
  ) {
    return cleaned.slice(0, maxLength).trim();
  }

  const body = capitalizeFirst(cleaned.replace(/[.!?]+$/, '').trim());
  if (!body) return '';

  const full = `Luật bàn: ${body} — vi phạm uống 1 ngụm!`;
  if (full.length <= maxLength) {
    return full;
  }

  return `Luật bàn: ${body}`.slice(0, maxLength).trim();
}

export function formatMostLikelyPrompt(
  raw: string,
  maxLength = MAX_CUSTOM_PROMPT_LENGTH
): string {
  const cleaned = collapseSpaces(raw);
  if (!cleaned) return '';

  const base = cleaned.replace(/[.!]+$/, '').trim();
  if (!base) return '';

  let result = /^ai(?:\s|$)/i.test(base)
    ? capitalizeFirst(base)
    : `Ai là người ${lowercaseFirstIfNormalWord(base)}`;

  if (!result.endsWith('?')) {
    result = `${result}?`;
  }

  if (result.length > maxLength) {
    return `${result.slice(0, maxLength - 1).trimEnd()}?`;
  }
  return result;
}

export function formatNeverHaveIEverPrompt(
  raw: string,
  maxLength = MAX_CUSTOM_PROMPT_LENGTH
): string {
  const cleaned = collapseSpaces(raw);
  if (!cleaned) return '';

  let result: string;
  if (/^tôi chưa từng(?:\s|$)/i.test(cleaned)) {
    result = capitalizeFirst(cleaned);
  } else if (/^chưa từng(?:\s|$)/i.test(cleaned)) {
    result = `Tôi ${lowercaseFirstIfNormalWord(cleaned)}`;
  } else {
    result = `Tôi chưa từng ${lowercaseFirstIfNormalWord(cleaned)}`;
  }

  if (!/[.!?]$/.test(result)) {
    result = `${result}.`;
  }

  if (result.length > maxLength) {
    return `${result.slice(0, maxLength - 1).trimEnd()}.`;
  }
  return result;
}

export function formatTruthOrDarePrompt(
  raw: string,
  mode: 'truth' | 'dare',
  maxLength = MAX_CUSTOM_PROMPT_LENGTH
): string {
  const cleaned = collapseSpaces(raw);
  if (!cleaned) return '';

  let result = capitalizeFirst(cleaned);

  if (mode === 'truth') {
    if (!result.endsWith('?')) {
      result = `${result.replace(/\.+$/, '').trim()}?`;
    }
    if (result.length > maxLength) {
      return `${result.slice(0, maxLength - 1).trimEnd()}?`;
    }
    return result;
  }

  if (!/[.!?]$/.test(result)) {
    result = `${result}.`;
  }
  if (result.length > maxLength) {
    const terminal = /[.!?]$/.test(result) ? result.slice(-1) : '.';
    return `${result.slice(0, maxLength - 1).trimEnd()}${terminal}`;
  }
  return result;
}
