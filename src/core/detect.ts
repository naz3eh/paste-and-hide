import { luhn, verhoeff } from "./checksums"
import { normalizeLine } from "./normalize"
import type { DetectionSpan } from "./types"

type DigitGroup = {
  digits: string
  start: number
  end: number
}

type SpanWithPriority = DetectionSpan & {
  priority: number
}

const emailTokenPattern = /(?<![A-Za-z0-9._%+-])([A-Za-z0-9._%+-]{2,64})@([A-Za-z0-9.-]+)/g
const panPattern = /(?<![A-Z0-9])[A-Z]{5}[0-9]{4}[A-Z](?![A-Z0-9])/g
const otpCandidatePattern = /(?<!\d)(?<!\d[.,:/-])\d{3,8}(?!\d)(?![.,:/-]\d)/g
const keywordPattern =
  /(?<![A-Za-z0-9])(?:otp|one[- ]?time (?:password|pin|code)|verification|verify|security code|passcode|password|code|pin|mpin|cvv|cvc|cid)(?![A-Za-z0-9])/gi

function spansOverlap(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end
}

function contextHasWord(line: string, previousLine: string | undefined, words: string[]): boolean {
  const pattern = new RegExp(`(?<![a-z0-9])(?:${words.join("|")})(?![a-z0-9])`, "i")
  return pattern.test(line) || (previousLine !== undefined && pattern.test(previousLine))
}

function detectEmailUpiAndPan(text: string): DetectionSpan[] {
  const spans: DetectionSpan[] = []

  for (const match of text.matchAll(emailTokenPattern)) {
    const fullMatch = match[0]
    const matchStart = match.index ?? 0
    let end = matchStart + fullMatch.length
    while (end > matchStart && /[.,;:)]/.test(text[end - 1])) end -= 1
    const token = text.slice(matchStart, end)
    const atIndex = token.lastIndexOf("@")
    if (atIndex < 2) continue
    const domain = token.slice(atIndex + 1)
    if (domain.length === 0) continue
    if (/\.[A-Za-z]{2,}/.test(domain)) {
      spans.push({ type: "email", start: matchStart, end, text: token })
    } else if (!domain.includes(".")) {
      spans.push({ type: "upi", start: matchStart, end, text: token })
    }
  }

  for (const match of text.matchAll(panPattern)) {
    spans.push({
      type: "pan",
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      text: match[0],
    })
  }

  return spans
}

function digitGroups(text: string): DigitGroup[] {
  const groups: DigitGroup[] = []
  for (const match of text.matchAll(/\d+/g)) {
    groups.push({
      digits: match[0],
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
    })
  }
  return groups
}

function hasOpeningParenthesis(text: string, group: DigitGroup): boolean {
  let index = group.start - 1
  if (text[index] === "+") index -= 1
  return text[index] === "("
}

function hasClosingParenthesis(text: string, group: DigitGroup): boolean {
  return hasOpeningParenthesis(text, group) && text[group.end] === ")"
}

function connectorJoins(text: string, previous: DigitGroup, next: DigitGroup): boolean {
  let connector = text.slice(previous.end, next.start)
  if (/^[ .-]$/.test(connector)) return true
  if (hasClosingParenthesis(text, previous) && connector.startsWith(")")) {
    connector = connector.slice(1)
  }
  if (
    connector.endsWith("(") &&
    next.start > 0 &&
    text[next.start - 1] === "("
  ) {
    connector = connector.slice(0, -1)
  }
  return /^[ .-]$/.test(connector)
}

function digitRuns(groups: DigitGroup[], text: string): DigitGroup[][] {
  if (groups.length === 0) return []
  const runs: DigitGroup[][] = [[groups[0]]]
  for (let index = 1; index < groups.length; index += 1) {
    const previous = groups[index - 1]
    const group = groups[index]
    if (connectorJoins(text, previous, group)) {
      runs[runs.length - 1].push(group)
    } else {
      runs.push([group])
    }
  }
  return runs
}

function expandWindowSpan(
  text: string,
  first: DigitGroup,
  last: DigitGroup
): { start: number; end: number; plus: boolean } {
  let start = first.start
  if (text[start - 1] === "+") start -= 1
  if (text[start - 1] === "(") {
    start -= 1
    if (text[start - 1] === "+") start -= 1
  }
  let end = last.end
  if (text[end] === ")") end += 1
  const plus =
    text[first.start - 1] === "+" ||
    (text[first.start - 1] === "(" && text[first.start - 2] === "+")
  return { start, end, plus }
}

function sameLengths(lengths: number[], expected: number[]): boolean {
  return lengths.length === expected.length && lengths.every((value, index) => value === expected[index])
}

function classifyWindow(
  text: string,
  previousLine: string | undefined,
  groups: DigitGroup[],
  span: { start: number; end: number; plus: boolean }
): SpanWithPriority | null {
  const digits = groups.map((group) => group.digits).join("")
  const length = digits.length
  const lengths = groups.map((group) => group.digits.length)
  const raw = text.slice(span.start, span.end)

  if (
    length >= 13 &&
    length <= 19 &&
    /^[2-9]/.test(digits) &&
    luhn(digits)
  ) {
    return {
      type: "card",
      start: span.start,
      end: span.end,
      text: raw,
      checksum: "valid",
      priority: 0,
    }
  }

  if (
    length === 12 &&
    !span.plus &&
    /^[2-9]/.test(digits) &&
    verhoeff(digits)
  ) {
    return {
      type: "aadhaar",
      start: span.start,
      end: span.end,
      text: raw,
      checksum: "valid",
      priority: 1,
    }
  }

  if (
    length >= 13 &&
    length <= 19 &&
    !luhn(digits) &&
    (sameLengths(lengths, [4, 4, 4, 4]) || sameLengths(lengths, [4, 6, 5])) &&
    contextHasWord(text, previousLine, [
      "card",
      "debit",
      "credit",
      "visa",
      "mastercard",
      "rupay",
      "amex",
    ])
  ) {
    return {
      type: "card",
      start: span.start,
      end: span.end,
      text: raw,
      checksum: "unverified",
      priority: 2,
    }
  }

  if (
    length === 12 &&
    sameLengths(lengths, [4, 4, 4]) &&
    !verhoeff(digits) &&
    contextHasWord(text, previousLine, ["aadhaar", "aadhar", "uid", "vid", "uidai"])
  ) {
    return {
      type: "aadhaar",
      start: span.start,
      end: span.end,
      text: raw,
      checksum: "unverified",
      priority: 3,
    }
  }

  const indiaPhone =
    /^[6-9]\d{9}$/.test(digits) ||
    /^0[6-9]\d{9}$/.test(digits) ||
    /^91[6-9]\d{9}$/.test(digits)
  const internationalPhone = span.plus && length >= 8 && length <= 15 && !digits.startsWith("91")
  const northAmericanPhone =
    !span.plus &&
    length === 10 &&
    (/^\(\d{3}\)\s?\d{3}[-. ]\d{4}$/.test(raw) ||
      /^\d{3}[-.]\d{3}[-.]\d{4}$/.test(raw))

  if (indiaPhone || internationalPhone || northAmericanPhone) {
    return {
      type: "phone",
      start: span.start,
      end: span.end,
      text: raw,
      priority: 4,
    }
  }

  return null
}

function digitDetections(text: string, previousLine: string | undefined): SpanWithPriority[] {
  const groups = digitGroups(text)
  const candidates: SpanWithPriority[] = []

  for (const run of digitRuns(groups, text)) {
    for (let startIndex = 0; startIndex < run.length; startIndex += 1) {
      for (
        let endIndex = startIndex;
        endIndex < Math.min(run.length, startIndex + 6);
        endIndex += 1
      ) {
        const windowGroups = run.slice(startIndex, endIndex + 1)
        const span = expandWindowSpan(text, windowGroups[0], windowGroups[windowGroups.length - 1])
        const candidate = classifyWindow(text, previousLine, windowGroups, span)
        if (candidate) candidates.push(candidate)
      }
    }
  }

  const sorted = candidates.sort(
    (a, b) =>
      a.priority - b.priority ||
      b.end - b.start - (a.end - a.start) ||
      a.start - b.start
  )
  const selected: SpanWithPriority[] = []
  for (const candidate of sorted) {
    if (!selected.some((other) => spansOverlap(candidate, other))) {
      selected.push(candidate)
    }
  }
  return selected.sort((a, b) => a.start - b.start)
}

type KeywordMatch = {
  start: number
  end: number
  text: string
}

function keywordsIn(text: string): KeywordMatch[] {
  const matches: KeywordMatch[] = []
  for (const match of text.matchAll(keywordPattern)) {
    matches.push({
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      text: match[0].toLowerCase().replace(/\s+/g, " "),
    })
  }
  return matches
}

function strongThreeDigitKeyword(keyword: string): boolean {
  return keyword === "cvv" || keyword === "cvc" || keyword === "cid" || keyword === "security code"
}

function lineIsDigitsAndPunctuation(text: string): boolean {
  return /^[\d\s.,:/()+-]+$/.test(text) && /\d/.test(text)
}

function detectOtps(
  text: string,
  digitSpans: SpanWithPriority[],
  rawText: string,
  rawPreviousLine: string | undefined
): SpanWithPriority[] {
  const spans: SpanWithPriority[] = []
  const keywords = keywordsIn(rawText)
  const previousKeywords = rawPreviousLine ? keywordsIn(rawPreviousLine) : []
  const alone = lineIsDigitsAndPunctuation(text)

  for (const match of text.matchAll(otpCandidatePattern)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    const digitCount = match[0].length
    if (
      digitSpans.some(
        (span) =>
          (span.type === "card" || span.type === "aadhaar" || span.type === "phone") &&
          spansOverlap({ start, end }, span)
      )
    ) {
      continue
    }

    const nearby = keywords.filter((keyword) => {
      const beforeDistance = keyword.end <= start ? start - keyword.end : Number.POSITIVE_INFINITY
      const afterDistance = keyword.start >= end ? keyword.start - end : Number.POSITIVE_INFINITY
      return beforeDistance <= 40 || afterDistance <= 30
    })
    const triggered =
      nearby.length > 0 ? nearby : alone && previousKeywords.length > 0 ? previousKeywords : []
    const allowed =
      digitCount >= 4
        ? triggered.length > 0
        : triggered.some((keyword) => strongThreeDigitKeyword(keyword.text))

    if (allowed) {
      spans.push({
        type: "otp",
        start,
        end,
        text: match[0],
        priority: 6,
      })
    }
  }

  return spans
}

function resolveDetectorOverlaps(spans: SpanWithPriority[]): DetectionSpan[] {
  const detectorPriority: Record<DetectionSpan["type"], number> = {
    card: 0,
    aadhaar: 1,
    upi: 2,
    email: 3,
    pan: 4,
    phone: 5,
    otp: 6,
  }
  const sorted = [...spans].sort((a, b) => {
    const checksumRank = (a.checksum === "valid" ? 0 : 1) - (b.checksum === "valid" ? 0 : 1)
    return (
      detectorPriority[a.type] - detectorPriority[b.type] ||
      checksumRank ||
      b.end - b.start - (a.end - a.start) ||
      a.start - b.start
    )
  })
  const selected: SpanWithPriority[] = []
  for (const span of sorted) {
    if (!selected.some((other) => spansOverlap(span, other))) {
      selected.push(span)
    }
  }
  return selected
    .sort((a, b) => a.start - b.start)
    .map((spanWithPriority) => {
      const { priority, ...span } = spanWithPriority
      void priority
      return span
    })
}

export function detectInLine(text: string, previousLine?: string): DetectionSpan[] {
  const normalized = normalizeLine(text)
  const independent = detectEmailUpiAndPan(text).map((span) => ({
    ...span,
    priority:
      span.type === "upi" ? 2 : span.type === "email" ? 3 : 4,
  }))
  const digitSpans = digitDetections(normalized, previousLine)
  const otpSpans = detectOtps(normalized, digitSpans, text, previousLine)
  return resolveDetectorOverlaps([...independent, ...digitSpans, ...otpSpans])
}
