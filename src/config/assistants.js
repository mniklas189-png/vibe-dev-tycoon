// The only place where the assistants' names appear.
// Fictional names for the public version. The ids are stored in saves: leave them alone.
export const ASSISTANTS = {
  careful: { id: 'careful', name: 'Clode', buildSpeed: 1, risk: 0.85 },
  fast: { id: 'fast', name: 'Chatjibbity', buildSpeed: 1.5, risk: 1.15 },
};
export const ASSISTANT_IDS = Object.keys(ASSISTANTS);
