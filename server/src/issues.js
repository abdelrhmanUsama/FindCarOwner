// The predefined issues a person can report after scanning a car's QR code.
// To add one, add a line here: the scan page and the app both read this list.
// Never rename or reuse an existing `id`; saved alerts refer to it.
export const ISSUES = [
  { id: 'blocking', label: 'The car is blocking someone', urgent: false },
  { id: 'lights_on', label: 'The lights are on', urgent: false },
  { id: 'window_open', label: 'A window is open', urgent: false },
  { id: 'door_open', label: 'A door or the trunk is open', urgent: false },
  { id: 'flat_tire', label: 'A tire is flat', urgent: false },
  { id: 'leak', label: 'Something is leaking under the car', urgent: false },
  { id: 'alarm', label: 'The alarm keeps going off', urgent: false },
  { id: 'damage', label: 'The car was hit or damaged', urgent: true },
  { id: 'towing', label: 'The car is about to be towed', urgent: true },
  { id: 'occupant', label: 'A child or pet is alone inside', urgent: true },
  { id: 'fire', label: 'There is smoke or fire', urgent: true },
];

const byId = new Map(ISSUES.map((issue) => [issue.id, issue]));
export const findIssue = (id) => byId.get(id);
