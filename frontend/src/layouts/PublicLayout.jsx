import Navbar from "../components/Navbar";

export default function PublicLayout({
  children,
}) {
  return (
    <div style={{ overflowX: "clip" }}>
      <Navbar />
      {children}
    </div>
  );
}