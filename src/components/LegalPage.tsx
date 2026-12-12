import type { ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";

interface LegalPageProps {
  title: string;
  description: string;
  path: string;
  updated: string;
  children: ReactNode;
}

/** Shared layout for the Privacy, Terms and Fees pages. */
const LegalPage = ({ title, description, path, updated, children }: LegalPageProps) => (
  <div className="min-h-screen flex flex-col bg-background">
    <SEO title={title} description={description} path={path} />
    <Header />
    <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-12">
      <h1 className="text-3xl font-extrabold text-foreground mb-2">{title}</h1>
      <p className="text-xs text-muted-foreground mb-8">Last updated {updated}</p>
      <div className="space-y-6 text-sm leading-relaxed text-muted-foreground [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-foreground [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_a]:text-primary [&_a]:underline [&_code]:font-mono [&_code]:text-xs [&_code]:break-all">
        {children}
      </div>
    </main>
    <Footer />
  </div>
);

export default LegalPage;
