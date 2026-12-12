import {useEffect,useState} from 'react';
export default function useRecipeTheme(){
 const [theme,setTheme]=useState('system');
 useEffect(()=>{try{setTheme(localStorage.getItem('recipes_theme')||'system');}catch{}},[]);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  const update=()=>{document.documentElement.dataset.recipeTheme=theme==='system'?(media.matches?'dark':'light'):theme;};
  update();media.addEventListener('change',update);return()=>{media.removeEventListener('change',update);delete document.documentElement.dataset.recipeTheme;};
 },[theme]);
 return [theme, value => {
   if (!['system','light','dark'].includes(value)) return;
   setTheme(value);
   try { localStorage.setItem('recipes_theme', value); } catch {}
 }];
}
