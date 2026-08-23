import { useEffect,useState } from 'react';
import * as Crypto from 'expo-crypto';
import { StyleSheet,Text } from 'react-native';
import { router } from 'expo-router';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { readReadCache,writeReadCache,type CachedRead } from '@/core/storage/read-cache';
import { enqueueOutbox } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { TextField } from '@/design-system/components/TextField';
import { OptionChips } from '@/design-system/components/OptionChips';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { colors } from '@/design-system/tokens';
import { expensesApi,type CashierOption,type ExpenseSync,type PaymentMethod } from './api';
const NONE='__NONE__';type Source='OTHER'|'CASHIER';

export function ExpenseFormScreen(){
  const {t}=useTranslation();const user=useAuthAccessStore(s=>s.user);const mode=useAuthAccessStore(s=>s.mode);const p=useAppStore(s=>s.activePlantId);const qc=useQueryClient();
  const syncKey=`expense:sync:${user?.tenantId??'none'}:${user?.id??'none'}:${p??'all'}`;const cashierKey=`expense:cashiers:${user?.tenantId??'none'}:${user?.id??'none'}:${p??'all'}`;
  const sync=useQuery({queryKey:['expenses','sync',p],queryFn:()=>expensesApi.sync(p??undefined),enabled:mode==='OPERATIONAL'});const cashiers=useQuery({queryKey:['expenses','cashiers',p],queryFn:()=>expensesApi.cashiers(p??undefined),enabled:mode==='OPERATIONAL'});
  const [cachedSync,setCachedSync]=useState<CachedRead<ExpenseSync>|null>(null);const [cachedCashiers,setCachedCashiers]=useState<CachedRead<CashierOption[]>|null>(null);
  useEffect(()=>{if(user){void readReadCache<ExpenseSync>(syncKey,user.tenantId,user.id).then(setCachedSync);void readReadCache<CashierOption[]>(cashierKey,user.tenantId,user.id).then(setCachedCashiers)}},[user,syncKey,cashierKey]);
  useEffect(()=>{if(sync.data&&user)void writeReadCache({key:syncKey,tenantId:user.tenantId,userId:user.id,plantId:p,data:sync.data}).then(()=>setCachedSync({data:sync.data!,updatedAt:new Date().toISOString()}))},[sync.data,user,syncKey,p]);
  useEffect(()=>{if(cashiers.data&&user)void writeReadCache({key:cashierKey,tenantId:user.tenantId,userId:user.id,plantId:p,data:cashiers.data}).then(()=>setCachedCashiers({data:cashiers.data!,updatedAt:new Date().toISOString()}))},[cashiers.data,user,cashierKey,p]);
  const categories=sync.data?.categories??cachedSync?.data.categories??[];const cashierRows=cashiers.data??cachedCashiers?.data??[];
  const [category,setCategory]=useState('');const [amount,setAmount]=useState('');const [method,setMethod]=useState<PaymentMethod>('CASH');const [source,setSource]=useState<Source>('OTHER');const [cashier,setCashier]=useState('');const [notes,setNotes]=useState('');const [msg,setMsg]=useState<string|null>(null);const [busy,setBusy]=useState(false);
  const save=async()=>{if(!user||!p||!category||Number(amount)<=0||(source==='CASHIER'&&!cashier)){setMsg(t('expenses.validation'));return}const key=Crypto.randomUUID();const now=new Date().toISOString();const payload={plantId:p,categoryId:category,amount:Number(amount),expenseDate:now,paymentMethod:method,paymentTimestamp:now,idempotencyKey:key,...(source==='CASHIER'?{cashierId:cashier}:{}),...(notes.trim()?{notes:notes.trim()}: {})};setBusy(true);try{if(mode==='OFFLINE_LAST_VERIFIED'){await enqueueOutbox({clientMutationId:key,operation:'EXPENSE_CREATE',tenantId:user.tenantId,userId:user.id,plantId:p,payload,aggregateKey:`expense:${p}`});setMsg(t('sync.savedOnPhone'))}else{await expensesApi.create(payload);await qc.invalidateQueries();setMsg(t('sync.savedToBrickOps'));setTimeout(()=>router.back(),250)}setAmount('');setNotes('')}catch{setMsg(t('expenses.saveFailed'))}finally{setBusy(false)}};
  return <Screen><Text style={s.title}>{t('expenses.add')}</Text><OptionChips label={t('expenses.category')} options={categories.map(c=>({id:c.id,label:c.name}))} value={category} onChange={setCategory}/><TextField label={t('expenses.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad"/><OptionChips label={t('expenses.source')} options={[{id:'OTHER',label:t('expenses.otherSource')},{id:'CASHIER',label:t('cashier.title')}]} value={source} onChange={v=>{setSource(v as Source);if(v==='OTHER')setCashier('')}}/><OptionChips label={t('inventory.paymentMethod')} options={(['CASH','UPI','BANK_TRANSFER','CHEQUE'] as PaymentMethod[]).map(x=>({id:x,label:x.replaceAll('_',' ')}))} value={method} onChange={v=>setMethod(v as PaymentMethod)}/>{source==='CASHIER'?<OptionChips label={t('cashier.title')} options={[{id:NONE,label:t('expenses.selectCashier')},...cashierRows.filter(x=>x.isActive).map(x=>({id:x.id,label:x.user.fullName}))]} value={cashier||NONE} onChange={v=>setCashier(v===NONE?'':v)}/>:null}<TextField label={t('production.notes')} value={notes} onChangeText={setNotes} multiline/>{msg?<Text style={s.msg}>{msg}</Text>:null}<PrimaryButton label={busy?t('production.saving'):t('common.save')} onPress={()=>void save()} disabled={busy}/></Screen>
}
const s=StyleSheet.create({title:{fontSize:28,fontWeight:'900',color:colors.text},msg:{color:colors.info}})
