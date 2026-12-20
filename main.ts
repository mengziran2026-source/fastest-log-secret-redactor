// Fastest Log Secret Redactor: Mask PII & Keys
// Node.js 22 runs this file as `node main.ts`; standard library only, no network.
// One run: read /input/<id>.in, write /output/<id>.out, every other byte unchanged.
//
// The three passes run in the brief's order over the whole text. Every character
// the patterns name is ASCII, so the UTF-8 input is handled byte for byte as a
// latin1 string: valid UTF-8 makes the result identical, and a one-byte string
// keeps V8's fast regex path.
//
// Pass 1 (keys) is the original regex. Pass 2 (emails) is an exact O(n)
// equivalent of /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g: the plain
// regex re-enters its leading character class at every position of a long word
// and backtracks quadratically. An '@' anchors each candidate; the local part is
// the maximal [\w.%+-] run ending at it, bounded below by the previous match's
// end; the domain is the maximal [A-Za-z0-9.-] run (no '_'), backtracking to the
// last '.' followed by >= 2 letters. Search resumes right after each match, so
// an adjacent match may start inside what used to be a word.
//
// Pass 3 (cards) is applied to each unchanged gap while the email output is
// built. Gaps are bounded by '[EMAIL]' tokens, whose '[' and ']' are non-word
// characters and which contain no digits, so card matches and their \b
// boundaries are exactly those of one whole-string regex pass over pass 2's
// output. This removes a full extra scan and a full extra string flatten.
// Rope concatenation builds the result without an array of pieces to join.
const fs = require('node:fs');
const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const name = fs.readdirSync(inDir)[0];
let s = fs.readFileSync(inDir + '/' + name, 'latin1');
s = s.replace(/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');
{
  const CARD = /\b(?:\d{4}[- ]?){3}\d{4}\b/g;
  const n = s.length;
  let last = 0;
  let out: string | null = null;
  let k = s.indexOf('@');
  while (k !== -1) {
    let st = k;
    while (st > last) {
      const c = s.charCodeAt(st - 1);
      if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
            c === 46 || c === 95 || c === 37 || c === 43 || c === 45)) break;
      st--;
    }
    let end = -1;
    if (st < k) {
      const d = k + 1;
      let e = d;
      while (e < n) {
        const c = s.charCodeAt(e);
        if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
              c === 46 || c === 45)) break;
        e++;
      }
      for (let j = e - d - 1; j >= 1; j--) {
        if (s.charCodeAt(d + j) !== 46) continue;
        let t = d + j + 1;
        const t0 = t;
        while (t < n) {
          const c = s.charCodeAt(t);
          if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122))) break;
          t++;
        }
        if (t - t0 >= 2) { end = t; break; }
      }
    }
    if (end !== -1) {
      if (out === null) out = '';
      out += s.slice(last, st).replace(CARD, '[CARD]') + '[EMAIL]';
      last = end;
      k = s.indexOf('@', end);
    } else k = s.indexOf('@', k + 1);
  }
  if (out !== null) {
    out += s.slice(last).replace(CARD, '[CARD]');
    s = out;
  } else s = s.replace(CARD, '[CARD]');
}
fs.writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', s, 'latin1');
