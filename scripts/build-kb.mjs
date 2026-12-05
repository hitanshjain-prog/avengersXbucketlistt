// Turns knowledge/bucky-knowledge-base.md into api/_kb.js (sections the AI function can search).
// Run after editing the knowledge base: node scripts/build-kb.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const md = readFileSync(new URL('../knowledge/bucky-knowledge-base.md', import.meta.url), 'utf8');
const parts = md.split(/\n(?=###? )/).map((s) => s.trim()).filter((s) => s.length > 40);
const sections = parts.map((text) => ({ title: text.split('\n')[0].replace(/^#+\s*/, ''), text }));
writeFileSync(new URL('../api/_kb.js', import.meta.url), `// Generated from knowledge/bucky-knowledge-base.md by scripts/build-kb.mjs. Don't edit by hand.\nexport const KB_SECTIONS = ${JSON.stringify(sections, null, 0)};\n`);
console.log(sections.length, 'sections,', md.length, 'chars');
