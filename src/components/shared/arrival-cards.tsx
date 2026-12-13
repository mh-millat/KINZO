type ArrivalLayout = "grid" | "rows" | "compact-rows" | "cart-rows" | "panels" | "banners";

type ArrivalCardsProps = {
  count?: number;
  className?: string;
  cardClassName?: string;
  layout?: ArrivalLayout;
};

/**
 * Keeps the incoming content's approximate footprint while data is fetched,
 * without drawing skeleton boxes or animated placeholders.
 */
export default function ArrivalCards({
  count = 6,
  className = "",
  cardClassName = "",
  layout = "grid",
}: ArrivalCardsProps) {
  const isRow = layout === "rows" || layout === "compact-rows" || layout === "cart-rows";
  const containerClass = isRow
    ? "flex min-w-0 flex-col gap-2"
    : layout === "panels"
      ? "grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
      : layout === "banners"
        ? "grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2"
        : "grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 xl:grid-cols-6";

  return (
    <div aria-hidden="true" className={`${containerClass} ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={`${cardClassName} ${
            layout === "rows"
              ? "h-16"
              : layout === "compact-rows"
                ? "h-11"
                : layout === "cart-rows"
                  ? "h-24"
                  : layout === "panels"
                    ? "min-h-24"
                    : layout === "banners"
                      ? "aspect-[16/7]"
                      : "aspect-square"
          }`}
        />
      ))}
    </div>
  );
}
