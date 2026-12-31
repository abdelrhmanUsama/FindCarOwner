import { findIssue, ISSUES } from './issues.js';

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Shared palette and components. Keep in step with app/src/ui.tsx.
// Rich glass + gradient design: floating color blobs behind everything,
// Plus Jakarta Sans display font, backdrop-blur cards, shine button on hover,
// staggered fade-up entrance for every top-level child of <main>.
const SHARED_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

  :root {
    --bg: #FFF4EC;
    --surface: #ffffff;
    --surface-glass: rgba(255, 255, 255, 0.85);
    --surface-dark: rgba(255, 255, 255, 0.55);
    --ink: #0F1226;
    --ink-soft: #2A2E4A;
    --muted: #5A5F6E;
    --line: rgba(15, 18, 38, 0.1);
    --primary: #FF5A3D;
    --primary-dark: #E63E1E;
    --primary-soft: #FFE1D6;
    --accent: #10E0B5;
    --accent-dark: #0EA78A;
    --purple: #8B5CF6;
    --purple-dark: #6D28D9;
    --pink: #FFB1C8;
    --plate: #FFC629;
    --danger: #E63946;
    --danger-soft: #FDE2E4;
    --radius: 16px;
    --radius-lg: 24px;
    --shadow-sm: 0 2px 10px rgba(15, 18, 38, 0.06);
    --shadow-md: 0 10px 30px rgba(15, 18, 38, 0.12);
    --shadow-lg: 0 24px 56px rgba(15, 18, 38, 0.2);
    --shadow-primary: 0 10px 30px rgba(255, 90, 61, 0.4);
    --shadow-primary-hover: 0 16px 42px rgba(255, 90, 61, 0.55);
  }

  * { box-sizing: border-box; }

  html, body { min-height: 100%; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font: 16px/1.55 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    overflow-x: hidden;
    min-height: 100vh;
  }

  /* Four floating color blobs that drift behind the content. */
  .bg-blobs {
    position: fixed; inset: 0; pointer-events: none; z-index: -1; overflow: hidden;
  }
  .bg-blobs .blob {
    position: absolute; border-radius: 50%; filter: blur(90px); opacity: 1;
    will-change: transform;
    animation: float 22s ease-in-out infinite;
  }
  .blob-coral { top: -140px; left: -140px; width: 480px; height: 480px; background: radial-gradient(circle, rgba(255, 90, 61, 0.65), transparent 70%); }
  .blob-pink { top: 35%; right: -160px; width: 520px; height: 520px; background: radial-gradient(circle, rgba(255, 177, 200, 0.7), transparent 70%); animation-delay: -7s; animation-duration: 25s; }
  .blob-teal { bottom: -140px; left: -80px; width: 460px; height: 460px; background: radial-gradient(circle, rgba(16, 224, 181, 0.6), transparent 70%); animation-delay: -14s; animation-duration: 23s; }
  .blob-purple { top: 60%; right: 10%; width: 360px; height: 360px; background: radial-gradient(circle, rgba(139, 92, 246, 0.45), transparent 70%); animation-delay: -4s; animation-duration: 28s; }

  /* Fine-grain noise overlay for texture (no network: inline SVG data URL). */
  .bg-noise {
    position: fixed; inset: 0; pointer-events: none; z-index: 0;
    opacity: 0.05; mix-blend-mode: multiply;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.9 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>");
  }

  @keyframes float {
    0%, 100% { transform: translate(0, 0) scale(1); }
    33% { transform: translate(60px, -80px) scale(1.12); }
    66% { transform: translate(-70px, 50px) scale(.92); }
  }

  main {
    position: relative; z-index: 1;
    max-width: 34rem; margin: 0 auto;
    padding: 40px 20px 60px;
  }

  /* Each direct child fades up with a small stagger when the page loads. */
  main > * { animation: fadeUp .7s cubic-bezier(.22, .61, .36, 1) backwards; }
  main > *:nth-child(1) { animation-delay: .05s; }
  main > *:nth-child(2) { animation-delay: .12s; }
  main > *:nth-child(3) { animation-delay: .19s; }
  main > *:nth-child(4) { animation-delay: .26s; }
  main > *:nth-child(5) { animation-delay: .33s; }
  main > *:nth-child(6) { animation-delay: .40s; }
  main > *:nth-child(7) { animation-delay: .47s; }
  main > *:nth-child(8) { animation-delay: .54s; }
  main > *:nth-child(9) { animation-delay: .61s; }
  main > *:nth-child(n+10) { animation-delay: .68s; }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(24px); }
    to { opacity: 1; transform: translateY(0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .bg-blobs .blob, main > *, .hero-emoji { animation: none !important; }
  }

  h1 {
    font-size: 2.6rem; line-height: 1.05; margin: 0 0 14px;
    letter-spacing: -0.03em; font-weight: 800;
    background: linear-gradient(135deg, var(--ink) 0%, var(--primary) 100%);
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  }
  h2 {
    font-size: 1.35rem; margin: 40px 0 18px; font-weight: 700;
    letter-spacing: -0.015em; color: var(--ink);
  }
  p { margin: 0 0 20px; color: var(--muted); font-size: 1.02rem; line-height: 1.55; }
  small {
    display: block; margin-top: 18px; color: var(--muted);
    font-size: .88rem; text-align: center; font-weight: 500;
  }

  /* Hero: big colorful glass panel with floating emoji */
  .hero {
    position: relative; overflow: hidden;
    padding: 44px 32px 40px; margin-bottom: 32px;
    border-radius: 32px;
    background: linear-gradient(135deg, #FFE1D6 0%, #FFB1C8 55%, #CBFBEE 100%);
    box-shadow: var(--shadow-lg);
  }
  .hero::before {
    content: ''; position: absolute; inset: 0;
    background:
      radial-gradient(circle at 15% 20%, rgba(255, 255, 255, 0.7), transparent 50%),
      radial-gradient(circle at 85% 85%, rgba(255, 255, 255, 0.4), transparent 55%);
    pointer-events: none;
  }
  .hero > * { position: relative; }
  .hero h1 {
    background: none; -webkit-text-fill-color: var(--ink); color: var(--ink);
    margin-bottom: 12px; font-size: 2.4rem;
  }
  .hero p {
    color: var(--ink); opacity: .78; margin-bottom: 0;
    font-weight: 500; font-size: 1.05rem;
  }
  .hero-emoji {
    font-size: 3.2rem; display: inline-block; margin-bottom: 10px;
    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.18));
    animation: wave 3s ease-in-out infinite;
    transform-origin: 70% 90%;
  }
  @keyframes wave {
    0%, 100% { transform: rotate(-6deg) translateY(0); }
    50% { transform: rotate(6deg) translateY(-4px); }
  }

  /* Primary action button: strong gradient, shine sweep on hover, lift on hover */
  button, .button.main {
    position: relative; isolation: isolate;
    width: 100%; min-height: 60px; border: 0; padding: 14px 20px;
    border-radius: var(--radius);
    background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
    color: #fff; font: inherit; font-weight: 700; font-size: 1.05rem;
    letter-spacing: 0.01em;
    cursor: pointer; text-decoration: none;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 12px;
    box-shadow: var(--shadow-primary);
    transition: transform .25s cubic-bezier(.22, .61, .36, 1), box-shadow .3s;
    overflow: hidden;
  }
  button::before, .button.main::before {
    content: ''; position: absolute; inset: 0; z-index: -1;
    background: linear-gradient(120deg, transparent 25%, rgba(255, 255, 255, 0.45) 50%, transparent 75%);
    transform: translateX(-120%);
    transition: transform .9s cubic-bezier(.22, .61, .36, 1);
  }
  button:hover, .button.main:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-primary-hover);
  }
  button:hover::before, .button.main:hover::before { transform: translateX(120%); }
  button:active, .button.main:active { transform: translateY(0) scale(.98); }
  button:focus-visible, .button.main:focus-visible { outline: 3px solid var(--primary); outline-offset: 3px; }

  /* Secondary button: glass white */
  .button {
    display: flex; align-items: center; justify-content: center;
    min-height: 60px; margin-bottom: 12px; padding: 14px 20px;
    border: 1.5px solid var(--line); border-radius: var(--radius);
    background: var(--surface-glass);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    color: var(--ink); font-weight: 700; font-size: 1.05rem; text-decoration: none;
    box-shadow: var(--shadow-sm);
    transition: transform .25s, box-shadow .3s, border-color .25s;
  }
  .button:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-md);
    border-color: var(--primary);
  }
  .button:active { transform: translateY(0) scale(.98); }
  .button:focus-visible { outline: 3px solid var(--primary); outline-offset: 3px; }

  /* Scan page: dark gradient car header with the yellow plate */
  .car {
    display: flex; justify-content: space-between; align-items: center; gap: 14px;
    padding: 24px 26px; margin: 24px 0;
    background: linear-gradient(135deg, #0F1226 0%, #2A2E4A 100%);
    color: #fff; border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    font-weight: 600; font-size: 1.1rem;
    position: relative; overflow: hidden;
  }
  .car::before {
    content: ''; position: absolute; top: -40px; right: -40px;
    width: 180px; height: 180px; border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 90, 61, 0.35), transparent 70%);
    pointer-events: none;
  }
  .car > * { position: relative; }
  .plate {
    background: var(--plate); color: #000;
    font-weight: 800; letter-spacing: .08em;
    padding: 8px 14px; border: 2px solid #000; border-radius: 8px; white-space: nowrap;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.3);
  }

  /* Issue cards: glass, lift and slide on hover, strong selected state */
  fieldset { border: 0; padding: 0; margin: 0 0 20px; }
  legend { font-weight: 700; padding: 0; margin-bottom: 14px; font-size: 1.1rem; }
  label {
    display: flex; align-items: center; gap: 14px; min-height: 62px; padding: 14px 18px;
    margin-bottom: 10px;
    background: var(--surface-glass);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    border: 1.5px solid var(--line); border-radius: var(--radius);
    cursor: pointer; font-weight: 500;
    box-shadow: var(--shadow-sm);
    transition: all .25s cubic-bezier(.22, .61, .36, 1);
  }
  label:hover {
    border-color: var(--primary);
    transform: translateX(4px);
    box-shadow: var(--shadow-md);
  }
  label:has(:checked) {
    border-color: var(--primary);
    background: linear-gradient(135deg, var(--primary-soft), rgba(255, 177, 200, 0.4));
    box-shadow: var(--shadow-md);
    transform: translateX(4px);
  }
  label:focus-within { outline: 3px solid var(--primary); outline-offset: 2px; }
  input[type=radio] { width: 22px; height: 22px; margin: 0; accent-color: var(--primary); flex: none; }

  /* Numbered steps */
  ol.steps { margin: 0 0 20px; padding: 0; list-style: none; counter-reset: step; }
  ol.steps li {
    position: relative; padding: 22px 20px 22px 76px; margin-bottom: 12px;
    background: var(--surface-glass);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    border: 1px solid var(--line); border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    counter-increment: step; font-weight: 500;
    transition: transform .25s, box-shadow .3s;
  }
  ol.steps li:hover {
    transform: translateX(4px);
    box-shadow: var(--shadow-md);
  }
  ol.steps li::before {
    content: counter(step);
    position: absolute; left: 18px; top: 50%; transform: translateY(-50%);
    width: 42px; height: 42px;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, var(--primary), var(--primary-dark));
    color: #fff; border-radius: 50%; font-weight: 800; font-size: 1.1rem;
    box-shadow: var(--shadow-primary);
  }

  /* Admin items: glass cards that lift on hover */
  .item {
    padding: 20px; margin-bottom: 12px;
    background: var(--surface-glass);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg); overflow-wrap: anywhere;
    box-shadow: var(--shadow-sm);
    transition: transform .25s, box-shadow .3s;
  }
  .item:hover { transform: translateY(-3px); box-shadow: var(--shadow-md); }
  .item strong { font-size: 1.05rem; display: block; margin-bottom: 6px; color: var(--ink); }
  .item small { margin-top: 4px; text-align: left; font-size: .9rem; line-height: 1.5; }

  input[type=search] {
    width: 100%; height: 60px; padding: 0 20px; margin-bottom: 12px;
    border: 1.5px solid var(--line); border-radius: var(--radius);
    font: inherit; font-size: 1rem; color: var(--ink);
    background: var(--surface-glass);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    transition: border-color .25s, box-shadow .25s;
  }
  input[type=search]:focus {
    outline: none; border-color: var(--primary);
    box-shadow: 0 0 0 4px rgba(255, 90, 61, 0.18);
  }

  /* Admin stats: colorful gradient numbers, a soft glow in the corner */
  .stats { display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
  .stat {
    position: relative; overflow: hidden;
    flex: 1; min-width: 100px; padding: 22px 16px;
    border-radius: var(--radius-lg);
    background: var(--surface-glass);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    border: 1px solid var(--line);
    box-shadow: var(--shadow-sm);
    text-align: center;
    transition: transform .25s, box-shadow .3s;
  }
  .stat::before {
    content: ''; position: absolute; top: -50px; right: -50px;
    width: 120px; height: 120px; border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 90, 61, 0.3), transparent 70%);
  }
  .stat:nth-child(2)::before { background: radial-gradient(circle, rgba(16, 224, 181, 0.3), transparent 70%); }
  .stat:nth-child(3)::before { background: radial-gradient(circle, rgba(139, 92, 246, 0.3), transparent 70%); }
  .stat:hover { transform: translateY(-3px); box-shadow: var(--shadow-md); }
  .stat-number {
    font-size: 2rem; font-weight: 800; display: block;
    background: linear-gradient(135deg, var(--primary), var(--primary-dark));
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
    line-height: 1.1;
  }
  .stat:nth-child(2) .stat-number {
    background: linear-gradient(135deg, var(--accent), var(--accent-dark));
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  }
  .stat:nth-child(3) .stat-number {
    background: linear-gradient(135deg, var(--purple), var(--purple-dark));
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  }
  .stat-label {
    font-size: .76rem; color: var(--muted);
    text-transform: uppercase; letter-spacing: .1em;
    margin-top: 4px; font-weight: 700;
  }
`;

function layout(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style>${SHARED_CSS}</style>
</head>
<body><div class="bg-blobs" aria-hidden="true"><div class="blob blob-coral"></div><div class="blob blob-pink"></div><div class="blob blob-teal"></div><div class="blob blob-purple"></div></div><div class="bg-noise" aria-hidden="true"></div><main>${body}</main></body>
</html>`;
}

/** @param androidAppUrl where to get the Android app; empty until there is one */
export const homePage = (androidAppUrl) =>
  layout(
    'Find The Car Owner',
    `<div class="hero">
      <span class="hero-emoji">🚗</span>
      <h1>Find The Car Owner</h1>
      <p>Let people tell you when something is wrong with your parked car, without sharing your phone number or address.</p>
    </div>
    <a class="button main" href="/app/sign-in"><span>Create account</span></a>
    <a class="button" href="/app/sign-in?mode=existing"><span>Sign in</span></a>
    ${androidAppUrl ? `<a class="button" href="${escapeHtml(androidAppUrl)}"><span>Get the Android app</span></a>` : '<small>Android app coming soon.</small>'}
    <h2>How it works</h2>
    <ol class="steps">
      <li>The owner adds their car and prints its QR code.</li>
      <li>Anyone who notices a problem scans the code and picks what is wrong.</li>
      <li>The owner gets an alert.</li>
    </ol>
    <h2>Private for everyone</h2>
    <p>The person scanning needs no app and no account. They never see the owner’s name, phone number, address or email.</p>
    <h2>Want to report a problem?</h2>
    <p>Scan the QR code on the car with your phone’s camera.</p>`,
  );

export function scanPage(car) {
  const options = ISSUES.map(
    (issue) =>
      `<label><input type="radio" name="issue" value="${issue.id}" required>${escapeHtml(issue.label)}</label>`,
  ).join('');
  return layout(
    'Notify the car owner',
    `<h1>Notify the owner of this car</h1>
    <p>Check that this is the car in front of you.</p>
    <div class="car"><span>${escapeHtml(`${car.color} ${car.make} ${car.model}`)}</span>
    <span class="plate">${escapeHtml(car.plate)}</span></div>
    <form method="post">
      <fieldset><legend>What is wrong?</legend>${options}</fieldset>
      <button><span>Notify owner</span></button>
    </form>
    <small>If someone is in danger, call emergency services first. The owner may not see this right away.</small>`,
  );
}

const formatTime = (time) =>
  new Date(time).toLocaleString('en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' });

/** Private: this page shows owners' personal details. Only admin.js may use it. */
export function adminPage({ search, totals, owners, alerts, maxOwners }) {
  const ownerItems = owners.map(
    (owner) => `<div class="item"><strong>${escapeHtml(owner.name)}</strong>
      <small>${escapeHtml(owner.phone)}<br>${escapeHtml(owner.email)}<br>${escapeHtml(owner.address || 'No address')}<br>Joined ${formatTime(owner.createdAt)}</small>
      ${owner.cars.map((car) => `<small>${escapeHtml(`${car.color} ${car.make} ${car.model}, ${car.plate}`)} (alerts: ${car.alertCount})</small>`).join('') || '<small>No cars yet</small>'}</div>`,
  );
  const alertItems = alerts.map(
    (alert) => `<div class="item"><strong>${escapeHtml(findIssue(alert.issue)?.label ?? alert.issue)}</strong>
      <small>${escapeHtml(`${alert.make} ${alert.model}, ${alert.plate}`)}<br>${formatTime(alert.createdAt)}, ${alert.seenAt ? 'seen' : 'not seen yet'}</small></div>`,
  );
  return layout(
    'Admin',
    `<h1>Admin</h1>
    <div class="stats">
      <div class="stat"><span class="stat-number">${totals.owners}</span><div class="stat-label">Owners</div></div>
      <div class="stat"><span class="stat-number">${totals.cars}</span><div class="stat-label">Cars</div></div>
      <div class="stat"><span class="stat-number">${totals.alerts}</span><div class="stat-label">Alerts</div></div>
    </div>
    <p>Times are Cairo time.</p>
    <form><input type="search" name="q" value="${escapeHtml(search)}" aria-label="Search owners" placeholder="Name, email, phone, address or plate">
    <button><span>Search owners</span></button></form>
    <h2>${search ? 'Owners found' : 'Newest owners'}</h2>
    ${ownerItems.join('') || '<p>No owners to show.</p>'}
    ${owners.length === maxOwners ? `<p>Only the newest ${maxOwners} are shown. Search to find others.</p>` : ''}
    ${search ? '<a class="button" href="/admin"><span>Show everyone</span></a>' : `<h2>Latest alerts</h2>${alertItems.join('') || '<p>No alerts yet.</p>'}`}`,
  );
}

export const messagePage = (title, text) =>
  layout(title, `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p>`);
