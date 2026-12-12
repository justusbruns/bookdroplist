// A designed cover for books without a cover image: a colour from the title,
// title at the top, author at the bottom, spine lines on the left. Text sizes
// follow the cover's width, so a thumbnail reads like a small cover.

interface GeneratedBookCoverProps {
  title: string;
  author?: string | null;
  className?: string;
}

const PALETTE = [
  "from-blue-500 to-blue-700",
  "from-emerald-500 to-emerald-700",
  "from-purple-500 to-purple-700",
  "from-red-500 to-red-700",
  "from-orange-500 to-orange-700",
  "from-indigo-500 to-indigo-700",
  "from-pink-500 to-pink-700",
  "from-teal-500 to-teal-700",
  "from-cyan-500 to-cyan-700",
  "from-amber-500 to-amber-700",
  "from-slate-600 to-slate-800",
  "from-stone-600 to-stone-800",
];

function colorFor(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash << 5) - hash + title.charCodeAt(i);
    hash |= 0;
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max - 1) + "…";
}

export default function GeneratedBookCover({
  title,
  author,
  className = "",
}: GeneratedBookCoverProps) {
  return (
    <div
      className={`@container relative aspect-[2/3] w-full overflow-hidden bg-gradient-to-br text-white ${colorFor(title)} ${className}`}
    >
      <div
        className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />
      {/* Padding in cqw only works inside the container, not on it */}
      <div className="absolute inset-0 flex flex-col justify-between p-[9cqw]">
        <h3 className="relative z-10 line-clamp-5 hyphens-auto @max-[52px]:line-clamp-6 break-words font-serif text-[clamp(7px,14cqw,17px)] font-semibold leading-[1.1]">
          {truncate(title, 60)}
        </h3>
        {author && (
          <p className="relative z-10 mt-auto line-clamp-2 break-words @max-[52px]:hidden border-t border-white/30 pt-[5cqw] text-[clamp(6px,9cqw,12px)] font-medium leading-tight opacity-90">
            {truncate(author, 32)}
          </p>
        )}
      </div>
      <div className="absolute bottom-0 left-0 top-0 w-px bg-white opacity-20" />
      <div className="absolute bottom-0 left-1 top-0 w-px bg-white opacity-10" />
    </div>
  );
}
