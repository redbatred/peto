import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '@/theme';
import {
  PetoLogoIcon,
  MyPetsIcon,
  AppointmentsIcon,
  VetCareIcon,
  GroomingIcon,
  HealthRecordsIcon,
  VaccinesIcon,
  RemindersIcon,
  PetPassportIcon,
  BookCareIcon,
  StoreRecordsIcon,
  SecurePrivateIcon,
  AddPetIcon,
  VaccineStatusIcon,
  OverdueAlertIcon,
  type PetoIconComponent,
} from '@/components/icons';

interface IconEntry {
  name: string;
  Icon: PetoIconComponent;
}

const ALL_ICONS: IconEntry[] = [
  { name: 'PetoLogo',        Icon: PetoLogoIcon },
  { name: 'MyPets',          Icon: MyPetsIcon },
  { name: 'Appointments',    Icon: AppointmentsIcon },
  { name: 'VetCare',         Icon: VetCareIcon },
  { name: 'Grooming',        Icon: GroomingIcon },
  { name: 'HealthRecords',   Icon: HealthRecordsIcon },
  { name: 'Vaccines',        Icon: VaccinesIcon },
  { name: 'Reminders',       Icon: RemindersIcon },
  { name: 'PetPassport',     Icon: PetPassportIcon },
  { name: 'BookCare',        Icon: BookCareIcon },
  { name: 'StoreRecords',    Icon: StoreRecordsIcon },
  { name: 'SecurePrivate',   Icon: SecurePrivateIcon },
  { name: 'AddPet',          Icon: AddPetIcon },
  { name: 'VaccineStatus',   Icon: VaccineStatusIcon },
  { name: 'OverdueAlert',    Icon: OverdueAlertIcon },
];

const SIZES = [16, 20, 24, 32, 48] as const;

export function IconPreviewScreen() {
  const theme   = useTheme();
  const [mode, setMode] = useState<'light' | 'dark'>('light');

  const bg      = mode === 'dark' ? '#0D1B2A' : '#F5F7FA';
  const cardBg  = mode === 'dark' ? '#111F33' : '#FFFFFF';
  const label   = mode === 'dark' ? '#AAB6C5' : '#5A6470';
  const name    = mode === 'dark' ? '#FFFFFF'  : '#0D1B2A';
  const border  = mode === 'dark' ? '#22324A'  : '#E4E9EF';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={styles.container}
    >
      {/* Header */}
      <View style={styles.header}>
        <PetoLogoIcon size={40} variant={mode} />
        <View style={{ marginLeft: 12 }}>
          <Text style={[styles.title, { color: name }]}>Peto Icon System</Text>
          <Text style={[styles.subtitle, { color: label }]}>{ALL_ICONS.length} icons</Text>
        </View>
        {/* Mode toggle */}
        <TouchableOpacity
          onPress={() => setMode(m => m === 'light' ? 'dark' : 'light')}
          style={[styles.toggle, { backgroundColor: cardBg, borderColor: border }]}
        >
          <Text style={{ color: name, fontSize: 12 }}>{mode === 'light' ? 'Light' : 'Dark'}</Text>
        </TouchableOpacity>
      </View>

      {/* Grid */}
      <View style={styles.grid}>
        {ALL_ICONS.map(({ name: iconName, Icon }) => (
          <View
            key={iconName}
            style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}
          >
            {/* Size row */}
            <View style={styles.sizeRow}>
              {SIZES.map(sz => (
                <View key={sz} style={styles.sizeCell}>
                  <Icon
                    size={sz}
                    variant={mode}
                    // special alert-style preview for OverdueAlert
                    alertColor={iconName === 'OverdueAlert' ? '#FF8A65' : undefined}
                  />
                </View>
              ))}
            </View>
            {/* Label */}
            <Text style={[styles.iconName, { color: name }]}>{iconName}</Text>
            {/* Size labels */}
            <View style={styles.sizeRow}>
              {SIZES.map(sz => (
                <Text key={sz} style={[styles.sizeLabel, { color: label }]}>{sz}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>

      {/* Accent showcase */}
      <View style={[styles.section, { backgroundColor: cardBg, borderColor: border }]}>
        <Text style={[styles.sectionTitle, { color: name }]}>Accent Variants</Text>
        <View style={styles.accentRow}>
          <View style={styles.accentItem}>
            <AppointmentsIcon size={28} variant={mode} accentColor="#7B6DFF" />
            <Text style={[styles.sizeLabel, { color: label }]}>purple</Text>
          </View>
          <View style={styles.accentItem}>
            <HealthRecordsIcon size={28} variant={mode} accentColor="#16B3A6" />
            <Text style={[styles.sizeLabel, { color: label }]}>teal</Text>
          </View>
          <View style={styles.accentItem}>
            <RemindersIcon size={28} variant={mode} alertColor="#FF8A65" />
            <Text style={[styles.sizeLabel, { color: label }]}>coral</Text>
          </View>
          <View style={styles.accentItem}>
            <VaccineStatusIcon size={28} variant={mode} accentColor="#3CAB6E" />
            <Text style={[styles.sizeLabel, { color: label }]}>green</Text>
          </View>
          <View style={styles.accentItem}>
            <OverdueAlertIcon size={28} variant={mode} alertColor="#FF8A65" />
            <Text style={[styles.sizeLabel, { color: label }]}>overdue</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:   { padding: 16, paddingBottom: 48 },
  header:      { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  title:       { fontSize: 18, fontWeight: '700' },
  subtitle:    { fontSize: 12, marginTop: 2 },
  toggle:      {
    marginLeft: 'auto',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  grid:        { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card:        {
    width: '47%',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  sizeRow:     { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginBottom: 6 },
  sizeCell:    { alignItems: 'center', justifyContent: 'flex-end' },
  iconName:    { fontSize: 11, fontWeight: '600', textAlign: 'center', marginBottom: 4 },
  sizeLabel:   { fontSize: 9, textAlign: 'center', minWidth: 20 },
  section:     {
    marginTop: 24,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 16 },
  accentRow:   { flexDirection: 'row', gap: 20, flexWrap: 'wrap' },
  accentItem:  { alignItems: 'center', gap: 4 },
});
