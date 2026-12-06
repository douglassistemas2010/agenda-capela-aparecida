import React from "react";
import { Church, Sparkles, Users } from "lucide-react";

// Ícones das celebrações no mesmo traço do lucide (06/12/2026):
// Missa = cálice com a cruz; Celebração da Palavra = Bíblia com a cruz.
const base = (size, props) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  ...props,
});

export function Chalice({ size = 24, ...props }) {
  return (
    <svg {...base(size, props)}>
      <path d="M6 2h12v4a6 6 0 0 1-12 0V2z" />
      <path d="M12 3.5v4.5M10 5.3h4" />
      <path d="M12 12v6" />
      <path d="M8 22c0-2.2 1.8-4 4-4s4 1.8 4 4z" />
    </svg>
  );
}

export function Bible({ size = 24, ...props }) {
  return (
    <svg {...base(size, props)}>
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      <path d="M12 6v7M9.5 8.5h5" />
    </svg>
  );
}

export const celebrationIcon = (type) =>
  type === "Missa"
    ? Chalice
    : type === "Culto da Palavra"
      ? Bible
      : type === "Encontro"
        ? Users
        : type === "Celebração"
          ? Church
          : Sparkles;

export const celebrationTone = (type) =>
  type === "Missa" ? "mass" : type === "Culto da Palavra" || type === "Celebração" ? "word" : "event";
