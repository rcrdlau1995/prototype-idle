interface ImportMeta {
  glob<T = unknown>(pattern: string, options?: { eager?: boolean; query?: string; import?: string }): Record<string, T>;
}

declare module '*.png' {
  const src: string;
  export default src;
}
