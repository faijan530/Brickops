import { useState } from 'react';
import { Alert,StyleSheet,Text } from 'react-native';
import { router,useLocalSearchParams } from 'expo-router';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { managementApi } from '@/modules/management/api';
import { Screen } from '@/design-system/components/Screen';
import { TextField } from '@/design-system/components/TextField';
import { OptionChips } from '@/design-system/components/OptionChips';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { colors } from '@/design-system/tokens';
import { cashierApi } from './api';

export function CashHandoverScreen(){
  const {t}=useTranslation();const {id}=useLocalSearchParams<{id:string}>();const p=useAppStore(s=>s.activePlantId);const qc=useQueryClient();
  const staff=useQuery({queryKey:['staff','handover',p],queryFn:()=>managementApi.staff(p?{plantId:p,status:'ACTIVE'}:{status:'ACTIVE'})});
  const cashiers=useQuery({queryKey:['cashiers',p],queryFn:()=>cashierApi.list(p??undefined)});
  const sender=cashiers.data?.find(c=>c.id===id);
  const [receiver,setReceiver]=useState('');const [amount,setAmount]=useState('');const [remarks,setRemarks]=useState('');const [msg,setMsg]=useState<string|null>(null);const [busy,setBusy]=useState(false);
  const go=async()=>{
    const requested=Number(amount);
    if(!id||!receiver||!Number.isFinite(requested)||requested<=0||receiver===sender?.userId){setMsg(t('cashier.handoverValidation'));return}
    setBusy(true);
    try{
      const fresh=await cashierApi.summary(id);
      if(requested>Number(fresh.currentBalance)){setMsg(t('cashier.insufficientHandover'));return}
      await cashierApi.handover({cashierId:id,amount:requested,receivedByUserId:receiver,handoverDate:new Date().toISOString(),...(remarks.trim()?{remarks:remarks.trim()}: {})});
      await qc.invalidateQueries();router.back();
    }catch{setMsg(t('cashier.handoverFailed'))}finally{setBusy(false)}
  };
  const confirm=()=>Alert.alert(t('cashier.handover'),t('cashier.handoverConfirm'),[{text:t('common.cancel'),style:'cancel'},{text:t('cashier.handover'),onPress:()=>void go()}]);
  const options=(staff.data?.rows??[]).filter(u=>u.id!==sender?.userId).map(u=>({id:u.id,label:u.fullName,meta:u.role.name}));
  return <Screen><Text style={s.title}>{t('cashier.handover')}</Text><Text style={s.help}>{t('cashier.handoverHelp')}</Text><OptionChips label={t('cashier.receivedBy')} options={options} value={receiver} onChange={setReceiver}/><TextField label={t('expenses.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad"/><TextField label={t('production.notes')} value={remarks} onChangeText={setRemarks} multiline/>{msg?<Text style={s.msg}>{msg}</Text>:null}<PrimaryButton label={busy?t('production.saving'):t('cashier.handover')} onPress={confirm} disabled={busy}/></Screen>
}
const s=StyleSheet.create({title:{fontSize:28,fontWeight:'900',color:colors.text},help:{color:colors.textMuted,lineHeight:22},msg:{color:colors.danger}})
