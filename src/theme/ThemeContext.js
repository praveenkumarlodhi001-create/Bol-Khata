import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Appearance } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createElement } from 'react'
import { colors as baseColors } from './colors'
import { palettes, buildColors } from './palettes'

const Ctx=createContext({mode:'light',setMode:()=>{},accent:'green',setAccent:()=>{},colors:baseColors})
export function ThemeProvider({children}) {
 const [mode,setModeState]=useState('system')
 const [systemMode,setSystemMode]=useState(Appearance.getColorScheme() === 'dark' ? 'dark' : 'light')
 const [accent,setAccentState]=useState('green')
 useEffect(()=>{Promise.all([AsyncStorage.getItem('vk_theme'),AsyncStorage.getItem('vk_accent')]).then(([m,a])=>{if(['dark','light','system'].includes(m))setModeState(m);if(palettes[a])setAccentState(a)}).catch(()=>{});const sub=Appearance.addChangeListener(({colorScheme})=>setSystemMode(colorScheme==='dark'?'dark':'light'));return()=>sub.remove()},[])
 const effectiveMode=mode==='system'?systemMode:mode
 const setMode=v=>{setModeState(v);AsyncStorage.setItem('vk_theme',v).catch(()=>{})}
 const setAccent=v=>{if(!palettes[v])return;setAccentState(v);AsyncStorage.setItem('vk_accent',v).catch(()=>{})}
 const colors=useMemo(()=>buildColors(baseColors,accent,effectiveMode),[effectiveMode,accent])
 const value=useMemo(()=>({mode,effectiveMode,setMode,accent,setAccent,colors}),[mode,effectiveMode,accent,colors])
 return createElement(Ctx.Provider,{value},children)
}
export const useTheme=()=>useContext(Ctx)
export function useThemedStyles(factory){const {colors}=useTheme();return {colors,styles:factory(colors)}}
