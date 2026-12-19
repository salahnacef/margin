import "@fontsource-variable/archivo";
import "./style.css";
export const metadata = {
  title: "Margin — Study notebook",
  description:
    "Practice technical concepts with recall cards, visual boards and focused quizzes.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
