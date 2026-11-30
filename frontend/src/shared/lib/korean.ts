const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const RIEUL_FINAL = 8;

// Picks 로 or 으로 after a word, the way the server words its messages: 연차로, 오전 반차로, 병가로.
export function withDirection(word: string): string {
  const last = word.charCodeAt(word.length - 1);
  if (last < HANGUL_START || last > HANGUL_END) return `${word}로`;
  const finalConsonant = (last - HANGUL_START) % 28;
  return `${word}${finalConsonant === 0 || finalConsonant === RIEUL_FINAL ? "로" : "으로"}`;
}
