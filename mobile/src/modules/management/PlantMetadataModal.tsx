import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CheckCircle2, MapPin, Star, X } from 'lucide-react-native';
import { PressableMotion } from '@/design-system/motion';
import { managementApi, type PlantOption } from './api';

function parseCoordinate(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) throw new Error('Enter valid coordinates.');
  return parsed;
}

export function PlantMetadataModal({
  plant,
  onClose,
  onSaved,
}: {
  plant: PlantOption | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [timezone, setTimezone] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLatitude(plant?.latitude == null ? '' : String(plant.latitude));
    setLongitude(plant?.longitude == null ? '' : String(plant.longitude));
    setTimezone(plant?.timezone ?? '');
    setFeedback(null);
  }, [plant]);

  if (!plant) return null;

  const saveMetadata = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await managementApi.updatePlantMetadata(plant.id, {
        latitude: parseCoordinate(latitude),
        longitude: parseCoordinate(longitude),
        timezone: timezone.trim() || null,
      });
      await onSaved();
      setFeedback('Plant details updated.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not update plant details.');
    } finally {
      setBusy(false);
    }
  };

  const setDefault = async () => {
    if (busy || plant.isDefault) return;
    setBusy(true);
    setFeedback(null);
    try {
      await managementApi.setDefaultPlant(plant.id);
      await onSaved();
      setFeedback('Default plant updated.');
    } catch {
      setFeedback('Could not set this plant as default.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleWrap}>
              <View style={styles.icon}><MapPin size={19} color="#047857" /></View>
              <View style={styles.titleText}>
                <Text style={styles.title}>Plant details</Text>
                <Text style={styles.subtitle}>{plant.name}</Text>
              </View>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
              <X size={22} color="#475569" />
            </Pressable>
          </View>

          <View style={styles.defaultRow}>
            <View style={styles.defaultText}>
              <Text style={styles.label}>Default plant</Text>
              <Text style={styles.helper}>Used as the preferred plant for new sessions when a safe initial context is needed.</Text>
            </View>
            {plant.isDefault ? (
              <View style={styles.defaultBadge}><CheckCircle2 size={13} color="#047857" /><Text style={styles.defaultBadgeText}>Default</Text></View>
            ) : (
              <PressableMotion onPress={() => void setDefault()} disabled={busy} scaleOnPress={0.97} style={styles.defaultButton}>
                <Star size={14} color="#FFFFFF" />
                <Text style={styles.defaultButtonText}>Set default</Text>
              </PressableMotion>
            )}
          </View>

          <View style={styles.fields}>
            <Field label="Latitude" value={latitude} onChangeText={setLatitude} placeholder="18.5204" keyboardType="numeric" />
            <Field label="Longitude" value={longitude} onChangeText={setLongitude} placeholder="73.8567" keyboardType="numeric" />
            <Field label="Timezone" value={timezone} onChangeText={setTimezone} placeholder="Asia/Kolkata" autoCapitalize="none" />
          </View>

          <Text style={styles.note}>Coordinates are optional. Leave timezone blank to inherit the tenant default.</Text>

          {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

          <View style={styles.actions}>
            <PressableMotion onPress={onClose} scaleOnPress={0.97} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Close</Text>
            </PressableMotion>
            <PressableMotion onPress={() => void saveMetadata()} disabled={busy} scaleOnPress={0.97} style={styles.saveButton}>
              <Text style={styles.saveText}>{busy ? 'Saving…' : 'Save details'}</Text>
            </PressableMotion>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'numeric';
  autoCapitalize?: 'none' | 'sentences';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={props.keyboardType ?? 'default'}
        autoCapitalize={props.autoCapitalize ?? 'sentences'}
        style={styles.input}
      />
    </View>
  );
}

const styles=StyleSheet.create({
  backdrop:{flex:1,backgroundColor:'rgba(15,23,42,0.42)',justifyContent:'flex-end'},
  sheet:{backgroundColor:'#FFFFFF',borderTopLeftRadius:24,borderTopRightRadius:24,padding:18,paddingBottom:30,gap:14},
  header:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between'},
  titleWrap:{flexDirection:'row',alignItems:'center',gap:10,flex:1},
  icon:{width:40,height:40,borderRadius:12,backgroundColor:'#ECFDF5',alignItems:'center',justifyContent:'center'},
  titleText:{flex:1},
  title:{color:'#0F172A',fontSize:18,fontWeight:'800'},
  subtitle:{color:'#64748B',fontSize:12,marginTop:2},
  defaultRow:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#F8FAFC',borderRadius:14,padding:12},
  defaultText:{flex:1},
  label:{color:'#334155',fontSize:12,fontWeight:'800'},
  helper:{color:'#64748B',fontSize:10.5,lineHeight:15,marginTop:2},
  defaultBadge:{flexDirection:'row',alignItems:'center',gap:4,backgroundColor:'#D1FAE5',borderRadius:999,paddingHorizontal:9,paddingVertical:6},
  defaultBadgeText:{color:'#047857',fontSize:10.5,fontWeight:'800'},
  defaultButton:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#0D8A58',borderRadius:10,paddingHorizontal:10,paddingVertical:8},
  defaultButtonText:{color:'#FFFFFF',fontSize:10.5,fontWeight:'800'},
  fields:{gap:10},
  field:{gap:5},
  input:{minHeight:45,borderWidth:1,borderColor:'#CBD5E1',borderRadius:12,paddingHorizontal:12,color:'#0F172A',fontSize:13,backgroundColor:'#FFFFFF'},
  note:{color:'#64748B',fontSize:10.5,lineHeight:16},
  feedback:{color:'#065F46',fontSize:11.5,fontWeight:'700',backgroundColor:'#ECFDF5',borderRadius:10,padding:10},
  actions:{flexDirection:'row',gap:10},
  cancelButton:{flex:1,minHeight:45,borderWidth:1,borderColor:'#CBD5E1',borderRadius:12,alignItems:'center',justifyContent:'center'},
  cancelText:{color:'#334155',fontSize:13,fontWeight:'800'},
  saveButton:{flex:1,minHeight:45,borderRadius:12,backgroundColor:'#0D8A58',alignItems:'center',justifyContent:'center'},
  saveText:{color:'#FFFFFF',fontSize:13,fontWeight:'800'},
});
