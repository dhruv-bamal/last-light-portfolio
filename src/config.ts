/** Where "Return to terminal" leads. Set VITE_TERMINAL_URL once portfolio 1 is online; until then the button only exists in development. */
const fromEnv = import.meta.env.VITE_TERMINAL_URL as string | undefined
export const terminalUrl: string | null = fromEnv?.startsWith('https://') ? fromEnv : import.meta.env.DEV ? 'http://localhost:5183' : null
export const resumeUrl = '/resume.pdf'
