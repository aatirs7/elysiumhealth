/**
 * Next requires a root layout even when the app only serves API routes.
 * Nothing renders it in practice.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
