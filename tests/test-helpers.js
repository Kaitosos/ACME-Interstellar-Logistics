// Lightweight, reusable test runner helper
// Extracted during #57 split.
// No longer performs process.exit() – decision to exit stays in the central runner.
// summary() now returns a result object for collection.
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
    const result = {
      moduleName,
      passed,
      failed,
      success: failed === 0
    };

    console.log(`\n${moduleName} Tests abgeschlossen: ${passed} passed, ${failed} failed`);

    return result;
  }

  return { test, asyncTest, summary };
}
