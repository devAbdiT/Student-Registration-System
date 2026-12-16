import { PageContainer } from "@/components/layout/page-container";
import { ThemePreview } from "@/components/theme-preview";

export default function Home() {
  return (
    <PageContainer
      title="JIT Student Registration System"
      description="Shared layout, accessible theme palette, and core UI components."
    >
      <ThemePreview />
    </PageContainer>
  );
}
