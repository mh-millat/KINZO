import Image from "next/image";

export default function KinzoLogo({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 ${className}`}>
      <Image
        src="/images/kinzo-logo.png"
        alt="KINZO"
        width={32}
        height={32}
        priority
        unoptimized
        className="h-7 w-auto object-contain sm:h-8"
      />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-sm font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] sm:text-base">
            KINZO
          </span>
          <span className="hidden text-[9px] font-medium tracking-widest text-muted-foreground sm:block">
            SHOP SMART. LIVE BETTER.
          </span>
        </span>
      )}
    </span>
  );
}
