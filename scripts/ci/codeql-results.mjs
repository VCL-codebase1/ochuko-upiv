import { readdir, readFile } from 'node:fs/promises';

const directory = process.argv[2] ?? 'reports/codeql';
const files = (await readdir(directory)).filter((file) =>
  file.endsWith('.sarif'),
);
if (!files.length) throw new Error('CodeQL produced no SARIF reports');
for (const file of files) {
  const report = JSON.parse(await readFile(directory + '/' + file, 'utf8'));
  for (const run of report.runs) {
    const rules = new Map(run.tool.driver.rules.map((rule) => [rule.id, rule]));
    for (const result of run.results ?? []) {
      const rule = rules.get(result.ruleId);
      const severity = Number(rule?.properties?.['security-severity'] ?? 0);
      if (severity >= 7 || result.level === 'error') {
        throw new Error('CodeQL security gate failed for ' + result.ruleId);
      }
    }
  }
}
console.log('CodeQL high/critical security gate passed');
