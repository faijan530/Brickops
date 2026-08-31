import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { GST_STATE_CODES, isValidGstin } from '@/modules/customers/model';
import {
  salesApi,
  type GstSetup,
  type GstSetupItem,
  type GstTaxability,
} from './api';

type RegistrationForm = {
  gstRegistered: boolean;
  legalName: string;
  tradeName: string;
  gstin: string;
  address: string;
  stateCode: string;
  defaultBrickHsnCode: string;
  defaultBrickGstRate: string;
};

type ItemForm = {
  hsnCode: string;
  taxability: GstTaxability;
  gstRate: string;
  sourceNote: string;
};

const EMPTY_REGISTRATION: RegistrationForm = {
  gstRegistered: false,
  legalName: '',
  tradeName: '',
  gstin: '',
  address: '',
  stateCode: '',
  defaultBrickHsnCode: '',
  defaultBrickGstRate: '',
};

const STATE_OPTIONS = Object.entries(GST_STATE_CODES)
  .map(([name, code]) => ({ code, name: name.replace(/\b\w/g, (c) => c.toUpperCase()) }))
  .sort((a, b) => a.code.localeCompare(b.code));

const taxabilityOptions: Array<{ value: GstTaxability; label: string; help: string }> = [
  { value: 'TAXABLE', label: 'Taxable', help: 'GST applies at the configured rate.' },
  { value: 'EXEMPT', label: 'Exempt', help: 'GST registered supply, but no tax is charged.' },
  { value: 'NIL_RATED', label: 'Nil-rated', help: 'GST rate is 0%.' },
  { value: 'NON_GST', label: 'Non-GST', help: 'Use only on Non-GST bills.' },
];

function registrationFromSetup(setup: GstSetup | undefined): RegistrationForm {
  const row = setup?.registration;
  if (!row) return EMPTY_REGISTRATION;
  return {
    gstRegistered: Boolean(row.gstRegistered),
    legalName: row.legalName ?? '',
    tradeName: row.tradeName ?? '',
    gstin: row.gstin ?? '',
    address: row.address ?? '',
    stateCode: row.stateCode ?? '',
    defaultBrickHsnCode: row.defaultBrickHsnCode ?? '',
    defaultBrickGstRate: row.defaultBrickGstRate ?? '',
  };
}

function itemFormFromRow(row?: GstSetupItem): ItemForm {
  return {
    hsnCode: row?.hsnCode ?? '',
    taxability: row?.taxability ?? 'TAXABLE',
    gstRate: row?.gstRate ?? '',
    sourceNote: row?.sourceNote ?? '',
  };
}

export function GstSettingsScreen() {
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();
  const canManage = user?.role?.name === 'Owner' || user?.role?.name === 'Manager';

  const setup = useQuery({
    queryKey: ['sales', 'gst-setup', plantId],
    queryFn: () => salesApi.gstSetup(plantId!),
    enabled: Boolean(plantId && mode === 'OPERATIONAL'),
    staleTime: 0,
  });

  const [registrationDraft, setRegistrationDraft] = useState<RegistrationForm | null>(null);
  const [registrationBusy, setRegistrationBusy] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [stateModal, setStateModal] = useState(false);
  const [itemForms, setItemForms] = useState<Record<string, ItemForm>>({});
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [itemMessage, setItemMessage] = useState<Record<string, { type: 'error' | 'success'; text: string }>>({});
  const [taxabilityItem, setTaxabilityItem] = useState<{ id: string; kind: 'FINISHED_GOOD' | 'MATERIAL' } | null>(null);

  const baseRegistration = useMemo(() => registrationFromSetup(setup.data), [setup.data]);
  const registration = registrationDraft ?? baseRegistration;

  const allSetupItems = useMemo(
    () => setup.data ? [...setup.data.bricks, ...setup.data.materials] : [],
    [setup.data],
  );

  const setupItemById = (id: string) => allSetupItems.find((row) => row.id === id);
  const currentItemForm = (id: string) => itemForms[id] ?? itemFormFromRow(setupItemById(id));

  const patchRegistration = (patch: Partial<RegistrationForm>) => {
    setRegistrationDraft((current) => ({ ...(current ?? baseRegistration), ...patch }));
    setRegistrationMessage(null);
  };

  const selectedState = useMemo(
    () => STATE_OPTIONS.find((row) => row.code === registration.stateCode),
    [registration.stateCode],
  );

  const refreshSetup = async () => {
    await qc.invalidateQueries({ queryKey: ['sales', 'gst-setup', plantId] });
    await setup.refetch();
  };

  const saveRegistration = async () => {
    setRegistrationMessage(null);
    if (!plantId) return setRegistrationMessage({ type: 'error', text: 'Please select an active plant first.' });
    if (!canManage) return setRegistrationMessage({ type: 'error', text: 'Only the Owner or Manager can change GST settings.' });
    if (mode !== 'OPERATIONAL') return setRegistrationMessage({ type: 'error', text: 'Internet connection is required to change GST settings.' });
    if (registration.legalName.trim().length < 1) return setRegistrationMessage({ type: 'error', text: 'Enter the legal business name shown on the GST registration.' });
    if (!registration.stateCode) return setRegistrationMessage({ type: 'error', text: 'Select the GST registration state.' });

    if (registration.gstRegistered) {
      const gstin = registration.gstin.trim().toUpperCase();
      if (!isValidGstin(gstin)) {
        return setRegistrationMessage({ type: 'error', text: 'GSTIN looks incorrect. Enter the 15-character GSTIN exactly as shown on the GST certificate.' });
      }
      if (gstin.slice(0, 2) !== registration.stateCode) {
        return setRegistrationMessage({ type: 'error', text: 'This GSTIN does not match the selected state. Check the GSTIN or choose the correct state.' });
      }
    }

    const defaultRate = registration.defaultBrickGstRate.trim() === '' ? null : Number(registration.defaultBrickGstRate);
    if (defaultRate !== null && (!Number.isFinite(defaultRate) || defaultRate < 0 || defaultRate > 100)) {
      return setRegistrationMessage({ type: 'error', text: 'Default brick GST rate must be between 0% and 100%.' });
    }
    if (registration.defaultBrickHsnCode.trim() && !/^\d{4,8}$/.test(registration.defaultBrickHsnCode.trim())) {
      return setRegistrationMessage({ type: 'error', text: 'Default brick HSN must contain 4 to 8 digits.' });
    }

    setRegistrationBusy(true);
    try {
      await salesApi.saveGstRegistration({
        plantId,
        gstRegistered: registration.gstRegistered,
        gstin: registration.gstRegistered ? registration.gstin.trim().toUpperCase() : null,
        legalName: registration.legalName.trim(),
        tradeName: registration.tradeName.trim() || null,
        address: registration.address.trim() || null,
        stateCode: registration.stateCode,
        defaultBrickHsnCode: registration.defaultBrickHsnCode.trim() || null,
        defaultBrickGstRate: defaultRate,
      });
      setRegistrationMessage({ type: 'success', text: registration.gstRegistered ? 'GST registration saved and enabled for this plant.' : 'Plant saved as not GST registered. GST billing is disabled.' });
      await refreshSetup();
      setRegistrationDraft(null);
    } catch (error: any) {
      setRegistrationMessage({ type: 'error', text: error?.userMessage ?? error?.message ?? "We couldn't save the GST registration. Please check the details and try again." });
    } finally {
      setRegistrationBusy(false);
    }
  };

  const patchItem = (id: string, patch: Partial<ItemForm>) => {
    setItemForms((current) => ({
      ...current,
      [id]: { ...(current[id] ?? itemFormFromRow(setupItemById(id))), ...patch },
    }));
    setItemMessage((current) => {
      const copy = { ...current };
      delete copy[id];
      return copy;
    });
  };

  const saveItem = async (kind: 'FINISHED_GOOD' | 'MATERIAL', row: GstSetupItem) => {
    if (!canManage) return setItemMessage((current) => ({ ...current, [row.id]: { type: 'error', text: 'Only the Owner or Manager can change item GST settings.' } }));
    if (mode !== 'OPERATIONAL') return setItemMessage((current) => ({ ...current, [row.id]: { type: 'error', text: 'Internet connection is required to change GST settings.' } }));
    const form = currentItemForm(row.id);
    if (!/^\d{4,8}$/.test(form.hsnCode.trim())) {
      return setItemMessage((current) => ({ ...current, [row.id]: { type: 'error', text: 'HSN must contain 4 to 8 digits.' } }));
    }
    const rate = Number(form.gstRate || 0);
    if (form.taxability === 'TAXABLE' && (!(rate > 0) || rate > 100)) {
      return setItemMessage((current) => ({ ...current, [row.id]: { type: 'error', text: 'For a taxable item, enter the applicable GST rate greater than 0%.' } }));
    }
    if (form.taxability !== 'TAXABLE' && rate !== 0) {
      return setItemMessage((current) => ({ ...current, [row.id]: { type: 'error', text: 'Exempt, nil-rated and Non-GST items must use 0% GST.' } }));
    }

    setSavingItemId(row.id);
    try {
      await salesApi.saveItemTaxProfile({
        itemType: kind,
        ...(kind === 'FINISHED_GOOD' ? { brickSizeId: row.id } : { materialId: row.id }),
        hsnCode: form.hsnCode.trim(),
        taxability: form.taxability,
        gstRate: form.taxability === 'TAXABLE' ? rate : 0,
        sourceNote: form.sourceNote.trim() || null,
      });
      setItemMessage((current) => ({ ...current, [row.id]: { type: 'success', text: 'Tax profile saved.' } }));
      await refreshSetup();
      setItemForms((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
    } catch (error: any) {
      setItemMessage((current) => ({ ...current, [row.id]: { type: 'error', text: error?.userMessage ?? error?.message ?? "We couldn't save this tax profile." } }));
    } finally {
      setSavingItemId(null);
    }
  };

  if (!plantId) {
    return <Screen><BrickScreenHeader title="GST & Tax Settings" showBack /><Banner tone="error" text="Please select an active plant first." /></Screen>;
  }

  return (
    <Screen refreshing={setup.isFetching} onRefresh={refreshSetup}>
      <BrickScreenHeader
        title="GST & Tax Settings"
        subtitle="One-time setup for GST billing. Sales users cannot change HSN or GST rate while making a bill."
        showBack
        onBack={() => router.back()}
      />

      {!canManage && <Banner tone="warning" text="You can view these settings, but only the Owner or Manager can change them." />}
      {mode !== 'OPERATIONAL' && <Banner tone="warning" text="Internet connection is required to load or change GST settings." />}

      {setup.isLoading ? (
        <View style={s.loading}><ActivityIndicator color="#0D8A58" /><Text style={s.help}>Loading GST setup…</Text></View>
      ) : setup.isError ? (
        <Banner tone="error" text={(setup.error as any)?.userMessage ?? (setup.error as any)?.message ?? 'GST settings could not be loaded.'} />
      ) : setup.data ? (
        <>
          <ReadinessCard setup={setup.data} />

          <Section title="Plant GST Registration" subtitle="Use the details exactly as shown on the GST registration certificate.">
            <View style={s.toggleRow}>
              <View style={{ flex: 1 }}><Text style={s.label}>This plant is GST registered</Text><Text style={s.help}>Turn this on only if this plant/business has an active GST registration.</Text></View>
              <Switch value={registration.gstRegistered} onValueChange={(value) => patchRegistration({ gstRegistered: value })} disabled={!canManage} />
            </View>
            <Field label="Legal Business Name" value={registration.legalName} onChangeText={(value) => patchRegistration({ legalName: value })} editable={canManage} placeholder="Name on GST certificate" />
            <Field label="Trade Name (Optional)" value={registration.tradeName} onChangeText={(value) => patchRegistration({ tradeName: value })} editable={canManage} placeholder="Trade name, if any" />
            {registration.gstRegistered && <Field label="GSTIN" value={registration.gstin} onChangeText={(value) => patchRegistration({ gstin: value.toUpperCase().slice(0, 15) })} editable={canManage} placeholder="15-character GSTIN" autoCapitalize="characters" />}
            <Text style={s.label}>Registration State</Text>
            <Pressable style={s.selector} onPress={() => canManage && setStateModal(true)}><Text style={selectedState ? s.selectorValue : s.placeholder}>{selectedState ? `${selectedState.code} — ${selectedState.name}` : 'Select state'}</Text><Text style={s.chevron}>⌄</Text></Pressable>
            <Field label="Registered Address" value={registration.address} onChangeText={(value) => patchRegistration({ address: value })} editable={canManage} placeholder="Address on registration" multiline />
            <View style={s.row}>
              <Field label="Default Brick HSN (Optional)" value={registration.defaultBrickHsnCode} onChangeText={(value) => patchRegistration({ defaultBrickHsnCode: value.replace(/\D/g, '').slice(0, 8) })} editable={canManage} keyboardType="number-pad" placeholder="e.g. 6815" />
              <Field label="Default Brick GST %" value={registration.defaultBrickGstRate} onChangeText={(value) => patchRegistration({ defaultBrickGstRate: value })} editable={canManage} keyboardType="decimal-pad" placeholder="e.g. 12" />
            </View>
            <Text style={s.info}>Do not choose a GST rate by guesswork. Configure the classification applicable to the product and your tax advice. CGST/SGST/IGST is selected automatically during billing.</Text>
            {registrationMessage && <Banner tone={registrationMessage.type === 'error' ? 'error' : 'success'} text={registrationMessage.text} />}
            {canManage && <Pressable style={[s.primary, registrationBusy && s.disabled]} onPress={saveRegistration} disabled={registrationBusy}>{registrationBusy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.primaryText}>Save Registration</Text>}</Pressable>}
          </Section>

          <TaxProfileSection
            title="Finished Brick Tax Profiles"
            rows={setup.data.bricks}
            kind="FINISHED_GOOD"
            itemForms={itemForms}
            patchItem={patchItem}
            saveItem={saveItem}
            savingItemId={savingItemId}
            messages={itemMessage}
            canManage={canManage}
            onTaxability={(id) => setTaxabilityItem({ id, kind: 'FINISHED_GOOD' })}
          />

          <TaxProfileSection
            title="Sellable Material Tax Profiles"
            rows={setup.data.materials}
            kind="MATERIAL"
            itemForms={itemForms}
            patchItem={patchItem}
            saveItem={saveItem}
            savingItemId={savingItemId}
            messages={itemMessage}
            canManage={canManage}
            onTaxability={(id) => setTaxabilityItem({ id, kind: 'MATERIAL' })}
          />
        </>
      ) : null}

      <Modal visible={stateModal} animationType="slide" transparent onRequestClose={() => setStateModal(false)}>
        <View style={s.backdrop}><View style={s.sheet}><ModalHeader title="Registration State" onClose={() => setStateModal(false)} /><ScrollView>{STATE_OPTIONS.map((state) => <Pressable key={state.code} style={s.optionRow} onPress={() => { patchRegistration({ stateCode: state.code }); setStateModal(false); }}><Text style={s.optionTitle}>{state.code} — {state.name}</Text>{registration.stateCode === state.code && <Text style={s.check}>✓</Text>}</Pressable>)}</ScrollView></View></View>
      </Modal>

      <Modal visible={Boolean(taxabilityItem)} animationType="slide" transparent onRequestClose={() => setTaxabilityItem(null)}>
        <View style={s.backdrop}><View style={s.sheet}><ModalHeader title="Taxability" onClose={() => setTaxabilityItem(null)} /><ScrollView>{taxabilityOptions.map((option) => <Pressable key={option.value} style={s.optionRow} onPress={() => { if (taxabilityItem) patchItem(taxabilityItem.id, { taxability: option.value, ...(option.value !== 'TAXABLE' ? { gstRate: '0' } : {}) }); setTaxabilityItem(null); }}><View style={{ flex: 1 }}><Text style={s.optionTitle}>{option.label}</Text><Text style={s.help}>{option.help}</Text></View>{taxabilityItem && currentItemForm(taxabilityItem.id).taxability === option.value && <Text style={s.check}>✓</Text>}</Pressable>)}</ScrollView></View></View>
      </Modal>
    </Screen>
  );
}

function ReadinessCard({ setup }: { setup: GstSetup }) {
  const r = setup.readiness;
  const fullyReady = Boolean(r.gstBillingReady ?? r.ready);
  const warnings: string[] = r.warnings ?? [];
  return <View style={[s.readiness, fullyReady ? s.ready : s.needsSetup]}><Text style={s.readinessEyebrow}>GST BILLING READINESS</Text><Text style={s.readinessTitle}>{fullyReady ? 'Ready' : 'Setup required'}</Text><View style={s.metrics}><Metric label="Registration" value={r.registrationReady ? 'Ready' : 'Missing'} /><Metric label="Bricks" value={`${r.bricksReady}/${r.bricksTotal}`} /><Metric label="Materials" value={`${r.materialsReady}/${r.materialsTotal}`} /></View>{warnings.map((warning, index) => <Text key={`${warning}-${index}`} style={s.warningLine}>• {friendlyWarning(warning)}</Text>)}</View>;
}

function friendlyWarning(warning: string) {
  const lower = warning.toLowerCase();
  if (lower.includes('not gst registered')) return 'This plant is marked as not GST registered, so GST bills are disabled.';
  if (lower.includes('registration') && (lower.includes('not been configured') || lower.includes('incomplete') || lower.includes('invalid'))) return 'Plant GST registration needs to be completed before making GST bills.';
  if (lower.includes('brick') && lower.includes('missing')) return 'One or more brick sizes still need HSN / GST details.';
  if (lower.includes('material') && lower.includes('missing')) return 'One or more sellable materials still need HSN / GST details.';
  return warning;
}

function TaxProfileSection(props: {
  title: string;
  rows: GstSetupItem[];
  kind: 'FINISHED_GOOD' | 'MATERIAL';
  itemForms: Record<string, ItemForm>;
  patchItem: (id: string, patch: Partial<ItemForm>) => void;
  saveItem: (kind: 'FINISHED_GOOD' | 'MATERIAL', row: GstSetupItem) => Promise<void>;
  savingItemId: string | null;
  messages: Record<string, { type: 'error' | 'success'; text: string }>;
  canManage: boolean;
  onTaxability: (id: string) => void;
}) {
  return <Section title={props.title} subtitle="Profiles are effective-dated. Old invoices keep their original tax snapshot.">{props.rows.length === 0 ? <Text style={s.help}>No applicable items found.</Text> : props.rows.map((row) => {
    const form = props.itemForms[row.id] ?? itemFormFromRow(row);
    const message = props.messages[row.id];
    return <View key={row.id} style={[s.profile, row.ready && s.profileReady]}><View style={s.profileHeader}><View><Text style={s.profileName}>{row.name}</Text><Text style={s.help}>{row.ready ? 'Tax profile ready' : 'HSN / tax profile required'}</Text></View><View style={[s.statusPill, row.ready ? s.statusReady : s.statusMissing]}><Text style={row.ready ? s.statusReadyText : s.statusMissingText}>{row.ready ? 'Ready' : 'Setup'}</Text></View></View><Field label="HSN" value={form.hsnCode} onChangeText={(value) => props.patchItem(row.id, { hsnCode: value.replace(/\D/g, '').slice(0, 8) })} editable={props.canManage} keyboardType="number-pad" placeholder="4 to 8 digits" /><Text style={s.label}>Taxability</Text><Pressable style={s.selector} onPress={() => props.canManage && props.onTaxability(row.id)}><Text style={s.selectorValue}>{taxabilityOptions.find((option) => option.value === form.taxability)?.label ?? form.taxability}</Text><Text style={s.chevron}>⌄</Text></Pressable><Field label="GST %" value={form.gstRate} onChangeText={(value) => props.patchItem(row.id, { gstRate: value })} editable={props.canManage && form.taxability === 'TAXABLE'} keyboardType="decimal-pad" placeholder={form.taxability === 'TAXABLE' ? 'e.g. 12' : '0'} /><Field label="Source / Note (Optional)" value={form.sourceNote} onChangeText={(value) => props.patchItem(row.id, { sourceNote: value })} editable={props.canManage} placeholder="Classification / tax advice reference" />{message && <Banner tone={message.type === 'error' ? 'error' : 'success'} text={message.text} />}{props.canManage && <Pressable style={[s.secondary, props.savingItemId === row.id && s.disabled]} onPress={() => props.saveItem(props.kind, row)} disabled={props.savingItemId === row.id}>{props.savingItemId === row.id ? <ActivityIndicator color="#C2410C" /> : <Text style={s.secondaryText}>Save Tax Profile</Text>}</Pressable>}</View>;
  })}</Section>;
}

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <View style={s.section}><Text style={s.sectionTitle}>{title}</Text><Text style={s.sectionSubtitle}>{subtitle}</Text>{children}</View>;
}

function Field(props: { label: string; value: string; onChangeText: (value: string) => void; editable: boolean; placeholder?: string; multiline?: boolean; keyboardType?: 'default' | 'decimal-pad' | 'number-pad'; autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters' }) {
  return <View style={s.field}><Text style={s.label}>{props.label}</Text><TextInput style={[s.input, props.multiline && s.textarea, !props.editable && s.readonly]} value={props.value} onChangeText={props.onChangeText} editable={props.editable} placeholder={props.placeholder} placeholderTextColor="#94A3B8" multiline={props.multiline} keyboardType={props.keyboardType ?? 'default'} autoCapitalize={props.autoCapitalize} /></View>;
}

function Metric({ label, value }: { label: string; value: string }) { return <View><Text style={s.metricLabel}>{label}</Text><Text style={s.metricValue}>{value}</Text></View>; }
function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) { return <View style={s.modalHeader}><Text style={s.modalTitle}>{title}</Text><Pressable onPress={onClose}><Text style={s.close}>✕</Text></Pressable></View>; }
function Banner({ tone, text }: { tone: 'error' | 'warning' | 'success'; text: string }) { return <View style={[s.banner, tone === 'error' && s.bannerError, tone === 'warning' && s.bannerWarning, tone === 'success' && s.bannerSuccess]}><Text style={[s.bannerText, tone === 'error' && s.bannerErrorText, tone === 'warning' && s.bannerWarningText, tone === 'success' && s.bannerSuccessText]}>{text}</Text></View>; }

const s = StyleSheet.create({
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 },
  section: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18, padding: 16, gap: 12 },
  sectionTitle: { color: '#0F172A', fontSize: 18, fontWeight: '900' },
  sectionSubtitle: { color: '#64748B', fontSize: 12, lineHeight: 17, marginTop: -7 },
  field: { gap: 6 }, label: { color: '#334155', fontSize: 12, fontWeight: '800' }, help: { color: '#64748B', fontSize: 11.5, lineHeight: 16 }, info: { color: '#64748B', fontSize: 11.5, lineHeight: 17 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: '#FFFFFF', color: '#0F172A', paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 }, textarea: { minHeight: 78, textAlignVertical: 'top' }, readonly: { backgroundColor: '#F8FAFC', color: '#64748B' },
  selector: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, selectorValue: { color: '#0F172A', fontSize: 14, fontWeight: '700' }, placeholder: { color: '#94A3B8', fontSize: 14 }, chevron: { color: '#64748B', fontSize: 18 },
  row: { flexDirection: 'row', gap: 10 }, toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, backgroundColor: '#F8FAFC' },
  primary: { minHeight: 52, backgroundColor: '#C2410C', borderRadius: 13, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 }, secondary: { minHeight: 46, borderWidth: 1, borderColor: '#C2410C', borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, secondaryText: { color: '#C2410C', fontWeight: '900', fontSize: 13 }, disabled: { opacity: 0.55 },
  readiness: { borderWidth: 1, borderRadius: 16, padding: 15, gap: 7 }, ready: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }, needsSetup: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }, readinessEyebrow: { color: '#92400E', fontSize: 10.5, fontWeight: '900' }, readinessTitle: { color: '#78350F', fontSize: 20, fontWeight: '900' }, metrics: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginVertical: 3 }, metricLabel: { color: '#64748B', fontSize: 10.5 }, metricValue: { color: '#0F172A', fontSize: 13, fontWeight: '900' }, warningLine: { color: '#92400E', fontSize: 11.5, lineHeight: 17 },
  profile: { borderWidth: 1, borderColor: '#FDE68A', backgroundColor: '#FFFBEB', borderRadius: 14, padding: 13, gap: 10 }, profileReady: { borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' }, profileHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }, profileName: { color: '#0F172A', fontSize: 15, fontWeight: '900' }, statusPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }, statusReady: { backgroundColor: '#DCFCE7' }, statusMissing: { backgroundColor: '#FEF3C7' }, statusReadyText: { color: '#166534', fontSize: 10.5, fontWeight: '900' }, statusMissingText: { color: '#92400E', fontSize: 10.5, fontWeight: '900' },
  banner: { borderRadius: 12, padding: 12, borderWidth: 1 }, bannerText: { fontSize: 12, lineHeight: 17, fontWeight: '600' }, bannerError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }, bannerErrorText: { color: '#B91C1C' }, bannerWarning: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }, bannerWarningText: { color: '#92400E' }, bannerSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }, bannerSuccessText: { color: '#047857' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }, sheet: { maxHeight: '85%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16 }, modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }, modalTitle: { color: '#0F172A', fontSize: 18, fontWeight: '900' }, close: { color: '#64748B', fontSize: 20, padding: 4 }, optionRow: { minHeight: 55, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 8 }, optionTitle: { color: '#0F172A', fontWeight: '700', fontSize: 13.5 }, check: { color: '#0D8A58', fontSize: 18, fontWeight: '900' },
});