import { ISSUES } from './issues.js';

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function layout(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #f3f4f1; color: #1b1d1a; font: 17px/1.45 system-ui, sans-serif; }
  main { max-width: 30rem; margin: 0 auto; padding: 28px 20px 40px; }
  h1 { font-size: 1.6rem; line-height: 1.2; margin: 0 0 6px; }
  p { margin: 0 0 20px; color: #51564e; }
  .car { display: flex; justify-content: space-between; align-items: center; gap: 12px;
    padding: 14px 16px; margin: 20px 0; background: #1b1d1a; color: #fff; border-radius: 12px; }
  .plate { background: #ffc629; color: #1b1d1a; font-weight: 700; letter-spacing: .06em;
    padding: 4px 10px; border-radius: 6px; white-space: nowrap; }
  fieldset { border: 0; padding: 0; margin: 0; }
  legend { font-weight: 650; padding: 0; margin-bottom: 10px; }
  label { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 10px 14px;
    margin-bottom: 8px; background: #fff; border: 2px solid #dcdfd8; border-radius: 10px; cursor: pointer; }
  label:has(:checked) { border-color: #1b1d1a; background: #fff6da; }
  label:focus-within { outline: 3px solid #2f6fed; outline-offset: 2px; }
  input { width: 20px; height: 20px; margin: 0; accent-color: #1b1d1a; flex: none; }
  button { width: 100%; min-height: 56px; margin-top: 12px; border: 0; border-radius: 10px;
    background: #ffc629; color: #1b1d1a; font: inherit; font-weight: 700; cursor: pointer; }
  button:focus-visible { outline: 3px solid #2f6fed; outline-offset: 2px; }
  h2 { font-size: 1.15rem; margin: 28px 0 10px; }
  ol { margin: 0 0 20px; padding-left: 1.4rem; }
  li { margin-bottom: 8px; }
  .button { display: flex; align-items: center; justify-content: center; min-height: 52px; margin-bottom: 10px;
    padding: 10px 16px; border: 2px solid #1b1d1a; border-radius: 10px; background: #fff; color: #1b1d1a;
    font-weight: 700; text-decoration: none; }
  .button.main { background: #ffc629; border-color: #ffc629; }
  .button:focus-visible { outline: 3px solid #2f6fed; outline-offset: 2px; }
  small { display: block; margin-top: 16px; color: #51564e; }
</style>
</head>
<body><main>${body}</main></body>
</html>`;
}

/** @param androidAppUrl where to get the Android app; empty until there is one */
export const homePage = (androidAppUrl) =>
  layout(
    'Find The Car Owner',
    `<h1>Find The Car Owner</h1>
    <p>Let people tell you when something is wrong with your parked car, without sharing your phone number.</p>
    <a class="button main" href="/app/sign-in">Create account</a>
    <a class="button" href="/app/sign-in?mode=existing">Sign in</a>
    ${androidAppUrl ? `<a class="button" href="${escapeHtml(androidAppUrl)}">Get the Android app</a>` : '<small>Android app coming soon.</small>'}
    <h2>How it works</h2>
    <ol>
      <li>The owner adds their car and prints its QR code.</li>
      <li>Anyone who notices a problem scans the code and picks what is wrong.</li>
      <li>The owner gets an alert.</li>
    </ol>
    <h2>Private for everyone</h2>
    <p>The person scanning needs no app and no account. They never see the owner’s name, phone number or email.</p>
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
      <button>Notify owner</button>
    </form>
    <small>If someone is in danger, call emergency services first. The owner may not see this right away.</small>`,
  );
}

export const messagePage = (title, text) =>
  layout(title, `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p>`);
