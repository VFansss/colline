import type { Rank, Suit } from '../solitaire';

export type CardSlotKind = 'face' | 'back';

export type CardFrameMode = 'framed' | 'full';

export interface CardCropTransform {
  readonly zoom: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export interface CardSlotDescriptor {
  readonly id: number;
  readonly kind: CardSlotKind;
  readonly suit?: Suit;
  readonly rank?: Rank;
  readonly col: number;
  readonly row: number;
}

export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface SourceCropRect {
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
}

export type ByorFileKind = 'pe' | 'image' | 'unknown';

export interface CardSlotStyle<TSource = unknown> {
  readonly source: TSource;
  readonly mode: CardFrameMode;
  readonly crop: CardCropTransform;
}

export interface CopiedCardStyle<TSource = unknown>
  extends CardSlotStyle<TSource> {
  readonly sourceSlotId: number;
}
