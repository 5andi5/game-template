export type ToolId = 'hand' | 'food' | 'sponge' | 'towel' | 'brush';

export const TOOLS: { id: ToolId; icon: string; label: string; hint: string }[] = [
  { id: 'hand', icon: '✋', label: 'Glāstīt', hint: 'Paglāsti, lai samīļotu' },
  { id: 'food', icon: '🦴', label: 'Barot', hint: 'Pieskaries, lai iedotu kārumu' },
  { id: 'sponge', icon: '🧽', label: 'Mazgāt', hint: 'Noberz dubļus' },
  { id: 'towel', icon: '💨', label: 'Žāvēt', hint: 'Noslauki ziepju putas' },
  { id: 'brush', icon: '🪮', label: 'Ķemmēt', hint: 'Izķemmē sapinkas' },
];
