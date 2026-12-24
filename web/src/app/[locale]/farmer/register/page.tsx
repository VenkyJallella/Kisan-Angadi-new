import { getCrops } from "@/lib/api";
import { RegisterWizard } from "./RegisterWizard";

export default async function RegisterPage() {
  const crops = await getCrops();
  return <RegisterWizard crops={crops} />;
}
