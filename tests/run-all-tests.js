// Central test runner – runs all core test suites and aggregates results
import { runTests as runFormula } from './formula-evaluator.test.js';
import { runTests as runGameState } from './game-state.test.js';
import { runTests as runRoute } from './route-manager.test.js';
import { runTests as runEvent } from './event-engine.test.js';
import { runTests as runSave } from './save-manager.test.js';

// #97: Universe guard
import { runUniverseTests } from './universe-generator.test.js';

console.log('Running all ACME core tests...\n');

async function main() {
  const results = [];

  results.push(await runFormula());
  results.push(await runGameState());
  results.push(await runRoute());
  results.push(await runEvent());
  results.push(await runSave());
  results.push(await runUniverseTests());  // konsistente Aggregation

  console.log('\n=== Gesamtergebnis ===');
  let totalFailed = 0;

  for (const r of results) {
    const status = r.success ? '✅' : '❌';
    console.log(`${status} ${r.moduleName}: ${r.passed} passed, ${r.failed} failed`);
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
