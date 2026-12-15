import "./globals.css";

export const metadata = {
  title: "PICT-ITD viewer",
  description: "Polarity and coherence from recent daily prices.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
