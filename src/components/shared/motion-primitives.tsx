type MotionWrapperProps = {
  children: React.ReactNode;
  className?: string;
  delay?: number;
};

export function MotionFadeIn({
  children,
  className = "",
  delay = 0,
}: MotionWrapperProps) {
  return (
    <div
      className={`kinzo-fade-in ${className}`}
      style={{ animationDelay: `${delay}s` }}
    >
      {children}
    </div>
  );
}

export function MotionStagger({
  children,
  className = "",
}: MotionWrapperProps) {
  return <div className={`kinzo-stagger ${className}`}>{children}</div>;
}

export function MotionStaggerItem({
  children,
  className = "",
}: MotionWrapperProps) {
  return <div className={`kinzo-stagger-item ${className}`}>{children}</div>;
}

export function MotionHoverCard({ children, className = "" }: MotionWrapperProps) {
  return <div className={`kinzo-hover-card ${className}`}>{children}</div>;
}
