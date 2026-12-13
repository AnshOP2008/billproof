import { Intro } from "@/features/intro/intro";
import { Workspace } from "@/features/review/workspace";

export default function HomePage() {
  return (
    <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
      <Intro />
      <Workspace />
    </main>
  );
}
