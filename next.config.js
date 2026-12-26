export default {
  // Builds a small self-contained server for the Docker image.
  output: 'standalone',
  // Next.js uses sharp to resize images, which we do not do. It is large and made for
  // one type of processor. Remove this line if you start using next/image.
  outputFileTracingExcludes: { '*': ['node_modules/sharp/**', 'node_modules/@img/**'] },
  // Stops Next.js writing its own AGENTS.md. Our rules are in CLAUDE.md.
  agentRules: false,
}
