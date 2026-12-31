import { test, expect } from "@playwright/test";

test.describe("NEXORA Full-Stack End-to-End Journeys", () => {
  test("landing showcase displays candidate & recruiter features before login and links to jobs", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Your Career\. Your Network\./i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /What You Get on Both Sides of NEXORA/i })).toBeVisible();
    await page.getByRole("button", { name: /For Recruiters & Companies/i }).click();
    await expect(page.getByText(/10-Stage Visual Kanban Pipeline/i)).toBeVisible();
    await expect(page.getByText(/Senior Python \/ Django Backend Engineer/i).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("public job board loads seeded jobs and navigates to login", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/jobs");
    await expect(page.getByRole("heading", { name: /Explore Open Positions/i })).toBeVisible();
    await expect(page.getByText(/Senior Python \/ Django Backend Engineer/i)).toBeVisible();

    await page.getByRole("link", { name: /Sign In/i }).click();
    await expect(page.getByRole("heading", { name: /Sign in to NEXORA/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("recruiter login navigates Recruiter Studio, Jobs, and 10-stage Kanban Pipeline", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/login");
    await page.getByPlaceholder("you@company.com").fill("recruiter@smartats.local");
    await page.getByPlaceholder("••••••••").fill("Demo@12345");
    await page.getByRole("button", { name: /Sign In/i }).click();

    await expect(page.getByRole("heading", { name: /Recruitment Dashboard/i })).toBeVisible();
    await page.getByRole("link", { name: "Manage Jobs", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Job Vacancies/i })).toBeVisible();
    await page.getByRole("link", { name: "Hiring Pipeline", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Visual Hiring Pipeline/i })).toBeVisible();
    await expect(page.getByText("Resume Review")).toBeVisible();
    await page.getByRole("link", { name: "SmartMatch Talent", exact: true }).click();
    await expect(page.getByRole("heading", { name: /AI-Recommended Candidates for Your Jobs/i })).toBeVisible();
    await page.getByRole("link", { name: "Recruiter Studio", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Community Feed & Share Hiring Update/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("member login lands on Dashboard first and explores Network, Discover, Messages, Career AI, and Launchpad", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/login");
    await page.getByPlaceholder("you@company.com").fill("candidate@smartats.local");
    await page.getByPlaceholder("••••••••").fill("Demo@12345");
    await page.getByRole("button", { name: /Sign In/i }).click();

    await expect(page).toHaveURL(/\/candidate\/dashboard/);
    await expect(page.getByRole("heading", { name: /NEXORA Updates & Share a Post/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Posts by Others Only/i })).toBeVisible();
    await page.getByRole("link", { name: "Network", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Professional Network/i })).toBeVisible();
    await page.getByRole("link", { name: "Discover", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Discover NEXORA/i })).toBeVisible();
    await page.getByRole("link", { name: "Messages", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Messages/i })).toBeVisible();
    await page.getByRole("link", { name: "Career AI", exact: true }).click();
    await expect(page.getByRole("heading", { name: /NEXORA Career AI Studio/i })).toBeVisible();
    await page.getByPlaceholder(/Ask Career AI/i).fill("what are the concepts are there in NLP");
    await page.getByRole("button", { name: "Ask AI", exact: true }).click();
    await expect(page.getByText(/Core Concepts in Natural Language Processing/i)).toBeVisible();
    await page.getByRole("link", { name: "Brain Games", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Play, Compete & Climb the Leaderboard/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Global Leaderboard/i })).toBeVisible();
    await page.getByRole("link", { name: "Fresher Launchpad", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Launch Your Engineering Career/i })).toBeVisible();
    await page.getByRole("link", { name: "SmartMatch AI", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Your AI Career & Job Recommendations/i })).toBeVisible();
    await expect(page.getByText(/Senior Python \/ Django Backend Engineer/i)).toBeVisible();
    await page.getByRole("link", { name: "Career Passport", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Create a Post \(Photo, Video, Document, Poll, Job, or Project\)/i })).toBeVisible();
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page.getByRole("heading", { name: /NEXORA Updates & Share a Post/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("company admin opens Admin Console and sees organization team, policies, and audit trail", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/login");
    await page.getByPlaceholder("you@company.com").fill("companyadmin@smartats.local");
    await page.getByPlaceholder("••••••••").fill("Demo@12345");
    await page.getByRole("button", { name: /Sign In/i }).click();

    await expect(page.getByRole("heading", { name: /Recruitment Dashboard/i })).toBeVisible();
    await page.getByRole("link", { name: "Admin Console", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Company Administration Overview/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Organization Team & Access Control/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Hiring Policy & AI Configuration/i })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
