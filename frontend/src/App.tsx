import "./App.css";
import Camera from "./components/Camera";

function App() {
  return (
    <main className="mirror-app">
      <header className="mirror-header">
        <div>
          <h1>AI Mirror</h1>
          <span>Beauty Intelligence</span>
        </div>
      </header>

      <section className="mirror-container">
        <Camera />
      </section>
    </main>
  );
}

export default App;