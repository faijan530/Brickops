import { useEffect,useMemo,useState } from 'react';
import { FlatList,Pressable,StyleSheet,Text,View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { readReadCache,writeReadCache,type CachedRead } from '@/core/storage/read-cache';
import { formatCurrencyINR } from '@/core/i18n';
import { useAppStore } from '@/core/state/app-store';
import { Screen } from '@/design-system/components/Screen';
import { TextField } from '@/design-system/components/TextField';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { colors,radius,spacing } from '@/design-system/tokens';
import { customersApi,type CustomerSync } from './api';

export function CustomerListScreen(){
  const {t}=useTranslation();const user=useAuthAccessStore(s=>s.user);const mode=useAuthAccessStore(s=>s.mode);const locale=useAppStore(s=>s.locale)??'en-IN';const [search,setSearch]=useState('');const [cached,setCached]=useState<CachedRead<CustomerSync>|null>(null);const key=`customers:sync:${user?.tenantId??'none'}:${user?.id??'none'}`;
  const query=useQuery({queryKey:['customers','sync'],queryFn:customersApi.sync,enabled:mode==='OPERATIONAL'});
  useEffect(()=>{if(user)void readReadCache<CustomerSync>(key,user.tenantId,user.id).then(setCached)},[key,user]);
  useEffect(()=>{if(query.data&&user)void writeReadCache({key,tenantId:user.tenantId,userId:user.id,data:query.data}).then(()=>setCached({data:query.data!,updatedAt:new Date().toISOString()}))},[query.data,user,key]);
  const data=query.data??cached?.data;const summaryMap=useMemo(()=>new Map((data?.summaries??[]).map(x=>[x.customerId,x])),[data]);const rows=useMemo(()=>{const s=search.trim().toLowerCase();return(data?.customers??[]).filter(c=>!s||c.name.toLowerCase().includes(s)||(c.mobile??'').includes(s))},[data,search]);
  return <Screen scroll={false}><View style={s.header}><Text style={s.title}>{t('customers.title')}</Text>{!query.data&&cached?<StatusBadge label={t('sync.offline')} tone="warning"/>:null}</View><PrimaryButton label={t('customers.add')} onPress={()=>router.push('/customers/new')}/><TextField label={t('customers.search')} value={search} onChangeText={setSearch}/>{!data&&query.isError?<Text style={s.error}>{t('customers.loadFailed')}</Text>:null}<FlatList data={rows} keyExtractor={x=>x.id} contentContainerStyle={s.list} initialNumToRender={12} windowSize={7} renderItem={({item})=>{const due=Number(summaryMap.get(item.id)?.currentOutstanding??0);return <Pressable style={s.card} onPress={()=>router.push({pathname:'/customers/[id]',params:{id:item.id}})}><View style={s.cardTop}><Text style={s.name}>{item.name}</Text><Text style={s.amount}>{formatCurrencyINR(due,locale)}</Text></View><Text style={s.meta}>{item.mobile||t('customers.noMobile')} · {due>0?t('customers.outstanding'):t('customers.settled')}</Text></Pressable>}}/></Screen>
}
const s=StyleSheet.create({header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},title:{fontSize:28,fontWeight:'900',color:colors.text},error:{color:colors.danger},list:{gap:spacing.sm,paddingBottom:spacing.xxl},card:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:spacing.md},cardTop:{flexDirection:'row',justifyContent:'space-between',gap:spacing.sm},name:{fontWeight:'900',color:colors.text,flex:1},amount:{fontWeight:'900',color:colors.text},meta:{color:colors.textMuted,marginTop:4}})
