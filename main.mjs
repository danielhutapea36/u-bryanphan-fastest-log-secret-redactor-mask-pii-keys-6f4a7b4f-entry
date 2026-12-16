// Fastest Log Secret Redactor — v2 (performance-tuned, see notes at the end)
// Reads a log, masks API keys, emails and 16-digit card numbers in the
// brief's exact order, leaving every other byte untouched.
//
// Grading contract (program/v1): the run reads /input/<id>.in (the only file
// in /input) and writes /output/<id>.out. Outside a container the dirs come
// via MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR. The public sample check pipes
// stdin instead, so when no input file exists we read stdin and write stdout.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Precompiled once; the three replaces run in the brief's order, each on the
// whole text, exactly as the reference does:
//   text.replace(keys, '[KEY]').replace(emails, '[EMAIL]').replace(cards, '[CARD]')
const KEY_RE = /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const CARD_RE = /\b(?:\d{4}[- ]?){3}\d{4}\b/g;

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

let inFile = null;
try {
  const names = readdirSync(inputDir);
  for (let i = 0; i < names.length; i++) {
    if (names[i].endsWith('.in')) { inFile = inputDir + '/' + names[i]; break; }
  }
} catch {
  // No /input dir (e.g. the piped-stdin sample check): fall through to stdin.
}

if (inFile !== null) {
  const out = readFileSync(inFile, 'utf8')
    .replace(KEY_RE, '[KEY]')
    .replace(EMAIL_RE, '[EMAIL]')
    .replace(CARD_RE, '[CARD]');
  writeFileSync(outputDir + '/' + inFile.slice(inFile.lastIndexOf('/') + 1, -3) + '.out', out, 'utf8');
} else {
  process.stdout.write(
    readFileSync(0, 'utf8')
      .replace(KEY_RE, '[KEY]')
      .replace(EMAIL_RE, '[EMAIL]')
      .replace(CARD_RE, '[CARD]'),
  );
}

// Performance notes (measured locally, Node v24.22.1, 9 runs each, median):
// - Plain three-replace on the whole text is the fastest correct shape:
//   practice log (1.8 MB) 187 ms wall, tiny edges file 86 ms; a do-nothing
//   node program takes 84 ms, so Node startup dominates and the three
//   regex passes cost ~100 ms on 1.8 MB — far inside the 1.5 s cap.
// - A variant with trigger pre-checks (indexOf '_'/'@', /\d/ test) to skip
//   passes was SLOWER on the dense practice log (194 ms vs 185 ms), so it
//   was dropped; the kit's own timings agree (reference 0.26 s, line-skip
//   0.32 s, hand scanner 0.49 s on their test machine).
// - v2 drops the 'node:path' import and the .filter() allocation versus v1
//   (practice 203 ms -> 187 ms median); paths are built by concatenation.
// - One read of the whole input, one write of the whole output: decoding in
//   pieces would risk splitting multi-byte UTF-8 characters, and the input
//   is at most 4 MiB, so whole-file I/O is both safe and fast.
