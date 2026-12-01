
import StoreHeader from "@/components/store/header/store-header";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <StoreHeader />

      <main className="pb-20 md:pb-0">
        {children}
      </main>
    </div>
  );
}
