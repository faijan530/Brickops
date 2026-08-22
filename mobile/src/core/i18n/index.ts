import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LOCALE,type SupportedLocale } from './locale-registry';
import { TRANSLATIONS } from './resources';
import { MODULE_TRANSLATIONS } from './module-resources';
import { AND03_TRANSLATIONS } from './and03-resources';
import { writeStoredLocalePreference } from './locale-storage';

let initialization:Promise<void>|null=null;
type Tree=Record<string,unknown>;
function mergeSections(...parts:Tree[]):Tree{
  const result:Tree={};
  for(const part of parts){for(const [section,value] of Object.entries(part)){const existing=result[section];if(value&&typeof value==='object'&&!Array.isArray(value)&&existing&&typeof existing==='object'&&!Array.isArray(existing)){result[section]={...(existing as Tree),...(value as Tree)};}else result[section]=value;}}
  return result;
}
function combinedResources(){return Object.fromEntries(Object.entries(TRANSLATIONS).map(([code,base])=>[code,{translation:mergeSections(base as unknown as Tree,(MODULE_TRANSLATIONS[code as keyof typeof MODULE_TRANSLATIONS]??{}) as unknown as Tree,(AND03_TRANSLATIONS[code as keyof typeof AND03_TRANSLATIONS]??{}) as unknown as Tree)}]));}
export function initializeI18n(locale:SupportedLocale):Promise<void>{if(i18n.isInitialized)return i18n.changeLanguage(locale).then(()=>undefined);if(!initialization)initialization=i18n.use(initReactI18next).init({resources:combinedResources(),lng:locale,fallbackLng:DEFAULT_LOCALE,supportedLngs:Object.keys(TRANSLATIONS),load:'currentOnly',interpolation:{escapeValue:false},returnNull:false}).then(()=>undefined).catch(e=>{initialization=null;throw e;});return initialization;}
export async function changeAppLocale(locale:SupportedLocale){const systemLanguageTag=getLocales()[0]?.languageTag??null;await writeStoredLocalePreference(locale,systemLanguageTag);if(!i18n.isInitialized)await initializeI18n(locale);else await i18n.changeLanguage(locale);}
export {i18n}; export * from './locale-registry'; export * from './formatters';
