import { TripWorkspace } from "@/components/trip/TripWorkspace";
import { DEMO_TRIP_ID } from "@/lib/demoSeedData";

export default function DemoTripPage() {
  return <TripWorkspace tripId={DEMO_TRIP_ID} />;
}
