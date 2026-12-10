import { RouteLoader3D } from "@/components/ui/route-loader-3d";

export default function AppLoading() {
  return (
    <div className="flex min-h-[55vh] w-full flex-col items-center justify-center gap-4">
      <RouteLoader3D label="Loading module…" />
    </div>
  );
}
