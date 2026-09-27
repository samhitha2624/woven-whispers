type IconProps = { size?: number };

const base = (size: number) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });

export function BagIcon({ size = 20 }: IconProps) {
  return <svg {...base(size)}><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>;
}
export function SearchIcon({ size = 20 }: IconProps) {
  return <svg {...base(size)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>;
}
export function TruckIcon({ size = 22 }: IconProps) {
  return <svg {...base(size)}><path d="M3 6h11v10H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></svg>;
}
export function MapPinIcon({ size = 22 }: IconProps) {
  return <svg {...base(size)}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
}
export function ReturnIcon({ size = 22 }: IconProps) {
  return <svg {...base(size)}><path d="M4 9h11a5 5 0 0 1 0 10H8" /><path d="m8 5-4 4 4 4" /></svg>;
}
export function ArrowIcon({ size = 16 }: IconProps) {
  return <svg {...base(size)}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>;
}
export function CloseIcon({ size = 22 }: IconProps) {
  return <svg {...base(size)}><path d="M6 6l12 12M18 6 6 18" /></svg>;
}
export function ChevronIcon({ size = 20, direction = "right" }: IconProps & { direction?: "left" | "right" }) {
  return <svg {...base(size)}><path d={direction === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} /></svg>;
}
export function PlusIcon({ size = 18 }: IconProps) {
  return <svg {...base(size)}><path d="M12 5v14M5 12h14" /></svg>;
}
