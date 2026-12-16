import { describe, expect, it } from "vitest";
import { accountLabel, usernameEmail } from "@/lib/username-auth";

describe("Username sign-in", () => {
  it("maps pmccmedia to its username-only account", () => {
    expect(usernameEmail("pmccmedia")).toBe("pmccmedia@app.local");
  });
  it("maps mediateam1 to its separate username-only account", () => {
    expect(usernameEmail("mediateam1")).toBe("mediateam1@app.local");
  });
  it("normalizes username casing and whitespace", () => {
    expect(usernameEmail(" PMCCMEDIA ")).toBe("pmccmedia@app.local");
  });
  it("rejects email addresses as usernames", () => {
    expect(() => usernameEmail("operator@example.com")).toThrow();
  });
  it("returns the username without the synthetic email domain", () => {
    expect(accountLabel("mediateam1@app.local")).toBe("mediateam1");
  });
});