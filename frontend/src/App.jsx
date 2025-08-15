import React from "react";
import Extensions from "./pages/Extensions";

export default function App() {
  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">Browser Extension Monitor</div>
        </div>
      </header>

      <main className="container">
        <Extensions />
      </main>
    </div>
  );
}
