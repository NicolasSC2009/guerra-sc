// GUERRA SC: chaves do chat rapido (escritas para este projeto). O cliente
// da fase 2 ainda nao tem a tela de chat rapido; o esquema do motor exige a
// lista.
export const QUICK_CHAT_DATA: Record<
  string,
  { key: string; requiresPlayer: boolean }[]
> = {
  help: [
    { key: "troops", requiresPlayer: false },
    { key: "gold", requiresPlayer: false },
    { key: "help_defend", requiresPlayer: true },
  ],
  attack: [{ key: "attack", requiresPlayer: true }],
  defend: [{ key: "defend", requiresPlayer: true }],
  greet: [
    { key: "hello", requiresPlayer: false },
    { key: "thanks", requiresPlayer: false },
  ],
};
