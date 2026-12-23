import { AnalysisView } from "@/components/result/analysis-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AnalysisView id={(await params).id} />;
}
