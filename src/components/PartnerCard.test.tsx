import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PartnerCard from "./PartnerCard";
import type { Partner } from "@/lib/partners";

// The card only needs a plain link here; the real Link needs a running router.
vi.mock("@/lib/router-compat", () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const base = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Acme Pay",
  description: "Accepts USDC",
  website: "https://acme.example",
  logo_url: null,
  logo_emoji: null,
  categories: ["Payments"],
  region: "Global",
  use_cases: [],
  featured: false,
  verified: false,
  usdc_score: 0,
  networks: ["Base"],
  created_at: "2020-01-01T00:00:00Z",
} as unknown as Partner;

const renderCard = (p: Partner) =>
  render(<PartnerCard partner={p} index={0} />);

describe("PartnerCard", () => {
  it("does not print a stray 0 when the score is 0", () => {
    const { container } = renderCard(base);
    expect(container.textContent).not.toMatch(/Global\s*0/);
    expect(screen.queryByText(/Score:/)).toBeNull();
  });

  it("shows the score when it is above 0", () => {
    renderCard({ ...base, usdc_score: 72 });
    expect(screen.getByText(/Score: 72/)).toBeTruthy();
  });

  it("only shows the verified check for verified listings, not for featured ones", () => {
    const { rerender } = renderCard({ ...base, featured: true, verified: false });
    expect(screen.queryByLabelText("Verified")).toBeNull();
    rerender(<PartnerCard partner={{ ...base, featured: true, verified: true }} index={0} />);
    expect(screen.getByLabelText("Verified")).toBeTruthy();
  });
});
