const Svg = ({ children }: { children: React.ReactNode }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
export const TerminalIcon = () => <Svg><path d="M5 7l5 5-5 5M13 17h6" /></Svg>
export const MenuIcon = () => <Svg><path d="M4 7h16M4 12h16M4 17h10" /></Svg>
export const CloseIcon = () => <Svg><path d="M6 6l12 12M18 6L6 18" /></Svg>
export const SoundIcon = ({ off }: { off: boolean }) => <Svg><path d="M4 10v4h3l5 4V6L7 10z" />{off ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M16 9a4.5 4.5 0 010 6M18.6 6.5a8 8 0 010 11" />}</Svg>
export const ArrowIcon = ({ back }: { back?: boolean }) => <Svg><path d={back ? 'M14 6l-6 6 6 6' : 'M10 6l6 6-6 6'} /></Svg>
export const RiseIcon = () => <Svg><path d="M6 13l6-6 6 6M6 18l6-6 6 6" /></Svg>
export const LampIcon = () => <Svg><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9V15h7v-1.1A6 6 0 0012 3z" /></Svg>
