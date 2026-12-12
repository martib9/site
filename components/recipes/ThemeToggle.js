import { useEffect } from 'react';

export default function useRecipeTheme() {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.colorScheme;
    root.style.colorScheme = 'light';
    root.dataset.recipeTheme = 'light';
    try { localStorage.removeItem('recipes_theme'); } catch {}
    return () => {
      root.style.colorScheme = previous;
      delete root.dataset.recipeTheme;
    };
  }, []);
}
