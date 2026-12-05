import { readdirSync } from 'node:fs';

// Exact names keep a typo from silently running an empty or unintended suite.
export function selectTests(root, selectors = []) {
  const available = readdirSync(new URL('tests/', root))
    .filter(name => name.endsWith('.test.cjs')).sort();
  if (!available.length) throw new Error('No tests found');
  if (!selectors.length) return available.map(name => `tests/${name}`);
  return [...new Set(selectors.map(selector => {
    const name = selector.replaceAll('\\', '/').replace(/^tests\//, '');
    const file = name.endsWith('.test.cjs') ? name : `${name}.test.cjs`;
    if (!available.includes(file)) throw new Error(`Unknown test: ${selector}`);
    return `tests/${file}`;
  }))];
}
