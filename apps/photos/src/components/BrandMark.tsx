interface BrandMarkProps {
  size?: number;
  class?: string;
}

export function BrandMark(props: BrandMarkProps) {
  const size = () => props.size ?? 24;
  return (
    <svg
      class={props.class ? `rv-mark ${props.class}` : "rv-mark"}
      width={size()}
      height={size()}
      viewBox="0 0 64 64"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="5.3" y="12" width="11.5" height="40" />
      <path d="M20.3 12 H31.8 V44.17 A6.8 6.8 0 0 0 20.3 44.17 Z" />
      <circle cx="26.05" cy="47.8" r="4.2" />
      <rect x="35.3" y="12" width="11.5" height="40" />
      <circle cx="53.5" cy="17.2" r="5.2" />
    </svg>
  );
}
