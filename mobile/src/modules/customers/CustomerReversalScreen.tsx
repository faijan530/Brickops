import { useState } from 'react';
import { Alert,StyleSheet,Text } from 'react-native';
import { router,useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { TextField } from '@/design-system/components/TextField';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { colors } from '@/design-system/tokens';
import { ApiRequestError } from '@/core/api/client';
import { customersApi } from './api';

export function CustomerReversalScreen(){const {t}=useTranslation();const {id,kind,targetId}=useLocalSearchParams<{id:string;kind:'payment'|'settlement';targetId:string}>();const qc=useQueryClient();const [reason,setReason]=useState('');const [msg,setMsg]=useState<string|null>(null);const [busy,setBusy]=useState(false);const reverse=async()=>{if(!id||!targetId||reason.trim().length<2){setMsg(t('customers.reasonRequired'));return}setBusy(true);try{if(kind==='settlement')await customersApi.reverseSettlement(targetId,reason.trim());else await customersApi.reversePayment(targetId,id,reason.trim());await qc.invalidateQueries();router.back()}catch(e){setMsg(e instanceof ApiRequestError?e.detail.message:t('customers.reverseFailed'))}finally{setBusy(false)}};const confirm=()=>Alert.alert(t('customers.reverse'),t('customers.reverseConfirm'),[{text:t('common.cancel'),style:'cancel'},{text:t('customers.reverse'),style:'destructive',onPress:()=>void reverse()}]);return <Screen><Text style={s.title}>{t('customers.reverse')}</Text><Text style={s.help}>{t('customers.reverseHelp')}</Text><TextField label={t('customers.reason')} value={reason} onChangeText={setReason} multiline/>{msg?<Text style={s.msg}>{msg}</Text>:null}<PrimaryButton label={busy?t('production.saving'):t('customers.reverse')} onPress={confirm} disabled={busy}/></Screen>}
const s=StyleSheet.create({title:{fontSize:28,fontWeight:'900',color:colors.text},help:{color:colors.textMuted,lineHeight:22},msg:{color:colors.danger}})
