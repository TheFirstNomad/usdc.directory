import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PartnerCard from "./PartnerCard";
import type { Partner } from "@/lib/partners";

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
  render(
    <MemoryRouter>
      <PartnerCard partner={p} index={0} />
    </MemoryRouter>,
  );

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
    rerender(
      <MemoryRouter>
        <PartnerCard partner={{ ...base, featured: true, verified: true }} index={0} />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText("Verified")).toBeTruthy();
  });
});
