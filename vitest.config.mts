import { defineConfig } from 'vitest/config';

// El motor y sus pruebas no dependen de Angular.
export default defineConfig({ test: { include: ['pruebas/**/*.spec.ts'], environment: 'node' } });
