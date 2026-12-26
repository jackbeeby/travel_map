// Next.js runs this once, when the server starts.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { resumeConverting } = await import('./lib/media.js')
  resumeConverting()
}
