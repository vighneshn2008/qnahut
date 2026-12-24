/** Two players per table; the first has a hand on the buzzer. */
export const PLAYERS = [
  [
    { skin: '#C98A5E', hair: '#2B1A14', style: 'long' },
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'short' },
  ],
  [
    { skin: '#7A4A30', hair: '#1A1112', style: 'afro' },
    { skin: '#D9A27C', hair: '#2A1A15', style: 'bun' },
  ],
  [
    { skin: '#A86B43', hair: '#17110F', style: 'quiff' },
    { skin: '#F4CFB2', hair: '#B5562B', style: 'long' },
  ],
  [
    { skin: '#E8B48C', hair: '#3A2418', style: 'short', glasses: true },
    { skin: '#B87A50', hair: '#1C1210', style: 'long' },
  ],
  [
    { skin: '#F4CFB2', hair: '#E2B355', style: 'quiff' },
    { skin: '#8A5636', hair: '#17110F', style: 'spiky' },
  ],
  [
    { skin: '#C98A5E', hair: '#1E1413', style: 'quiff' },
    { skin: '#F0C3A0', hair: '#4A2C1E', style: 'afro' },
  ],
];

/** The players at the teams' tables: seven faces for each choice in team setup. */
export const CAST = {
  woman: [
    { skin: '#C98A5E', hair: '#2B1A14', style: 'long' },
    { skin: '#7A4A30', hair: '#1A1112', style: 'bun' },
    { skin: '#F4CFB2', hair: '#B5562B', style: 'long' },
    { skin: '#B87A50', hair: '#1C1210', style: 'afro' },
    { skin: '#E8B48C', hair: '#3A2418', style: 'bun', glasses: true },
    { skin: '#8A5636', hair: '#17110F', style: 'long' },
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'bun' },
  ],
  man: [
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'short' },
    { skin: '#A86B43', hair: '#17110F', style: 'quiff' },
    { skin: '#E8B48C', hair: '#3A2418', style: 'short', glasses: true },
    { skin: '#8A5636', hair: '#17110F', style: 'spiky' },
    { skin: '#C98A5E', hair: '#1E1413', style: 'quiff' },
    { skin: '#F4CFB2', hair: '#B5562B', style: 'spiky' },
    { skin: '#7A4A30', hair: '#1A1112', style: 'short' },
  ],
  unspecified: [
    { skin: '#D9A27C', hair: '#2A1A15', style: 'bob' },
    { skin: '#8A5636', hair: '#1A1112', style: 'cap' },
    { skin: '#F4CFB2', hair: '#4A2C1E', style: 'bob' },
    { skin: '#C98A5E', hair: '#2B1A14', style: 'cap' },
    { skin: '#7A4A30', hair: '#17110F', style: 'bob', glasses: true },
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'cap' },
    { skin: '#B87A50', hair: '#1C1210', style: 'bob' },
  ],
};
