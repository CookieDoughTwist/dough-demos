import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route, NavLink, Link, useLocation } from 'react-router-dom';

// 1. Automatically find all .jsx files in the jsx/ directory. Each is loaded only
// when it is opened, so a heavy one (three.js) costs the others nothing.
const demoFiles = import.meta.glob('./jsx/*.jsx');

// The children's games, in the order they are shown, each with its picture.
// Any demo that is not listed here is shown as a simulation.
const GAMES = {
  'cube-tower': '🧱',
  'mars-mission': '👩‍🚀',
  'giant-seesaw': '🐘',
  'silly-supper': '🍕',
  'scraped-knee': '🩹',
  'cruise-ship': '🚢',
  'mushroom-rocket': '🚀',
  'too-many-sheep': '🐑',
  'duck-lift': '🦆',
};

// 2. Transform them into an array of { name, label, component }
const demos = Object.keys(demoFiles).map((path) => {
  const name = path.match(/\.\/jsx\/(.*)\.jsx$/)[1];
  return {
    name,
    label: name.replaceAll('-', ' '),
    Component: lazy(demoFiles[path]),
    path: `/${name}`
  };
});

const games = Object.keys(GAMES).map(name => demos.find(d => d.name === name)).filter(Boolean);
const simulations = demos.filter(d => !(d.name in GAMES));

const shellCss = `
  html, body { margin: 0; background: #0b0f19; }
  .shell-header {
    padding: 12px 16px 10px; border-bottom: 1px solid #1e293b;
    font-family: 'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif;
  }
  .shell-title { color: #e2e8f0; text-decoration: none; font-size: 18px; font-weight: 600; }
  .shell-nav { display: flex; gap: 6px; margin-top: 10px; overflow-x: auto; scrollbar-width: none; }
  .shell-nav::-webkit-scrollbar { display: none; }
  .shell-nav a {
    flex: 0 0 auto; padding: 6px 12px; border-radius: 999px; font-size: 13px;
    color: #94a3b8; text-decoration: none; border: 1px solid #1e293b; background: #111827;
  }
  .shell-nav a.active { color: #e2e8f0; border-color: #3987e5; background: #1e3a5f; }
  .shell-home { padding: 4px 16px 32px; max-width: 960px; font-family: 'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif; }
  .shell-home h2 { margin: 24px 0 12px; color: #94a3b8; font-size: 15px; font-weight: 600; }
  .shell-row { display: grid; gap: 10px; }
  .shell-games { grid-template-columns: repeat(auto-fit, minmax(104px, 1fr)); }
  .shell-sims { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); }
  .shell-row a {
    border: 1px solid #1e293b; border-radius: 14px; background: #111827;
    color: #e2e8f0; text-decoration: none; text-align: center; font-size: 14px;
  }
  .shell-row a:hover, .shell-row a:focus-visible { border-color: #3987e5; background: #1e3a5f; }
  .shell-games a { padding: 16px 6px 14px; }
  .shell-sims a { padding: 14px 10px; }
  .shell-icon { display: block; margin-bottom: 8px; font-size: 44px; line-height: 1.15; }
`;

function Header() {
  const { pathname } = useLocation();
  return (
    <header className="shell-header">
      <Link to="/" className="shell-title">🍪 dough-demos</Link>
      {pathname !== '/' && (
        <nav className="shell-nav">
          {simulations.map(({ name, label, path }) => (
            <NavLink key={name} to={path}>{label}</NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}

function Home() {
  return (
    <main className="shell-home">
      <h2>Games</h2>
      <nav className="shell-row shell-games" aria-label="Games">
        {games.map(({ name, label, path }) => (
          <Link key={name} to={path}>
            <span className="shell-icon" aria-hidden="true">{GAMES[name]}</span>
            {label}
          </Link>
        ))}
      </nav>
      <h2>Simulations</h2>
      <nav className="shell-row shell-sims" aria-label="Simulations">
        {simulations.map(({ name, label, path }) => (
          <Link key={name} to={path}>{label}</Link>
        ))}
      </nav>
    </main>
  );
}

export default function App() {
  return (
    // HashRouter doesn't need "basename" because everything after # is local
    <HashRouter>
      <style>{shellCss}</style>
      <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        {demos.map(({ path, Component }) => (
          <Route key={path} path={path} element={<Suspense fallback={null}><Component /></Suspense>} />
        ))}
      </Routes>
    </HashRouter>
  );
}
