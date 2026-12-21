import { OptimizerApp } from "@/components/OptimizerApp";
import { isLlmIntakeConfigured } from "@/lib/llm-intake";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <OptimizerApp aiInitiallyEnabled={isLlmIntakeConfigured()} />;
}
