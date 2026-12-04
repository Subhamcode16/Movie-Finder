import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatGenreList(genres: string): string[] {
  if (!genres) return [];
  return genres
    .split(/[;,]/)
    .map((g) => g.trim())
    .filter(Boolean);
}
