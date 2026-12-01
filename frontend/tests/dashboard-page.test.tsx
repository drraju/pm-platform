import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/(app)/dashboard/page";

const dashboardMocks = vi.hoisted(() => ({
  getAuthMe: vi.fn(),
  getDefaultDashboardPath: vi.fn(),
  replace: vi.fn(),
  storeAuthMe: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: dashboardMocks.replace }),
}));

vi.mock("@/features/auth", () => ({
  getAuthMe: dashboardMocks.getAuthMe,
  getDefaultDashboardPath: dashboardMocks.getDefaultDashboardPath,
  storeAuthMe: dashboardMocks.storeAuthMe,
}));

describe("Retired home address", () => {
  beforeEach(() => {
    dashboardMocks.getAuthMe.mockReset();
    dashboardMocks.getDefaultDashboardPath.mockReset();
    dashboardMocks.replace.mockReset();
    dashboardMocks.storeAuthMe.mockReset();
    dashboardMocks.getAuthMe.mockResolvedValue({
      permissions: [],
      roles: [],
      user: { id: "user-1" },
    });
  });

  it("opens the landing screen for the signed-in person", async () => {
    dashboardMocks.getDefaultDashboardPath.mockReturnValue("/programs");
    render(<DashboardPage />);

    expect(screen.getByText("Opening your workspace...")).toBeInTheDocument();
    await waitFor(() => {
      expect(dashboardMocks.replace).toHaveBeenCalledWith("/programs");
    });
  });

  it("opens Today when the old home address is still the landing path", async () => {
    dashboardMocks.getDefaultDashboardPath.mockReturnValue("/dashboard");
    render(<DashboardPage />);

    await waitFor(() => {
      expect(dashboardMocks.replace).toHaveBeenCalledWith("/today");
    });
  });
});
