// import Image from "next/image";

// export default function KinzoLogo({
//   compact = false,
//   className = "",
// }: {
//   compact?: boolean;
//   className?: string;
// }) {
//   return (
//     <span className={`inline-flex shrink-0 items-center ${className}`}>
//       {/* <Image
//         src="/images/kinzo-logo.png"
//         alt="KINZO"
//         width={32}
//         height={32}
//         priority
//         unoptimized
//         className="h-7 w-auto object-contain sm:h-8"
//       /> */}
//       <Image
//         src="/images/kinzo-logo.png"
//         alt="KINZO"
//         width={32}
//         height={32}
//         priority
//         unoptimized
//         className="h-12 w-auto object-contain sm:h-14"
//       />
//       {!compact && (
//         <span className="flex flex-col leading-none">
//           <span className="text-sm font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] sm:text-base">
//             KINZO
//           </span>
//           {/* <span className="hidden text-[6px] font-medium tracking-widest text-muted-foreground sm:block">
//             SHOP SMART.
//             LIVE BETTER.
//           </span> */}
//         </span>
//       )}
//     </span>
//   );
// }



// import Image from "next/image";

// export default function KinzoLogo({
//   compact = false,
//   className = "",
// }: {
//   compact?: boolean;
//   className?: string;
// }) {
//   return (
//     <span
//       className={`inline-flex shrink-0 flex-row items-center py-0.5 ${className}`}
//     >
//       {/* Mobile / Compact: Shopping Bag/Cart Icon */}
//       <Image
//         src="/images/kinzo-logo.png"
//         alt="KINZO"
//         width={56}
//         height={56}
//         priority
//         unoptimized
//         className={`h-10 w-auto shrink-0 object-contain p-1 ${
//           compact ? "block" : "block md:hidden"
//         }`}
//       />

//       {/* Desktop: KINZO Wordmark */}
//       {!compact && (
//         <Image
//           src="/images/Dextop Logo2.png"
//           alt="KINZO"
//           width={220}
//           height={72}
//           priority
//           unoptimized
//           className="hidden h-10 w-auto shrink-0 object-contain transition-all duration-200 dark:brightness-110 dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.28)] md:block md:h-11 lg:h-12"
//         />
//       )}
//     </span>
//   );
// }


import Image from "next/image";

export default function KinzoLogo({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 flex-row items-center py-0.5 ${className}`}
    >
      <Image
        src="/images/Dextop Logo2.png"
        alt="KINZO"
        width={220}
        height={72}
        priority
        unoptimized
        className={`w-auto p-1 shrink-0 object-contain transition-all duration-200 dark:brightness-110 dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.28)] ${
          compact
            ? "h-7 sm:h-8 md:h-9"
            : "h-7 sm:h-9 md:h-11 lg:h-12"
        }`}
      />
    </span>
  );
}