"""Korean Hangul jamo / chosung matching helpers for fast stock search."""

from __future__ import annotations

import re

CHOSUNG = (
    "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ",
    "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
)
JUNGSUNG = (
    "ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ",
    "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ",
)
JONGSUNG = (
    "", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ",
    "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ",
    "ㅋ", "ㅌ", "ㅍ", "ㅎ",
)

_KOREAN_RE = re.compile(r"[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]")
_WHITESPACE_RE = re.compile(r"\s+")


def has_korean(text: str) -> bool:
    """Return True if text contains Hangul syllables or Jamo."""
    return bool(_KOREAN_RE.search(text))


def disassemble_hangul(text: str) -> str:
    """Decompose Hangul syllables into Jamo sequence."""
    out: list[str] = []
    for ch in text:
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3:
            rel = code - 0xAC00
            out.append(CHOSUNG[rel // 588])
            out.append(JUNGSUNG[(rel % 588) // 28])
            jong = JONGSUNG[rel % 28]
            if jong:
                out.append(jong)
        else:
            out.append(ch)
    return "".join(out)


def extract_chosung(text: str) -> str:
    """Extract initial consonants (chosung) from Hangul syllables."""
    out: list[str] = []
    for ch in text:
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3:
            out.append(CHOSUNG[(code - 0xAC00) // 588])
        else:
            out.append(ch)
    return "".join(out)


def is_pure_chosung(text: str) -> bool:
    """Return True if text contains Hangul jamo but no complete syllables."""
    has_jamo = False
    for ch in text:
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3:
            return False
        if 0x3131 <= code <= 0x314E:
            has_jamo = True
    return has_jamo


def _compact(text: str) -> str:
    return _WHITESPACE_RE.sub("", text).lower()


def match_score(query: str, target: str) -> int:
    """
    Score how well `query` matches `target` (higher is better, 0 = no match).
    Supports exact match, prefix, substring, jamo decomposition, and chosung.
    """
    q = _compact(query)
    t = _compact(target)
    if not q or not t:
        return 0

    if q == t:
        return 100
    if t.startswith(q):
        return 85
    if q in t:
        return 70

    if has_korean(q) and has_korean(t):
        dq = disassemble_hangul(q)
        dt = disassemble_hangul(t)
        if dt.startswith(dq):
            return 65
        if dq in dt:
            return 55

        if is_pure_chosung(q):
            tc = extract_chosung(t)
            if tc.startswith(q):
                return 60
            if q in tc:
                return 50

    return 0
