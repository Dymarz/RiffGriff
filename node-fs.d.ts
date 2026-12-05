// Minimal types for the two node:fs calls in vite.config.ts (the project has no @types/node).
declare module 'node:fs' {
  export function cpSync(src: string, dest: string, opts?: { recursive?: boolean }): void;
  export function mkdirSync(path: string, opts?: { recursive?: boolean }): string | undefined;
}
