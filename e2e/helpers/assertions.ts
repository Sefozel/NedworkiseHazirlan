import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

const TECHNICAL_ERROR_PATTERNS = [
  /PrismaClientKnownRequestError/i,
  /Unhandled Runtime Error/i,
  /TypeError:/i,
  /ReferenceError:/i,
  /SyntaxError:/i,
  /ECONNREFUSED/i,
  /500 Internal Server Error/i,
];

export async function expectNoTechnicalErrorLeak(page: Page) {
  const body = await page.locator("body").innerText();
  for (const pattern of TECHNICAL_ERROR_PATTERNS) {
    expect(body).not.toMatch(pattern);
  }
}
