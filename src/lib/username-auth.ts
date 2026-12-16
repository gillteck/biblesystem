const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,39}$/;

export function usernameEmail(value: string): string {
  const username = value.trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) {
    throw new Error("Enter a valid username.");
  }
  return `${username}@app.local`;
}

export function accountLabel(email?: string): string {
  return email?.endsWith("@app.local") ? email.slice(0, -10) : email ?? "";
}