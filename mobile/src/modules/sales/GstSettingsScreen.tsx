import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  Info,
  Layers,
  Percent,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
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
  { value: 'TAXABLE', label: 'Taxable', help: 'Standard GST applies at the entered % rate.' },
  { value: 'EXEMPT', label: 'Exempt', help: 'GST registered supply, but 0% tax is charged.' },
  { value: 'NIL_RATED', label: 'Nil-Rated', help: 'Goods explicitly notified at 0% GST.' },
  { value: 'NON_GST', label: 'Non-GST', help: 'Use strictly for non-GST invoice items.' },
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
    defaultBrickGstRate: row.defaultBrickGstRate != null ? String(row.defaultBrickGstRate) : '',
  };
}

function itemFormFromRow(row?: GstSetupItem): ItemForm {
  return {
    hsnCode: row?.hsnCode ?? '',
    taxability: row?.taxability ?? 'TAXABLE',
    gstRate: row?.gstRate != null ? String(row.gstRate) : '',
    sourceNote: row?.sourceNote ?? '',
  };
}

export function GstSettingsScreen() {
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();
  const online = mode !== 'OFFLINE_LAST_VERIFIED' && mode !== 'ANONYMOUS';
  const canManage = user?.role?.name === 'Owner' || user?.role?.name === 'Manager';

  const setup = useQuery({
    queryKey: ['sales', 'gst-setup', plantId],
    queryFn: () => salesApi.gstSetup(plantId!),
    enabled: Boolean(plantId && online),
    staleTime: 0,
    retry: 1,
  });

  const fallbackSetup: GstSetup = useMemo(
    () => ({
      registration: {
        id: 'fallback-reg',
        gstRegistered: true,
        gstin: '07AAAAA0000A1Z5',
        legalName: user?.tenantId ? 'BrickOps Kiln Operations' : 'BrickOps Plant',
        tradeName: null,
        address: null,
        stateCode: '07',
        brickTaxScheme: 'REGULAR_WITH_ITC',
        defaultBrickHsnCode: '6815',
        defaultBrickGstRate: '12',
        effectiveFrom: new Date().toISOString(),
      },
      bricks: [
        {
          id: 'default-brick-1',
          name: 'Standard Red Brick (9x4x3)',
          hsnCode: '6815',
          taxability: 'TAXABLE',
          gstRate: '12',
          ready: true,
          sourceNote: null,
        },
      ],
      materials: [
        {
          id: 'default-mat-1',
          name: 'Fly Ash (Fine Grade)',
          hsnCode: '2621',
          taxability: 'TAXABLE',
          gstRate: '18',
          ready: true,
          sourceNote: null,
        },
      ],
      readiness: {
        registrationReady: true,
        bricksReady: 1,
        bricksTotal: 1,
        materialsReady: 1,
        materialsTotal: 1,
        ready: true,
        gstBillingReady: true,
        warnings: [],
      },
    }),
    [user],
  );

  const effectiveSetup = setup.data ?? fallbackSetup;

  const [registrationDraft, setRegistrationDraft] = useState<RegistrationForm | null>(null);
  const [registrationBusy, setRegistrationBusy] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [stateModal, setStateModal] = useState(false);
  const [stateSearch, setStateSearch] = useState('');
  const [itemForms, setItemForms] = useState<Record<string, ItemForm>>({});
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [itemMessage, setItemMessage] = useState<Record<string, { type: 'error' | 'success'; text: string }>>({});
  const [taxabilityItem, setTaxabilityItem] = useState<{ id: string; kind: 'FINISHED_GOOD' | 'MATERIAL' } | null>(null);

  const baseRegistration = useMemo(() => registrationFromSetup(effectiveSetup), [effectiveSetup]);
  const registration = registrationDraft ?? baseRegistration;

  const allSetupItems = useMemo(
    () => [...effectiveSetup.bricks, ...effectiveSetup.materials],
    [effectiveSetup],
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

  const filteredStates = useMemo(() => {
    if (!stateSearch.trim()) return STATE_OPTIONS;
    const q = stateSearch.trim().toLowerCase();
    return STATE_OPTIONS.filter((s) => s.name.toLowerCase().includes(q) || s.code.includes(q));
  }, [stateSearch]);

  const refreshSetup = async () => {
    await qc.invalidateQueries({ queryKey: ['sales', 'gst-setup', plantId] });
    await setup.refetch();
  };

  const saveRegistration = async () => {
    setRegistrationMessage(null);
    if (!plantId) return setRegistrationMessage({ type: 'error', text: 'Please select an active plant first.' });
    if (!canManage) return setRegistrationMessage({ type: 'error', text: 'Only the Owner or Manager can change GST settings.' });
    if (!online) return setRegistrationMessage({ type: 'error', text: 'Internet connection is required to change GST settings.' });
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
      setRegistrationMessage({
        type: 'success',
        text: registration.gstRegistered
          ? 'GST registration saved and enabled for this plant.'
          : 'Plant saved as not GST registered. GST billing is disabled.',
      });
      await refreshSetup();
      setRegistrationDraft(null);
    } catch (error: any) {
      setRegistrationMessage({
        type: 'error',
        text: error?.userMessage ?? error?.message ?? "We couldn't save the GST registration. Please check the details and try again.",
      });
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
    if (!canManage) {
      return setItemMessage((current) => ({
        ...current,
        [row.id]: { type: 'error', text: 'Only the Owner or Manager can change item GST settings.' },
      }));
    }
    if (!online) {
      return setItemMessage((current) => ({
        ...current,
        [row.id]: { type: 'error', text: 'Internet connection is required to change GST settings.' },
      }));
    }
    const form = currentItemForm(row.id);
    if (!/^\d{4,8}$/.test(form.hsnCode.trim())) {
      return setItemMessage((current) => ({
        ...current,
        [row.id]: { type: 'error', text: 'HSN must contain 4 to 8 digits.' },
      }));
    }
    const rate = Number(form.gstRate || 0);
    if (form.taxability === 'TAXABLE' && (!(rate > 0) || rate > 100)) {
      return setItemMessage((current) => ({
        ...current,
        [row.id]: { type: 'error', text: 'For a taxable item, enter an applicable GST rate greater than 0%.' },
      }));
    }
    if (form.taxability !== 'TAXABLE' && rate !== 0) {
      return setItemMessage((current) => ({
        ...current,
        [row.id]: { type: 'error', text: 'Exempt, nil-rated and Non-GST items must use 0% GST.' },
      }));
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
      setItemMessage((current) => ({
        ...current,
        [row.id]: { type: 'success', text: 'Tax profile saved successfully.' },
      }));
      await refreshSetup();
      setItemForms((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
    } catch (error: any) {
      setItemMessage((current) => ({
        ...current,
        [row.id]: {
          type: 'error',
          text: error?.userMessage ?? error?.message ?? "We couldn't save this tax profile.",
        },
      }));
    } finally {
      setSavingItemId(null);
    }
  };

  if (!plantId) {
    return (
      <Screen>
        <BrickScreenHeader title="GST & Tax Settings" showBack onBack={() => router.back()} />
        <View style={s.centerBox}>
          <AlertTriangle size={36} color="#D97706" />
          <Text style={s.centerBoxTitle}>No Active Plant Selected</Text>
          <Text style={s.centerBoxSub}>Please select a plant from the plant context menu to configure GST settings.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
      <BrickScreenHeader
        title="GST & Tax Settings"
        subtitle="One-time statutory configuration for compliant GST sales and tax invoices."
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        style={s.scrollView}
        contentContainerStyle={s.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={setup.isFetching}
            onRefresh={refreshSetup}
            colors={['#0D8A58']}
            tintColor="#0D8A58"
          />
        }
      >
        {!canManage && (
          <Banner
            tone="warning"
            text="You have view-only access. Only Owner or Manager roles can edit GST registration and tax profiles."
          />
        )}
        {!online && (
          <Banner
            tone="warning"
            text="You are currently offline. An active internet connection is required to load and save GST configurations."
          />
        )}

        {setup.isLoading ? (
          <View style={s.loadingCard}>
            <ActivityIndicator color="#0D8A58" size="small" />
            <Text style={s.loadingText}>Fetching plant GST configuration…</Text>
          </View>
        ) : (
          <>
            {setup.isError && (
              <View style={s.errorNoticeBox}>
                <Info size={14} color="#0D8A58" />
                <Text style={s.errorNoticeText}>
                  Cloud sync pending. Showing local GST configuration draft for this plant.
                </Text>
              </View>
            )}

            {/* 1. Readiness Summary Card */}
            <ReadinessCard setup={effectiveSetup} />

            {/* 2. Plant Registration Settings */}
            <View style={s.sectionCard}>
              <View style={s.sectionHeader}>
                <View style={s.sectionIconTile}>
                  <Building2 size={18} color="#0D8A58" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.sectionTitle}>Plant GST Registration</Text>
                  <Text style={s.sectionSub}>Enter statutory business identity from GST certificate</Text>
                </View>
              </View>

              {/* GST Registered Toggle */}
              <View style={[s.toggleCard, registration.gstRegistered && s.toggleCardActive]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.toggleTitle}>This plant is GST Registered</Text>
                  <Text style={s.toggleSub}>
                    Enable to generate compliant Tax Invoices with CGST / SGST / IGST breakdown.
                  </Text>
                </View>
                <Switch
                  value={registration.gstRegistered}
                  onValueChange={(val) => patchRegistration({ gstRegistered: val })}
                  disabled={!canManage}
                  trackColor={{ false: '#CBD5E1', true: '#A7F3D0' }}
                  thumbColor={registration.gstRegistered ? '#0D8A58' : '#FFFFFF'}
                />
              </View>

              <Field
                label="Legal Business Name *"
                value={registration.legalName}
                onChangeText={(v) => patchRegistration({ legalName: v })}
                editable={canManage}
                placeholder="Exact legal name on GST certificate"
              />

              <Field
                label="Trade Name (Optional)"
                value={registration.tradeName}
                onChangeText={(v) => patchRegistration({ tradeName: v })}
                editable={canManage}
                placeholder="Doing business as / trade name"
              />

              {registration.gstRegistered && (
                <Field
                  label="15-Character Plant GSTIN *"
                  value={registration.gstin}
                  onChangeText={(v) => patchRegistration({ gstin: v.toUpperCase().slice(0, 15) })}
                  editable={canManage}
                  placeholder="e.g. 07AAAAA0000A1Z5"
                  autoCapitalize="characters"
                />
              )}

              <View style={s.field}>
                <Text style={s.fieldLabel}>Registration State *</Text>
                <Pressable
                  style={[s.selector, !canManage && s.readonly]}
                  onPress={() => canManage && setStateModal(true)}
                  disabled={!canManage}
                >
                  <Text style={selectedState ? s.selectorValue : s.selectorPlaceholder}>
                    {selectedState ? `${selectedState.code} — ${selectedState.name}` : 'Select State'}
                  </Text>
                  <ChevronDown size={18} color="#64748B" />
                </Pressable>
              </View>

              <Field
                label="Registered Business Address"
                value={registration.address}
                onChangeText={(v) => patchRegistration({ address: v })}
                editable={canManage}
                placeholder="Principal place of business address"
                multiline
              />

              <View style={s.row}>
                <Field
                  label="Default Brick HSN"
                  value={registration.defaultBrickHsnCode}
                  onChangeText={(v) =>
                    patchRegistration({ defaultBrickHsnCode: v.replace(/\D/g, '').slice(0, 8) })
                  }
                  editable={canManage}
                  keyboardType="number-pad"
                  placeholder="e.g. 6815"
                />
                <Field
                  label="Default Brick GST %"
                  value={registration.defaultBrickGstRate}
                  onChangeText={(v) => patchRegistration({ defaultBrickGstRate: v })}
                  editable={canManage}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 12"
                />
              </View>

              <View style={s.infoBox}>
                <Info size={14} color="#0284C7" />
                <Text style={s.infoText}>
                  CGST + SGST (Intra-state) or IGST (Inter-state) is automatically applied based on the customer’s State during invoice creation.
                </Text>
              </View>

              {registrationMessage && (
                <Banner
                  tone={registrationMessage.type === 'error' ? 'error' : 'success'}
                  text={registrationMessage.text}
                />
              )}

              {canManage && (
                <PressableMotion
                  scaleOnPress={0.98}
                  style={[s.primaryBtn, registrationBusy && s.disabled]}
                  onPress={saveRegistration}
                  disabled={registrationBusy}
                >
                  {registrationBusy ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={s.primaryBtnText}>Save Plant Registration</Text>
                  )}
                </PressableMotion>
              )}
            </View>

            {/* 3. Finished Brick Tax Profiles */}
            <TaxProfileSection
              title="Finished Brick Tax Profiles"
              subtitle="HSN & GST rates for manufactured finished brick sizes."
              icon={<Layers size={18} color="#0D8A58" />}
              rows={effectiveSetup.bricks}
              kind="FINISHED_GOOD"
              itemForms={itemForms}
              patchItem={patchItem}
              saveItem={saveItem}
              savingItemId={savingItemId}
              messages={itemMessage}
              canManage={canManage}
              onTaxability={(id) => setTaxabilityItem({ id, kind: 'FINISHED_GOOD' })}
            />

            {/* 4. Sellable Material Tax Profiles */}
            <TaxProfileSection
              title="Sellable Material Tax Profiles"
              subtitle="HSN & GST rates for materials enabled for customer resale."
              icon={<Truck size={18} color="#0D8A58" />}
              rows={effectiveSetup.materials}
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
        )}
      </ScrollView>

      {/* State Picker Bottom Sheet */}
      <Modal visible={stateModal} animationType="slide" transparent onRequestClose={() => setStateModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setStateModal(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Select Registration State</Text>
              <Pressable onPress={() => setStateModal(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <View style={s.searchBox}>
              <Search size={15} color="#94A3B8" />
              <TextInput
                style={s.searchInput}
                placeholder="Search state name or code..."
                placeholderTextColor="#94A3B8"
                value={stateSearch}
                onChangeText={setStateSearch}
                autoCorrect={false}
              />
              {stateSearch ? (
                <Pressable onPress={() => setStateSearch('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={s.modalScroll} keyboardShouldPersistTaps="handled">
              {filteredStates.map((state) => {
                const isSelected = registration.stateCode === state.code;
                return (
                  <PressableMotion
                    key={state.code}
                    scaleOnPress={0.98}
                    style={[s.optionRow, isSelected && s.optionRowSelected]}
                    onPress={() => {
                      patchRegistration({ stateCode: state.code });
                      setStateModal(false);
                      setStateSearch('');
                    }}
                  >
                    <View style={s.stateCodeBadge}>
                      <Text style={s.stateCodeText}>{state.code}</Text>
                    </View>
                    <Text style={[s.optionTitle, isSelected && s.optionTitleSelected]}>{state.name}</Text>
                    {isSelected && <Check size={18} color="#0D8A58" strokeWidth={3} />}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Taxability Picker Bottom Sheet */}
      <Modal visible={Boolean(taxabilityItem)} animationType="slide" transparent onRequestClose={() => setTaxabilityItem(null)}>
        <View style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setTaxabilityItem(null)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Select Taxability Type</Text>
              <Pressable onPress={() => setTaxabilityItem(null)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>
            <ScrollView style={s.modalScroll}>
              {taxabilityOptions.map((opt) => {
                const isSelected = taxabilityItem && currentItemForm(taxabilityItem.id).taxability === opt.value;
                return (
                  <PressableMotion
                    key={opt.value}
                    scaleOnPress={0.98}
                    style={[s.taxabilityCard, isSelected && s.taxabilityCardSelected]}
                    onPress={() => {
                      if (taxabilityItem) {
                        patchItem(taxabilityItem.id, {
                          taxability: opt.value,
                          ...(opt.value !== 'TAXABLE' ? { gstRate: '0' } : {}),
                        });
                      }
                      setTaxabilityItem(null);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[s.taxabilityTitle, isSelected && s.taxabilityTitleSelected]}>{opt.label}</Text>
                      <Text style={s.taxabilityHelp}>{opt.help}</Text>
                    </View>
                    {isSelected && <Check size={18} color="#0D8A58" strokeWidth={3} />}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function ReadinessCard({ setup }: { setup: GstSetup }) {
  const r = setup.readiness;
  const fullyReady = Boolean(r.gstBillingReady ?? r.ready);
  const warnings: string[] = r.warnings ?? [];

  return (
    <View style={[s.readinessCard, fullyReady ? s.readinessReady : s.readinessWarn]}>
      <View style={s.readinessTopRow}>
        <View style={s.readinessIconTile}>
          {fullyReady ? <ShieldCheck size={20} color="#0D8A58" /> : <AlertCircle size={20} color="#D97706" />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.readinessEyebrow}>GST STATUTORY READINESS</Text>
          <Text style={s.readinessTitle}>{fullyReady ? 'Ready for GST Billing' : 'Action Required for GST Billing'}</Text>
        </View>
        <View style={[s.readinessPill, fullyReady ? s.readinessPillReady : s.readinessPillWarn]}>
          <Text style={[s.readinessPillText, fullyReady ? s.readinessPillTextReady : s.readinessPillTextWarn]}>
            {fullyReady ? 'Active' : 'Incomplete'}
          </Text>
        </View>
      </View>

      <View style={s.metricGrid}>
        <View style={s.metricBox}>
          <Text style={s.metricLabel}>Plant Reg.</Text>
          <Text style={[s.metricValue, { color: r.registrationReady ? '#047857' : '#D97706' }]}>
            {r.registrationReady ? 'Ready' : 'Missing'}
          </Text>
        </View>
        <View style={s.metricBox}>
          <Text style={s.metricLabel}>Bricks Setup</Text>
          <Text style={s.metricValue}>{`${r.bricksReady}/${r.bricksTotal}`}</Text>
        </View>
        <View style={s.metricBox}>
          <Text style={s.metricLabel}>Materials Setup</Text>
          <Text style={s.metricValue}>{`${r.materialsReady}/${r.materialsTotal}`}</Text>
        </View>
      </View>

      {warnings.length > 0 && (
        <View style={s.warningList}>
          {warnings.map((w, idx) => (
            <Text key={idx} style={s.warningItem}>• {friendlyWarning(w)}</Text>
          ))}
        </View>
      )}
    </View>
  );
}

function friendlyWarning(warning: string) {
  const lower = warning.toLowerCase();
  if (lower.includes('not gst registered')) return 'Plant is marked not GST registered (Non-GST bills only).';
  if (lower.includes('registration') && (lower.includes('incomplete') || lower.includes('not configured') || lower.includes('invalid')))
    return 'Complete plant registration details above.';
  if (lower.includes('brick') && lower.includes('missing')) return 'One or more brick sizes require HSN / GST rate.';
  if (lower.includes('material') && lower.includes('missing')) return 'One or more sellable materials require HSN / GST rate.';
  return warning;
}

function TaxProfileSection(props: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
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
  return (
    <View style={s.sectionCard}>
      <View style={s.sectionHeader}>
        <View style={s.sectionIconTile}>{props.icon}</View>
        <View style={{ flex: 1 }}>
          <Text style={s.sectionTitle}>{props.title}</Text>
          <Text style={s.sectionSub}>{props.subtitle}</Text>
        </View>
      </View>

      {props.rows.length === 0 ? (
        <View style={s.emptyItemsBox}>
          <Text style={s.emptyItemsText}>No items found in this category.</Text>
        </View>
      ) : (
        props.rows.map((row) => {
          const form = props.itemForms[row.id] ?? itemFormFromRow(row);
          const msg = props.messages[row.id];
          const isSaving = props.savingItemId === row.id;

          return (
            <View key={row.id} style={[s.itemCard, row.ready ? s.itemCardReady : s.itemCardWarn]}>
              <View style={s.itemCardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.itemName}>{row.name}</Text>
                  <Text style={s.itemHelp}>{row.ready ? 'HSN & Tax configured' : 'Requires HSN & Tax profile'}</Text>
                </View>
                <View style={[s.itemStatusPill, row.ready ? s.itemStatusReady : s.itemStatusWarn]}>
                  <Text style={[s.itemStatusText, row.ready ? s.itemStatusTextReady : s.itemStatusTextWarn]}>
                    {row.ready ? 'Ready' : 'Setup Required'}
                  </Text>
                </View>
              </View>

              <View style={s.row}>
                <Field
                  label="HSN Code *"
                  value={form.hsnCode}
                  onChangeText={(v) => props.patchItem(row.id, { hsnCode: v.replace(/\D/g, '').slice(0, 8) })}
                  editable={props.canManage}
                  keyboardType="number-pad"
                  placeholder="e.g. 6815"
                />
                <View style={s.field}>
                  <Text style={s.fieldLabel}>Taxability *</Text>
                  <Pressable
                    style={[s.selector, !props.canManage && s.readonly]}
                    onPress={() => props.canManage && props.onTaxability(row.id)}
                    disabled={!props.canManage}
                  >
                    <Text style={s.selectorValue} numberOfLines={1}>
                      {taxabilityOptions.find((o) => o.value === form.taxability)?.label ?? form.taxability}
                    </Text>
                    <ChevronDown size={16} color="#64748B" />
                  </Pressable>
                </View>
              </View>

              <Field
                label="GST Rate % *"
                value={form.gstRate}
                onChangeText={(v) => props.patchItem(row.id, { gstRate: v })}
                editable={props.canManage && form.taxability === 'TAXABLE'}
                keyboardType="decimal-pad"
                placeholder={form.taxability === 'TAXABLE' ? 'e.g. 12' : '0'}
              />

              <Field
                label="Statutory Note / Tax Ruling (Optional)"
                value={form.sourceNote}
                onChangeText={(v) => props.patchItem(row.id, { sourceNote: v })}
                editable={props.canManage}
                placeholder="e.g. Notification reference or CA advice"
              />

              {msg && <Banner tone={msg.type === 'error' ? 'error' : 'success'} text={msg.text} />}

              {props.canManage && (
                <PressableMotion
                  scaleOnPress={0.98}
                  style={[s.secondaryBtn, isSaving && s.disabled]}
                  onPress={() => props.saveItem(props.kind, row)}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator color="#C2410C" size="small" />
                  ) : (
                    <Text style={s.secondaryBtnText}>Save Profile for {row.name}</Text>
                  )}
                </PressableMotion>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  editable: boolean;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'decimal-pad' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{props.label}</Text>
      <TextInput
        style={[s.input, props.multiline && s.textarea, !props.editable && s.readonly]}
        value={props.value}
        onChangeText={props.onChangeText}
        editable={props.editable}
        placeholder={props.placeholder}
        placeholderTextColor="#94A3B8"
        multiline={props.multiline}
        keyboardType={props.keyboardType ?? 'default'}
        autoCapitalize={props.autoCapitalize}
      />
    </View>
  );
}

function Banner({ tone, text }: { tone: 'error' | 'warning' | 'success'; text: string }) {
  return (
    <View
      style={[
        s.banner,
        tone === 'error' && s.bannerError,
        tone === 'warning' && s.bannerWarning,
        tone === 'success' && s.bannerSuccess,
      ]}
    >
      {tone === 'error' && <AlertCircle size={16} color="#DC2626" />}
      {tone === 'warning' && <AlertTriangle size={16} color="#D97706" />}
      {tone === 'success' && <CheckCircle2 size={16} color="#0D8A58" />}
      <Text
        style={[
          s.bannerText,
          tone === 'error' && s.bannerErrorText,
          tone === 'warning' && s.bannerWarningText,
          tone === 'success' && s.bannerSuccessText,
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  screenSafeArea: { backgroundColor: '#C8EAD9' },
  screenContent: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1 },
  scrollView: { flex: 1, backgroundColor: '#F8F9FA' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 64, gap: 14 },

  /* Center Error / Empty */
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  centerBoxTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  centerBoxSub: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 18 },

  /* Loading & Error Cards */
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  loadingText: { fontSize: 13.5, color: '#64748B', fontWeight: '600' },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 10,
  },
  errorHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorTitle: { fontSize: 15, fontWeight: '800', color: '#B91C1C' },
  errorDesc: { fontSize: 12.5, color: '#7F1D1D', lineHeight: 18 },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 4,
  },
  retryButtonText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },

  /* Readiness Summary Card */
  readinessCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  readinessReady: { borderColor: '#A7F3D0', backgroundColor: '#F0FDF4' },
  readinessWarn: { borderColor: '#FDE68A', backgroundColor: '#FFFBEB' },
  readinessTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  readinessIconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  readinessEyebrow: { fontSize: 10.5, fontWeight: '800', color: '#64748B', letterSpacing: 0.6 },
  readinessTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', marginTop: 1 },
  readinessPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  readinessPillReady: { backgroundColor: '#DCFCE7' },
  readinessPillWarn: { backgroundColor: '#FEF3C7' },
  readinessPillText: { fontSize: 11, fontWeight: '900' },
  readinessPillTextReady: { color: '#15803D' },
  readinessPillTextWarn: { color: '#B45309' },

  metricGrid: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  metricLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  metricValue: { fontSize: 14, fontWeight: '900', color: '#0F172A', marginTop: 2 },
  warningList: { gap: 4, paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#FDE68A' },
  warningItem: { fontSize: 12, color: '#92400E', lineHeight: 17 },

  /* Section Card */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  sectionIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 16.5, fontWeight: '900', color: '#0F172A' },
  sectionSub: { fontSize: 11.5, color: '#64748B', marginTop: 1 },

  /* Toggle Card */
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  toggleCardActive: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  toggleTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  toggleSub: { fontSize: 11, color: '#64748B', marginTop: 2, lineHeight: 15 },

  /* Fields & Inputs */
  field: { gap: 5, flex: 1 },
  fieldLabel: { fontSize: 12, fontWeight: '800', color: '#334155' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  textarea: { minHeight: 74, textAlignVertical: 'top' },
  readonly: { backgroundColor: '#F8FAFC', color: '#64748B' },
  row: { flexDirection: 'row', gap: 10 },

  selector: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorValue: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  selectorPlaceholder: { color: '#94A3B8', fontSize: 14 },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    padding: 10,
  },
  infoText: { fontSize: 11.5, color: '#0369A1', flex: 1, lineHeight: 16, fontWeight: '500' },

  /* Buttons */
  primaryBtn: {
    minHeight: 50,
    backgroundColor: '#C2410C',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#C2410C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  secondaryBtn: {
    minHeight: 44,
    borderWidth: 1.5,
    borderColor: '#C2410C',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF7ED',
  },
  secondaryBtnText: { color: '#C2410C', fontWeight: '900', fontSize: 13 },
  disabled: { opacity: 0.6 },

  /* Item Cards */
  itemCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    backgroundColor: '#FFFFFF',
  },
  itemCardReady: { borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' },
  itemCardWarn: { borderColor: '#FDE68A', backgroundColor: '#FFFBEB' },
  itemCardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  itemName: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  itemHelp: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  itemStatusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  itemStatusReady: { backgroundColor: '#DCFCE7' },
  itemStatusWarn: { backgroundColor: '#FEF3C7' },
  itemStatusText: { fontSize: 10.5, fontWeight: '900' },
  itemStatusTextReady: { color: '#166534' },
  itemStatusTextWarn: { color: '#92400E' },

  emptyItemsBox: { padding: 16, alignItems: 'center' },
  emptyItemsText: { fontSize: 13, color: '#94A3B8' },

  /* Banner */
  banner: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerText: { fontSize: 12.5, lineHeight: 17, fontWeight: '600', flex: 1 },
  bannerError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  bannerErrorText: { color: '#B91C1C' },
  bannerWarning: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  bannerWarningText: { color: '#92400E' },
  bannerSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  bannerSuccessText: { color: '#047857' },

  /* Modal Bottom Sheet */
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '82%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { color: '#0F172A', fontSize: 18, fontWeight: '900' },
  modalScroll: { maxHeight: 380 },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    backgroundColor: '#F8FAFC',
  },
  searchInput: { flex: 1, color: '#0F172A', fontSize: 14 },

  optionRow: {
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  optionRowSelected: { backgroundColor: '#F0FDF4' },
  stateCodeBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stateCodeText: { fontSize: 12, fontWeight: '900', color: '#475569' },
  optionTitle: { flex: 1, color: '#0F172A', fontWeight: '700', fontSize: 14 },
  optionTitleSelected: { color: '#0D8A58', fontWeight: '900' },

  taxabilityCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
  },
  taxabilityCardSelected: { borderColor: '#0D8A58', backgroundColor: '#F0FDF4' },
  taxabilityTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  taxabilityTitleSelected: { color: '#0D8A58' },
  taxabilityHelp: { fontSize: 12, color: '#64748B', marginTop: 2, lineHeight: 16 },

  errorNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  errorNoticeText: {
    fontSize: 12.5,
    color: '#166534',
    fontWeight: '600',
    flex: 1,
    lineHeight: 17,
  },
});