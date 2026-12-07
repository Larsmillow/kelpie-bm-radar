import modelsData from "@/data/models.json";
import { BusinessModelCard } from "@/types/radar";
import VentureRadarWorkspace from "@/components/VentureRadarWorkspace";

export default function HomePage() {
  const initialModels = modelsData as unknown as BusinessModelCard[];
  return <VentureRadarWorkspace initialModels={initialModels} />;
}
