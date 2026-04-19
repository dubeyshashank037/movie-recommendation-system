import "./globals.css";

export const metadata = {
  title: "CineFlex",
  description: "Netflix-style movie dashboard"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
