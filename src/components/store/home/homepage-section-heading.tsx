type HomepageSectionHeadingProps = {
  title: string;
  eyebrow?: string;
  accent?: "primary" | "secondary";
  titleAs?: "h1" | "h2";
};

export default function HomepageSectionHeading({
  title,
  eyebrow,
  accent = "primary",
  titleAs = "h2",
}: HomepageSectionHeadingProps) {
  const accentClass = accent === "secondary" ? "text-secondary" : "text-primary";
  const Title = titleAs;

  return (
    <div className="mb-4 flex items-center justify-center gap-3 sm:gap-5">
      <span aria-hidden="true" className={`h-px min-w-4 flex-1 border-t border-dashed ${accent === "secondary" ? "border-secondary/45" : "border-primary/40"}`} />
      <div className="min-w-0 text-center">
        {eyebrow && (
          <p className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${accentClass}`}>
            {eyebrow}
          </p>
        )}
        <Title className="text-sm font-bold tracking-tight text-foreground sm:text-base">
          {title}
        </Title>
      </div>
      <span aria-hidden="true" className={`h-px min-w-4 flex-1 border-t border-dashed ${accent === "secondary" ? "border-secondary/45" : "border-primary/40"}`} />
    </div>
  );
}
