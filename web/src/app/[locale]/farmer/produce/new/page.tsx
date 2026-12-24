import { getCrops } from "@/lib/api";
import { FarmerGate } from "@/components/farmer/FarmerGate";
import { AddProduceWizard } from "./AddProduceWizard";

export default async function AddProducePage() {
  const crops = await getCrops();
  return (
    <FarmerGate>
      <AddProduceWizard crops={crops} />
    </FarmerGate>
  );
}
