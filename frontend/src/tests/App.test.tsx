import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LoginPage } from "../features/auth/AuthPages";
import { StatusBadge, EmptyState, ErrorBanner } from "../components/ui";
import { ToastProvider } from "../context/ToastContext";
import * as AuthContextModule from "../context/AuthContext";

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe("UI Primitives & Auth Validation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders status badges with readable labels", () => {
    render(<StatusBadge status="INTERVIEW_SCHEDULED" />);
    expect(screen.getByText("INTERVIEW SCHEDULED")).toBeInTheDocument();
  });

  it("renders empty and error states with retry handler", () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="Nothing here" description="No items found." />
        <ErrorBanner message="Network timeout" onRetry={onRetry} />
      </>
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Retry"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("validates login form inputs and invokes login", async () => {
    const loginMock = vi.fn().mockResolvedValue({
      id: "1",
      email: "recruiter@smartats.local",
      full_name: "Rohan",
      role_code: "RECRUITER",
    });
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: false,
      login: loginMock,
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    renderWithProviders(<LoginPage />);

    // Submit empty form -> displays validation errors
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });

    // Password visibility toggle button switches between password and text
    const passwordInput = screen.getByPlaceholderText("••••••••") as HTMLInputElement;
    expect(passwordInput.type).toBe("password");
    const toggleBtn = screen.getByRole("button", { name: /show password/i });
    fireEvent.click(toggleBtn);
    expect(passwordInput.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: /hide password/i }));
    expect(passwordInput.type).toBe("password");

    // Fill valid credentials -> calls login
    fireEvent.change(screen.getByPlaceholderText("you@company.com"), {
      target: { value: "recruiter@smartats.local" },
    });
    fireEvent.change(passwordInput, {
      target: { value: "Demo@12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith("recruiter@smartats.local", "Demo@12345");
    });
  });
});
