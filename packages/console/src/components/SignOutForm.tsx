import type { ReactNode } from "react";

// Signing out, around the button that does it. A plain form post: the service
// ends the session server side and sends the browser to its sign-in page,
// which returns here (next) rather than to the API's own pages.
export function SignOutForm({ children }: { children: ReactNode }) {
  return (
    <form method="post" action="/api/v1/logout">
      <input type="hidden" name="next" value="/" />
      {children}
    </form>
  );
}
