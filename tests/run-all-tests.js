// Central test runner for all core unit tests
// Collects results from all modules and decides exit code at the end.

console.log('Running all ACME core tests...\n');

import { runTests as runFormula } from './formula-evaluator.test.js';
import { runTests as runGameState } from './game-state.test.js';
import { runTests as runRoute } from './route-manager.test.js';

async function main() {
  const results = [];

  results.push(await runFormula());
  results.push(await runGameState());
  results.push(await runRoute());
  // Add the other modules when they are converted:
  // results.push(await runEventEngine());
  // results.push(await runSaveManager());

  console.log('\n=== Gesamtergebnis ===');
  let totalFailed = 0;

  for (const r of results) {
    console.log(`${r.moduleName}: ${r.passed} passed, ${r.failed} failed`);
    totalFailed += r.failed;
  }

  if (totalFailed > 0) {
    console.error(`\n${totalFailed} Test(s) fehlgeschlagen.`);
    process.exit(1);
  } else {
    console.log('\n✅ Alle Tests erfolgreich.');
  }
}

main();
