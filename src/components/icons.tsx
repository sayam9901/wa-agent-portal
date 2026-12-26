const PATHS = {
  overview: 'M3 9.5 10 4l7 5.5V16H3z M8 16v-4h4v4',
  inbox: 'M3 4h14v9H9l-4 3.5V13H3z',
  knowledge: 'M4 3.5h9.5A2.5 2.5 0 0 1 16 6v10.5H6A2 2 0 0 1 4 14.5z M4 14.5a2 2 0 0 1 2-2h10',
  contacts: 'M10 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M4 16.5c.5-3 2.800-4.500 6-4.500s5.500 1.500 6 4.500',
  settings: 'M3 6h7 M14 6h3 M12 4v4 M3 14h3 M10 14h7 M8 12v4',
  companies: 'M3 16.500V4h8v12.500 M11 8h6v8.500 M2 16.500h16 M6 7.500h2 M6 11h2 M14 11.500h0',
  back: 'M12 4.500 6.500 10l5.500 5.500',
  close: 'm5 5 10 10 M15 5 5 15',
}

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Two speech bubbles, one handing over to the other. */
export function Logo() {
  return (
    <span className="flex items-center gap-2 text-white">
      <svg aria-hidden viewBox="5 7 22 22" className="size-7">
        <path d="M6 8h13v9H11l-5 4z" fill="#fff" />
        <path d="M13 19h8v-7h5v16l-5-4h-8z" fill="var(--marigold)" />
      </svg>
      <span className="text-xl font-semibold leading-none pt-1">Relay</span>
    </span>
  )
}
