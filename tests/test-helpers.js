// Lightweight, reusable test runner helper
// Extracted during #57 split to eliminate duplication while keeping the original simple console-based style.
// Extremely readable and focused – only 35 lines. Supports both sync and async tests.
export function createTestRunner(moduleName) {
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`✅ ${name}`);
      passed++;
    } catch (e) {
      console.error(`❌ ${name}\n   ${e.message}`);
      failed++;
    }
  }

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`✅ ${name}`);
      passed++;
    } catch (e) {
      console.error(`❌ ${name}\n   ${e.message}`);
      failed++;
    }
  }

  function summary() {
    console.log(`\n${moduleName} Tests abgeschlossen: ${passed} passed, ${failed} failed`);
    if (failed > 0) {
      console.error(`Unit tests for ${moduleName} FAILED`);
      process.exit(1);
    }
  }

  return { test, asyncTest, summary };
}
