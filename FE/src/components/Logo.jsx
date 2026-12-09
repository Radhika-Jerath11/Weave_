export function LogoIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
    >
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </svg>
  );
}

export function WeaveLogo({ iconSize = 20, className = 'logo' }) {
  return (
    <div className={className}>
      <div className="logo-icon">
        <LogoIcon size={iconSize} />
      </div>
      <span className="logo-text">Weave</span>
    </div>
  );
}
