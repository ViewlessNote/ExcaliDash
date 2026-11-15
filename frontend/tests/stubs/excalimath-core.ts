// Test stand-in for @excalimath/core. The real package imports the full
// Excalidraw bundle at module load, which the node test environment cannot
// load and the tests' partial "@excalidraw/excalidraw" mocks do not cover.
export const ExcaliMath = () => null;
