export type MinesweeperThemeId = 'mines' | 'flowers';
export type HazardKind = 'mine' | 'flower';

export interface MinesweeperPalette {
  readonly surface: string;
  readonly bevelLight: string;
  readonly bevelDark: string;
  readonly borderDark: string;
  readonly gridLine: string;
  readonly revealedBg: string;
  readonly hiddenCheckerA: string;
  readonly hiddenCheckerB: string;
  readonly markTileBg: string;
  readonly ledBg: string;
  readonly ledOn: string;
  readonly ledOffA: string;
  readonly ledOffB: string;
  readonly smileyFace: string;
  readonly smileyOutline: string;
  readonly smileyBtnBg: string;
  readonly flagCloth: string;
  readonly flagPole: string;
  readonly questionMark: string;
  readonly hazardBody: string;
  readonly hazardAccent: string;
  readonly hazardHighlight: string;
  readonly hazardExplodedBg: string;
  readonly hazardExplodedBody: string;
  readonly hazardExplodedAccent: string;
  readonly wrongCross: string;
  readonly numbers: readonly [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
}

export interface MinesweeperTheme {
  readonly id: MinesweeperThemeId;
  readonly hazardKind: HazardKind;
  readonly color: MinesweeperPalette;
  readonly mono: MinesweeperPalette;
}

const MINES_COLOR: MinesweeperPalette = {
  surface: '#C0C0C0',
  bevelLight: '#FFFFFF',
  bevelDark: '#808080',
  borderDark: '#000000',
  gridLine: '#808080',
  revealedBg: '#C0C0C0',
  hiddenCheckerA: '#C0C0C0',
  hiddenCheckerB: '#C0C0C0',
  markTileBg: '#C0C0C0',
  ledBg: '#000000',
  ledOn: '#FF0000',
  ledOffA: '#800000',
  ledOffB: '#000000',
  smileyFace: '#FFFF00',
  smileyOutline: '#000000',
  smileyBtnBg: '#C0C0C0',
  flagCloth: '#FF0000',
  flagPole: '#000000',
  questionMark: '#000000',
  hazardBody: '#000000',
  hazardAccent: '#000000',
  hazardHighlight: '#FFFFFF',
  hazardExplodedBg: '#FF0000',
  hazardExplodedBody: '#000000',
  hazardExplodedAccent: '#000000',
  wrongCross: '#FF0000',
  numbers: [
    '#0000FF',
    '#008000',
    '#FF0000',
    '#000080',
    '#800000',
    '#008080',
    '#000000',
    '#808080',
  ],
};

const MINES_MONO: MinesweeperPalette = {
  surface: '#C0C0C0',
  bevelLight: '#FFFFFF',
  bevelDark: '#000000',
  borderDark: '#000000',
  gridLine: '#000000',
  revealedBg: '#FFFFFF',
  hiddenCheckerA: '#FFFFFF',
  hiddenCheckerB: '#000000',
  markTileBg: '#FFFFFF',
  ledBg: '#000000',
  ledOn: '#FFFFFF',
  ledOffA: '#000000',
  ledOffB: '#000000',
  smileyFace: '#FFFFFF',
  smileyOutline: '#000000',
  smileyBtnBg: '#FFFFFF',
  flagCloth: '#000000',
  flagPole: '#000000',
  questionMark: '#000000',
  hazardBody: '#000000',
  hazardAccent: '#000000',
  hazardHighlight: '#FFFFFF',
  hazardExplodedBg: '#000000',
  hazardExplodedBody: '#FFFFFF',
  hazardExplodedAccent: '#FFFFFF',
  wrongCross: '#000000',
  numbers: [
    '#000000',
    '#000000',
    '#000000',
    '#000000',
    '#000000',
    '#000000',
    '#000000',
    '#000000',
  ],
};

const FLOWERS_COLOR: MinesweeperPalette = {
  surface: '#D4D0C8',
  bevelLight: '#FFFFFF',
  bevelDark: '#708070',
  borderDark: '#000000',
  gridLine: '#889888',
  revealedBg: '#E4ECD8',
  hiddenCheckerA: '#B8D4A8',
  hiddenCheckerB: '#B8D4A8',
  markTileBg: '#B8D4A8',
  ledBg: '#102010',
  ledOn: '#FF5080',
  ledOffA: '#385038',
  ledOffB: '#102010',
  smileyFace: '#FFE040',
  smileyOutline: '#000000',
  smileyBtnBg: '#D4D0C8',
  flagCloth: '#FF4080',
  flagPole: '#1E5828',
  questionMark: '#1E4020',
  hazardBody: '#E83078',
  hazardAccent: '#FFE000',
  hazardHighlight: '#288838',
  hazardExplodedBg: '#FF5068',
  hazardExplodedBody: '#FFE8F0',
  hazardExplodedAccent: '#FFE000',
  wrongCross: '#C00000',
  numbers: [
    '#1050D0',
    '#187828',
    '#D02020',
    '#202080',
    '#802030',
    '#008070',
    '#202020',
    '#606860',
  ],
};

export const MINESWEEPER_THEMES: Readonly<
  Record<MinesweeperThemeId, MinesweeperTheme>
> = {
  mines: {
    id: 'mines',
    hazardKind: 'mine',
    color: MINES_COLOR,
    mono: MINES_MONO,
  },
  flowers: {
    id: 'flowers',
    hazardKind: 'flower',
    color: FLOWERS_COLOR,
    mono: MINES_MONO,
  },
};

export function resolvePalette(
  themeId: MinesweeperThemeId,
  colorEnabled: boolean,
): { readonly theme: MinesweeperTheme; readonly palette: MinesweeperPalette } {
  const theme = MINESWEEPER_THEMES[themeId];
  return {
    theme,
    palette: colorEnabled ? theme.color : theme.mono,
  };
}
