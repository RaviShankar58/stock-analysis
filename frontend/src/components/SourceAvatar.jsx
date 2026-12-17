import { avatarColor } from "../lib/format";

// Coloured initial for a publisher (no third-party favicon requests).
export default function SourceAvatar({ name = "", size = "md" }) {
  const letter = (name.replace(/^the\s+/i, "").match(/[a-z0-9]/i)?.[0] || "?").toUpperCase();
  const dims = size === "sm" ? "h-4 w-4 text-[9px]" : "h-5 w-5 text-[10px]";
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-md bg-gradient-to-br font-semibold text-white ${avatarColor(name)} ${dims}`}
    >
      {letter}
    </span>
  );
}
