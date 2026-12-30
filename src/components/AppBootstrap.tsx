import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import StartupRecovery from "@/components/StartupRecovery";

type AppModule = { default: ComponentType<{ children?: ReactNode }> };

interface AppBootstrapProps {
  loadApp?: () => Promise<AppModule>;
  /** The current page; rendered inside the loaded app providers. */
  children?: ReactNode;
  /** Extra content for the loading shell (hidden page text for crawlers). */
  shellExtra?: ReactNode;
}

// The providers pull in the wallet libraries, which only work in a browser. On the server
// the loader is a never-settling stub, so that code is neither bundled nor run there.
const defaultLoadApp: () => Promise<AppModule> = import.meta.env.SSR
  ? () => new Promise<AppModule>(() => {})
  : () => import("../AppProviders.tsx");

const AppBootstrap = ({ loadApp = defaultLoadApp, children, shellExtra }: AppBootstrapProps) => {
  const [LoadedApp, setLoadedApp] = useState<ComponentType<{ children?: ReactNode }> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    loadApp()
      .then(({ default: App }) => {
        if (active) setLoadedApp(() => App);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [loadApp]);

  if (failed) return <StartupRecovery />;
  if (!LoadedApp) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center" aria-label="Loading USDC Directory">
        <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
        {shellExtra}
      </main>
    );
  }

  return <LoadedApp>{children}</LoadedApp>;
};

export default AppBootstrap;
