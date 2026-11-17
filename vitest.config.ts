import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@/assets': path.resolve(__dirname, './assets'),
      '@': path.resolve(__dirname, './src'),
      'react-native': path.resolve(__dirname, './src/test-utils/react-native-stub.tsx'),
      '@expo/vector-icons': path.resolve(__dirname, './src/test-utils/expo-icons-stub.tsx'),
      'react-native-safe-area-context': path.resolve(
        __dirname,
        './src/test-utils/safe-area-stub.tsx'
      ),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'src/**/*.spec.ts', 'src/**/*.spec.tsx'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
    },
  },
});
