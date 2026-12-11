// Minimal types for the node:fs calls in vite.config.ts and tests (the project has no @types/node).
declare module 'node:fs' {
  export function cpSync(src: string, dest: string, opts?: { recursive?: boolean }): void;
  export function mkdirSync(path: string, opts?: { recursive?: boolean }): string | undefined;
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function readFileSync(path: string): Uint8Array;
}
