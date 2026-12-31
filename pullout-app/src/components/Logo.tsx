export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true" focusable="false">
      <rect width="128" height="128" rx="30" fill="#10B981" />
      <g fill="none" stroke="#0B0B0F" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
        <path d="M53 48H41.5A14 14 0 0 0 27.5 62V89.5A14 14 0 0 0 41.5 103.5H71.5A14 14 0 0 0 85.5 89.5V70" />
        <path d="M48 79L102 25" />
        <path d="M79 25H102V48" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      Pull<span>Out</span>
    </span>
  );
}
