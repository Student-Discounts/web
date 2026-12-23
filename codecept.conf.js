// Load the TS config and page objects through tsx. CodeceptJS's built-in
// transpiler requires transpileModule, which TypeScript 7 no longer provides.
import 'tsx/esm';
export const { config } = await import('./e2e/config.ts');
