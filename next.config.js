export default {
  // Builds a small self-contained server for the Docker image.
  output: 'standalone',
  // Stops Next.js writing its own AGENTS.md. Our rules are in CLAUDE.md.
  agentRules: false,
}
