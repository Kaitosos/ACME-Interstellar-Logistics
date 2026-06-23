// Run all core unit tests sequentially
// Created as part of #57 split for convenience and CI-friendliness

console.log('Running all ACME core tests...\n');

// Note: Each test file executes its tests on import and exits on failure.
// We import them one after another so the process continues only if previous suite passed.

import './formula-evaluator.test.js' assert { type: 'module' };
import './game-state.test.js' assert { type: 'module' };
import './route-manager.test.js' assert { type: 'module' };
import './event-engine.test.js' assert { type: 'module' };
import './save-manager.test.js' assert { type: 'module' };

console.log('\n✅ All test suites completed successfully.');
