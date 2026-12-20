// Fastest Log Secret Redactor: Mask PII & Keys
// Node.js 22 runs this file as `node main.ts`; standard library only, no network.
// One run: read /input/<id>.in, write /output/<id>.out, every other byte unchanged.
//
// The three passes are applied in the brief's order to the whole text. Since every
// character the patterns name is ASCII, the UTF-8 input is handled byte for byte as
// a latin1 string: valid UTF-8 makes the result identical, and a one-byte string
// keeps V8's fast regex path. The email pass is an exact O(n) equivalent of
// /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g: the plain regex re-enters
// its leading character class at every position of a long word and backtracks
// quadratically. A local part is exactly the maximal run of [\w.%+-] ending right
// before an '@'; a domain is the maximal run of [\w.-] (no '_') ending at the last
// '.' with at least two letters after it. Search resumes right after each match,
// so an adjacent match may start inside what used to be a word.
const fs = require('node:fs');
const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const name = fs.readdirSync(inDir)[0];
let s = fs.readFileSync(inDir + '/' + name, 'latin1');

s = s.replace(/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');

{
  const n = s.length;
  let last = 0;
  let pieces: string[] | null = null;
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
      if (pieces === null) pieces = [];
      pieces.push(s.slice(last, st), '[EMAIL]');
      last = end;
      k = s.indexOf('@', end);
    } else {
      k = s.indexOf('@', k + 1);
    }
  }
  if (pieces !== null) {
    pieces.push(s.slice(last));
    s = pieces.join('');
  }
}

s = s.replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');
fs.writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', s, 'latin1');
