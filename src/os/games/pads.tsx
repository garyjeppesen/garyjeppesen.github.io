import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronsDown,
  Crosshair,
  Flame,
  RotateCw,
  Sparkles,
  Archive,
  RotateCcw,
  Zap,
} from 'lucide-react'
import type { PadButton, PadLayout } from './TouchControls'

const I = 20

const dpad = (opts: { hold?: boolean; repeat?: boolean } = {}): PadButton[] => [
  { key: 'ArrowUp', name: 'Up', label: <ArrowUp size={I} />, area: 'up', ...opts },
  { key: 'ArrowLeft', name: 'Left', label: <ArrowLeft size={I} />, area: 'left', ...opts },
  { key: 'ArrowRight', name: 'Right', label: <ArrowRight size={I} />, area: 'right', ...opts },
  { key: 'ArrowDown', name: 'Down', label: <ArrowDown size={I} />, area: 'down', ...opts },
]

/** On-screen controls per game. Missile Defender needs none: you tap the sky. */
export const PADS: Record<'tetris' | 'snake' | 'hopper' | 'pong' | 'asteroids' | 'invaders' | 'breakout', PadLayout> = {
  tetris: {
    groups: [
      {
        buttons: [
          { key: 'ArrowLeft', name: 'Move left', label: <ArrowLeft size={I} />, repeat: true },
          { key: 'ArrowDown', name: 'Soft drop', label: <ArrowDown size={I} />, repeat: true },
          { key: 'ArrowRight', name: 'Move right', label: <ArrowRight size={I} />, repeat: true },
        ],
      },
      {
        buttons: [
          { key: 'c', name: 'Hold piece', label: <Archive size={I} /> },
          { key: 'z', name: 'Rotate left', label: <RotateCcw size={I} /> },
          { key: 'ArrowUp', name: 'Rotate right', label: <RotateCw size={I} />, tone: 'primary' },
          { key: ' ', name: 'Hard drop', label: <ChevronsDown size={I} /> },
        ],
      },
    ],
  },
  snake: { groups: [{ dpad: true, buttons: dpad() }] },
  hopper: { groups: [{ dpad: true, buttons: dpad() }] },
  pong: {
    groups: [
      {
        buttons: [
          { key: 'ArrowUp', name: 'Paddle up', label: <ArrowUp size={I} />, hold: true, wide: true },
          { key: 'ArrowDown', name: 'Paddle down', label: <ArrowDown size={I} />, hold: true, wide: true },
        ],
      },
    ],
  },
  asteroids: {
    groups: [
      {
        buttons: [
          { key: 'ArrowLeft', name: 'Rotate left', label: <RotateCcw size={I} />, hold: true },
          { key: 'ArrowRight', name: 'Rotate right', label: <RotateCw size={I} />, hold: true },
        ],
      },
      {
        buttons: [
          { key: 'h', name: 'Hyperspace', label: <Sparkles size={I} /> },
          { key: 'ArrowUp', name: 'Thrust', label: <Flame size={I} />, hold: true },
          { key: ' ', name: 'Fire', label: <Zap size={I} />, tone: 'primary' },
        ],
      },
    ],
  },
  invaders: {
    groups: [
      {
        buttons: [
          { key: 'ArrowLeft', name: 'Move left', label: <ArrowLeft size={I} />, hold: true },
          { key: 'ArrowRight', name: 'Move right', label: <ArrowRight size={I} />, hold: true },
        ],
      },
      { buttons: [{ key: ' ', name: 'Fire', label: <Crosshair size={I} />, tone: 'primary', wide: true }] },
    ],
  },
  breakout: {
    groups: [
      {
        buttons: [
          { key: 'ArrowLeft', name: 'Paddle left', label: <ArrowLeft size={I} />, hold: true },
          { key: 'ArrowRight', name: 'Paddle right', label: <ArrowRight size={I} />, hold: true },
        ],
      },
      { buttons: [{ key: ' ', name: 'Launch / fire', label: <Zap size={I} />, tone: 'primary', wide: true }] },
    ],
  },
}
