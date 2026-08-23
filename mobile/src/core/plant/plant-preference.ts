import AsyncStorage from '@react-native-async-storage/async-storage';
const ACTIVE_PLANT_KEY='brickops.active-plant.v1';
export async function readActivePlantPreference():Promise<string|null>{ return AsyncStorage.getItem(ACTIVE_PLANT_KEY); }
export async function writeActivePlantPreference(plantId:string):Promise<void>{ await AsyncStorage.setItem(ACTIVE_PLANT_KEY,plantId); }
export async function clearActivePlantPreference():Promise<void>{ await AsyncStorage.removeItem(ACTIVE_PLANT_KEY); }
export function resolveActivePlantId(saved:string|null, allowed:string[], current:string|null):string|null{
  if(current&&allowed.includes(current)) return current;
  if(saved&&allowed.includes(saved)) return saved;
  return allowed[0]??null;
}
