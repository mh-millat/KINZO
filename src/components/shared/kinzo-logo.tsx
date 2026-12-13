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
//       className={`inline-flex shrink-0 flex-row items-center ${className}`}
//     >
//       <Image
//         src="/images/kinzo-icon.png"
//         alt="KINZO"
//         width={220}
//         height={72}
//         sizes="220px"
//         loading="eager"
//         className={`w-auto shrink-0 object-contain origin-left transition-all duration-200 ${compact
//             ? "h-8 sm:h-9 md:h-10"
//             : "h-10 sm:h-11 md:h-12 lg:h-12 scale-110"
//           }`}
//       />
//     </span>
//   );
// }


"use client";

import { useState } from "react";
import Image from "next/image";

export default function KinzoLogo({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <span
        className={`inline-flex shrink-0 items-center text-base font-extrabold tracking-wide text-white sm:text-lg ${className}`}
      >
        KINZO
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-11 shrink-0 items-center overflow-visible sm:h-12 md:h-13 ${className}`}
    >
      <Image
        src="/images/kinzo-icon.png"
        alt="KINZO"
        width={220}
        height={72}
        sizes="220px"
        loading="eager"
        onError={() => setImgError(true)}
        className={`w-auto shrink-0 object-contain object-left transition-transform duration-200 ${
          compact
            ? "h-9 sm:h-10 md:h-11 scale-110"
            : "h-10 sm:h-11 md:h-12 scale-125"
        }`}
      />
    </span>
  );
}