// Sends through Expo's push service, which forwards to Google and Apple.
// Returns the tokens that are no longer registered so the caller can drop them.
export async function sendPush(tokens, { title, body, data }) {
  if (tokens.length === 0) return [];
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(
      tokens.map((to) => ({
        to, title, body, data, sound: 'default', priority: 'high', channelId: 'alerts',
      })),
    ),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Expo push service answered ${response.status}`);
  const { data: tickets = [] } = await response.json();
  const dead = [];
  tickets.forEach((ticket, i) => {
    if (ticket.status !== 'error') return;
    if (ticket.details?.error === 'DeviceNotRegistered') dead.push(tokens[i]);
    else console.error('Push rejected:', ticket.message);
  });
  return dead;
}
