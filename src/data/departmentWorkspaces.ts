import { OfficialDepartment } from '../types';

export interface DeptRecordTypeOption {
  value: string;
  labelAm: string;
  labelEn: string;
}

export interface DeptStarterSeed {
  recordType: string;
  titleAm: string;
  titleEn: string;
  detailsAm: string;
  detailsEn: string;
  status: 'planned' | 'active' | 'completed' | 'archived';
  dateLabel: string;
  metricLabel: string;
  amount: number;
  ownerName: string;
}

export interface DeptWorkspaceConfig {
  id: OfficialDepartment;
  code: string;
  nameAm: string;
  nameEn: string;
  loginSubtitleAm: string;
  loginSubtitleEn: string;
  capabilitiesAm: string[];
  capabilitiesEn: string[];
  dutiesAm: string[];
  recordTypes: DeptRecordTypeOption[];
  metricLabelHintAm: string;
  metricLabelHintEn: string;
  amountLabelAm: string;
  amountLabelEn: string;
  amountUnitAm: string;
  amountUnitEn: string;
  starterRecords: DeptStarterSeed[];
}

export const SEVEN_DEPARTMENT_KEYS: OfficialDepartment[] = [
  'education_training',
  'mezmur_arts',
  'hr_admin',
  'program_gubae',
  'finance_property',
  'info_relations',
  'planning_dev',
];

export const DEPT_WORKSPACE_CONFIGS: Record<OfficialDepartment, DeptWorkspaceConfig> = {
  education_training: {
    id: 'education_training',
    code: '01',
    nameAm: 'ትምህርት እና ስልጠና ክፍል',
    nameEn: 'Education & Training Department',
    loginSubtitleAm:
      'የሰንበት ት/ቤቱን ሥርዓተ ትምህርት (ቀዳማይ፣ ካዕላይ፣ ሳልሣይ፣ ራብዓይ)፣ ፈተናዎችን (ከ100 የሚታረሙ)፣ የተማሪዎች ውጤት መዝገብ እና መንፈሳዊ ትምህርቶችን ለማስተዳደር ይግቡ።',
    loginSubtitleEn:
      'Sign in to manage Kedamay, Kaelay, Salsay, and Rabay curricula, exams (/100), student gradebooks, and published doctrinal lessons.',
    capabilitiesAm: [
      'ለቀዳማይ፣ ካዕላይ፣ ሳልሣይ እና ራብዓይ ክፍሎች ፈተና ማዘጋጀት እና ከ100 ውጤት መያዝ',
      'የተማሪዎችን የፈተና መልስ ማረጋገጥ እና የየክፍሉን ውጤት ሰንጠረዥ ማደራጀት',
      'መንፈሳዊ ትምህርቶችን በቀጥታ ወደ ዋናው ድረ-ገጽ ማተም',
    ],
    capabilitiesEn: [
      'Prepare online exams and record grades out of 100 across Kedamay–Rabay subjects',
      'Review student submissions and track class report cards',
      'Publish doctrinal & scripture lessons straight to the public portal',
    ],
    dutiesAm: [
      'የትምህርትና የስልጠና ዕቅድ ማዘጋጀትና ማስፈጸም።',
      'ለአገልጋዮችና ለአባላት የእውቀትና የክህሎት ማሻሻያ ስልጠናዎችን ማዘጋጀት።',
      'የትምህርት ፕሮግራሞችንና የስልጠና ሂደቶችን ማስተባበር።',
      'የትምህርት ጥራትና የስልጠና ውጤታማነትን መከታተል።',
      'የትምህርት መርጃ ጽሑፎችንና የስልጠና ሰነዶችን ማዘጋጀትና ማሰባሰብ።',
      'የሰንበት ትምህርትና ሌሎች የትምህርት አገልግሎቶችን ከሚመለከታቸው አካላት ጋር ማስተባበር።',
    ],
    recordTypes: [
      { value: 'curriculum', labelAm: 'የትምህርትና የስልጠና ዕቅድ / ሥርዓተ ትምህርት', labelEn: 'Training Plan & Curriculum' },
      { value: 'training_session', labelAm: 'የአገልጋዮችና የአባላት ክህሎት ስልጠና', labelEn: 'Skills Improvement Training' },
      { value: 'quality_tracking', labelAm: 'የትምህርት ጥራትና ውጤታማነት ክትትል', labelEn: 'Quality & Effectiveness Review' },
      { value: 'training_materials', labelAm: 'የትምህርት መርጃ ጽሑፎችና ሰነዶች', labelEn: 'Study Guides & Docs' },
      { value: 'study_circle', labelAm: 'የመጽሐፍ ቅዱስ ጥናት እና ቅንጅት', labelEn: 'Scripture Study & Coordination' },
    ],
    metricLabelHintAm: 'ክፍል / ደረጃ (ለምሳሌ፡ 1ኛ–4ኛ ክፍል)',
    metricLabelHintEn: 'Grade / Level (e.g., Grades 1–4)',
    amountLabelAm: 'የተማሪዎች / ተሳታፊዎች ብዛት',
    amountLabelEn: 'Enrolled Students / Trainees',
    amountUnitAm: 'ተማሪዎች',
    amountUnitEn: 'students',
    starterRecords: [
      {
        recordType: 'curriculum',
        titleAm: 'የትምህርተ ሃይማኖት 1ኛ መንፈቀ ዓመት ትምህርት',
        titleEn: 'First Semester Orthodox Doctrine Syllabus',
        detailsAm: 'አምስቱ አዕማደ ምሥጢር፣ ጸሎተ ሃይማኖት እና የመጽሐፍ ቅዱስ መሠረታዊ ጥናት ለታዳጊዎችና ወጣቶች።',
        detailsEn: 'Five Pillars of Mystery, Nicene Creed commentary, and foundational Bible study for youth classes.',
        status: 'active',
        dateLabel: 'Hidar 2019 E.C.',
        metricLabel: 'ክፍል 5–8 / Grades 5–8',
        amount: 64,
        ownerName: 'መምህር ገብረ ሚካኤል',
      },
      {
        recordType: 'training_session',
        titleAm: 'የተተኪ መምህራን ሥነ-ዘዴ ስልጠና',
        titleEn: 'Teacher Pedagogy & Catechesis Seminar',
        detailsAm: 'ለአዲስ መምህራን የማስተማር ሥነ-ዘዴ እና የሰንበት ት/ቤቶች አንድነት ወጥ ሥርዓተ ትምህርት አጠቃቀም።',
        detailsEn: 'Instructional methods and unified EOTC GSSU textbook training for new instructors.',
        status: 'planned',
        dateLabel: 'Tahsas 6, 2019',
        metricLabel: 'አዳራሽ ቢ / Hall B',
        amount: 18,
        ownerName: 'ዲያቆን ዳዊት',
      },
    ],
  },
  mezmur_arts: {
    id: 'mezmur_arts',
    code: '02',
    nameAm: 'መዝሙር እና ሥነ ጥበባት ክፍል',
    nameEn: 'Mezmur & Sacred Arts Department',
    loginSubtitleAm:
      'የመዘምራን ልምምዶችን፣ የበዓላት ወረብና መዝሙራትን፣ ከበሮና ጸናጽል አጠባበቅን እና የሥነ-ጥበብ ዝግጅቶችን ለመምራት ይግቡ።',
    loginSubtitleEn:
      'Sign in to coordinate choir rehearsals, St. Yared Zema modes, liturgical feast hymns, sacred poetry, and drama scripts.',
    capabilitiesAm: [
      'ሳምንታዊ የመዘምራን እና የዜማ መሳሪያዎች ልምምድ ዕቅድ',
      'ለወርሃዊና ዓመታዊ በዓላት የወረብና የመዝሙር ዝግጅት',
      'አዳዲስ መዝሙሮችን በቀጥታ ወደ ዋናው ድረ-ገጽ ማህደር መጨመር',
    ],
    capabilitiesEn: [
      'Manage weekly choir rehearsals & Kabaro/Tsenatsil rosters',
      'Prepare feast-day Worreb and liturgical hymn lineups',
      'Publish verified Mezmur lyrics directly to the public archive',
    ],
    dutiesAm: [
      'የመዝሙርና የሥነ ጥበብ አገልግሎቶችን ማቀድና ማስተባበር።',
      'የመዘምራንን ምደባ፣ ልምምድና የአገልግሎት ዝግጅት ማደራጀት።',
      'ለበዓላት፣ ለጉባኤያትና ለልዩ መርሐ ግብሮች የመዝሙር ዝግጅት ማከናወን።',
      'የመዝሙርና የሥነ ጥበብ ችሎታ ያላቸውን አባላት ማፈላለግና ማበረታታት።',
      'መንፈሳዊ ይዘት ያላቸውን የሥነ ጥበብ ሥራዎች ማዘጋጀትና ማስተዋወቅ።',
      'የመዝሙር መሣሪያዎችንና የሥነ ጥበብ መገልገያዎችን በአግባቡ መጠቀምና መጠበቅ።',
    ],
    recordTypes: [
      { value: 'rehearsal', labelAm: 'የመዘምራን ምደባ፣ ልምምድና አገልግሎት ዝግጅት', labelEn: 'Choir Assignment & Rehearsal' },
      { value: 'liturgy_prep', labelAm: 'ለበዓላት፣ ጉባኤያትና ልዩ መርሐ ግብር ዝማሬ', labelEn: 'Feast & Gubae Hymn Prep' },
      { value: 'talent_scouting', labelAm: 'ችሎታ ያላቸው አባላት ማፈላለግና ማበረታታት', labelEn: 'Talent Discovery & Support' },
      { value: 'arts_piece', labelAm: 'መንፈሳዊ የሥነ ጥበብ ሥራዎች ዝግጅት', labelEn: 'Sacred Arts & Literature' },
      { value: 'instrument_care', labelAm: 'የመዝሙር መሣሪያዎችና መገልገያዎች ጥበቃ', labelEn: 'Instruments & Props Care' },
    ],
    metricLabelHintAm: 'የዜማ ስልት / ወቅት (ለምሳሌ፡ ግዕዝ / ሕዳር ሚካኤል)',
    metricLabelHintEn: 'Zema Mode / Feast (e.g., Ge’ez / Hidar Michael)',
    amountLabelAm: 'የመዘምራን / ተሳታፊዎች ብዛት',
    amountLabelEn: 'Choir Members Participating',
    amountUnitAm: 'መዘምራን',
    amountUnitEn: 'choristers',
    starterRecords: [
      {
        recordType: 'rehearsal',
        titleAm: 'የቅዳሜ መደበኛ የከበሮ እና የዝማሬ ልምምድ',
        titleEn: 'Saturday Choir & Kabaro Rhythm Rehearsal',
        detailsAm: 'ለወርሃዊ የቅዱስ ሚካኤል መታሰቢያ የሚቀርቡ ሦስት ወረቦችና የዘወትር ምስጋና መዝሙራት ልምምድ።',
        detailsEn: 'Rehearsal of three monthly St. Michael Worreb chants and thanksgiving hymns.',
        status: 'active',
        dateLabel: 'Every Saturday 9:00',
        metricLabel: 'ዕዝል እና ግዕዝ / Ezil & Ge’ez',
        amount: 42,
        ownerName: 'ዲያቆን ተስፋዬ',
      },
      {
        recordType: 'arts_piece',
        titleAm: 'ለጥምቀት በዓል መንፈሳዊ ግጥምና ሥነ-ጥበብ',
        titleEn: 'Epiphany Sacred Poetry & Choral Reading',
        detailsAm: 'በወጣቶች ሥነ-ጥበብ ቡድን የሚቀርብ ሃይማኖታዊ ግጥምና መንፈሳዊ ትረካ ዝግጅት።',
        detailsEn: 'Youth literature team spiritual poetry and dramatized scripture reading script.',
        status: 'planned',
        dateLabel: 'Tir 11, 2019',
        metricLabel: 'አውደ ምሕረት / Main Courtyard',
        amount: 14,
        ownerName: 'እህት ቤተልሔም',
      },
    ],
  },
  hr_admin: {
    id: 'hr_admin',
    code: '03',
    nameAm: 'የሰው ሀብት አስተዳደር ክፍል',
    nameEn: 'Human Resources Administration Department',
    loginSubtitleAm:
      'የአዲስ አባላት ምዝገባን፣ የመገኘት ክትትልን፣ የአገልጋዮች የክፍል ምደባን እና የአባላት መረጃን ለማስተዳደር ይግቡ።',
    loginSubtitleEn:
      'Sign in to review new member registrations, track Sunday attendance, manage department placements, and support member care.',
    capabilitiesAm: [
      'ከኦንላይን የቀረቡ የአባላት ምዝገባዎችን ማጽደቅና ክፍል መመደብ',
      'የቀዳማይ፣ ካዕላይ፣ ሳልሣይ እና ራብዓይ ክፍሎች ሳምንታዊ ተገኝነት መመዝገብ',
      'የአገልጋዮች ስምሪት እና የአዲስ አባላት ትውውቅ መርሐግብር',
    ],
    capabilitiesEn: [
      'Review & approve online member applications and department placements',
      'Log weekly attendance across Kedamay, Kaelay, Salsay, and Rabay classes',
      'Coordinate new member orientation and service team rosters',
    ],
    dutiesAm: [
      'አገልጋዮችን መመዝገብ፣ የግል መረጃቸውን መያዝና ማደራጀት።',
      'አገልጋዮችን በችሎታቸው፣ በፍላጎታቸውና በሙያቸው መሠረት ለክፍሎች እንዲመደቡ ማስተባበር።',
      'የአገልጋዮችን የሥራ ኃላፊነትና የአገልግሎት ድርሻ ግልጽ ማድረግ።',
      'የአገልጋዮችን ተሳትፎ፣ ታማኝነትና የሥራ አፈጻጸም መከታተል።',
      'የአገልጋዮችን ችግሮችና የሥራ ግጭቶች በአግባቡ እንዲፈቱ ማስተባበር።',
      'አዳዲስ አገልጋዮችን ለመቀበልና ለማስለመድ ሥርዓት ማዘጋጀት።',
      'የአገልጋዮችን አቅም ለማሳደግ ከትምህርትና ስልጠና ክፍል ጋር መሥራት።',
    ],
    recordTypes: [
      { value: 'servant_registry', labelAm: 'የአገልጋዮች ምዝገባና የግል መረጃ', labelEn: 'Servant Registry & Profile' },
      { value: 'placement', labelAm: 'በችሎታና በሙያ ለክፍሎች ምደባ', labelEn: 'Talent-Based Placement' },
      { value: 'service_roles', labelAm: 'የሥራ ኃላፊነትና የአገልግሎት ድርሻ', labelEn: 'Role & Service Charter' },
      { value: 'attendance_log', labelAm: 'የተሳትፎ፣ ታማኝነትና አፈጻጸም ክትትል', labelEn: 'Attendance & Performance' },
      { value: 'conflict_resolution', labelAm: 'የችግርና የሥራ ግጭት አፈታት', labelEn: 'Conflict Resolution Log' },
      { value: 'orientation', labelAm: 'የአዳዲስ አገልጋዮች አቀባበልና አቅም ግንባታ', labelEn: 'Onboarding & Capacity Building' },
    ],
    metricLabelHintAm: 'የትምህርት / የአገልግሎት ክፍል (ለምሳሌ፡ ካዕላይ ክፍል)',
    metricLabelHintEn: 'Class Level (e.g., Kedamay / Kaelay)',
    amountLabelAm: 'የተገኙ / የተመደቡ አባላት ብዛት',
    amountLabelEn: 'Members Recorded',
    amountUnitAm: 'አባላት',
    amountUnitEn: 'members',
    starterRecords: [
      {
        recordType: 'attendance_log',
        titleAm: 'የእሑድ ጠዋት መደበኛ ጉባኤ የተገኝነት ሪፖርት',
        titleEn: 'Sunday Morning Gubae Attendance Summary',
        detailsAm: 'በቀዳማይ፣ ካዕላይ፣ ሳልሣይ እና ራብዓይ ክፍሎች የተገኙ ተማሪዎች ጠቅላላ ድምርና ክትትል።',
        detailsEn: 'Combined Sunday attendance count across Kedamay, Kaelay, Salsay, and Rabay classes.',
        status: 'completed',
        dateLabel: 'Hidar 14, 2019',
        metricLabel: 'ሁሉም ክፍሎች / All Fellowships',
        amount: 148,
        ownerName: 'እህት ማርታ',
      },
      {
        recordType: 'orientation',
        titleAm: 'የ2019 አዲስ ተመዝጋቢዎች አቀባበልና ትውውቅ',
        titleEn: '2019 New Member Welcome & Induction',
        detailsAm: 'ለአዲስ አባላት የሰንበት ት/ቤቱ መተዳደሪያ ደንብና የሰባቱ ክፍላት አሠራር ገለጻ።',
        detailsEn: 'Orientation session introducing bylaws and the 7 Category 3 departments.',
        status: 'active',
        dateLabel: 'Hidar 21, 2019',
        metricLabel: 'አዲስ አባላት / New Intake',
        amount: 26,
        ownerName: 'ወንድም ብርሃኑ',
      },
    ],
  },
  program_gubae: {
    id: 'program_gubae',
    code: '04',
    nameAm: 'መርሐ ግብርና ጉባኤያት ክፍል',
    nameEn: 'Program & Assemblies Department',
    loginSubtitleAm:
      'ሳምንታዊ የእሑድ ጉባኤ ቅደም ተከተልን፣ የሰባክያን ምደባን፣ የበዓላት አከባበርንና መንፈሳዊ ጉዞዎችን ለማቀናጀት ይግቡ።',
    loginSubtitleEn:
      'Sign in to organize weekly Gubae runsheets, preacher & choir schedules, feast celebrations, and spiritual pilgrimages.',
    capabilitiesAm: [
      'የእሑድ ጉባኤ ሰዓት፣ ሰባኪ ወንጌል እና የመድረክ መሪ ምደባ',
      'የዓመታዊ ክብረ በዓላትና የመንፈሳዊ ጉዞዎች ዝግጅት',
      'ማስታወቂያዎችንና መርሐግብሮችን ወደ ዋናው ድረ-ገጽ ማተም',
    ],
    capabilitiesEn: [
      'Assign weekly Gubae speakers, moderators, and stage timing',
      'Plan annual parish feast logistics and spiritual pilgrimages',
      'Publish live schedule events directly to the public calendar',
    ],
    dutiesAm: [
      'የዓመት፣ የወርና የሳምንት መርሐ ግብሮችን ማቀድ።',
      'የበዓላት፣ የጉባኤያትና የልዩ መንፈሳዊ ዝግጅቶችን ማደራጀት።',
      'ለመርሐ ግብሮች የሚያስፈልጉ አገልጋዮችንና የሥራ ክፍፍልን ማስተባበር።',
      'የዝግጅት ቦታ፣ ጊዜ፣ የፕሮግራም ቅደም ተከተልና ሌሎች ዝግጅቶችን መከታተል።',
      'ከሌሎች ክፍሎች ጋር በመተባበር መርሐ ግብሮችን በተያዘላቸው ጊዜ ማከናወን።',
      'የተከናወኑ መርሐ ግብሮችን መገምገምና ለቀጣይ ሥራ ማሻሻያ ሐሳብ ማቅረብ።',
    ],
    recordTypes: [
      { value: 'gubae_program', labelAm: 'የዓመት/ወር/ሳምንት መርሐ ግብርና ቅደም ተከተል', labelEn: 'Schedule & Program Runsheet' },
      { value: 'feast_prep', labelAm: 'የበዓላት፣ ጉባኤያትና ልዩ ዝግጅት', labelEn: 'Feast & Assembly Plan' },
      { value: 'servant_allocation', labelAm: 'የአገልጋዮችና የሥራ ክፍፍል ቅንጅት', labelEn: 'Event Staffing & Coordination' },
      { value: 'pilgrimage_plan', labelAm: 'መንፈሳዊ ጉዞና የቦታ ዝግጅት', labelEn: 'Pilgrimage & Venue Prep' },
      { value: 'program_review', labelAm: 'የመርሐ ግብር ግምገማና ማሻሻያ ሐሳብ', labelEn: 'Post-Event Review & Feedback' },
    ],
    metricLabelHintAm: 'ቦታ / አውደ ምሕረት (ለምሳሌ፡ ዋናው አዳራሽ)',
    metricLabelHintEn: 'Venue / Location (e.g., Main Courtyard)',
    amountLabelAm: 'የሚጠበቁ ተሳታፊዎች ብዛት',
    amountLabelEn: 'Expected Attendees',
    amountUnitAm: 'ምእመናን',
    amountUnitEn: 'attendees',
    starterRecords: [
      {
        recordType: 'gubae_program',
        titleAm: 'የመጪው እሑድ ጉባኤ ቅደም ተከተል እና ሰባኪ ምደባ',
        titleEn: 'Next Sunday Gubae Order of Service',
        detailsAm: 'ከ2:00–2:30 ጸሎት፣ 2:30–3:30 ዝማሬ፣ 3:30–4:45 ስብከተ ወንጌል በመምህር ገብረ ሚካኤል።',
        detailsEn: '8:00 AM Prayer, 8:30 AM Choir, 9:30 AM Sermon by Memhir Gebre Mikael.',
        status: 'active',
        dateLabel: 'Sunday 2:00 – 5:30',
        metricLabel: 'ዋናው አዳራሽ / Main Hall',
        amount: 210,
        ownerName: 'ዲያቆን ዳዊት',
      },
      {
        recordType: 'pilgrimage_plan',
        titleAm: 'የደብረ ታቦር አካባቢ ገዳማት መንፈሳዊ ጉዞ ዕቅድ',
        titleEn: 'Annual Regional Monastery Pilgrimage Logistics',
        detailsAm: 'የትራንስፖርት፣ የስንቅ እና የመንፈሳዊ መመሪያ ዝግጅት ከጽ/ቤት ጋር በመተባበር።',
        detailsEn: 'Transport, hospitality, and liturgical coordination with the Executive Secretariat.',
        status: 'planned',
        dateLabel: 'Yekatit 12, 2019',
        metricLabel: '3 አውቶቡሶች / 3 Buses',
        amount: 135,
        ownerName: 'ወንድም ዳንኤል',
      },
    ],
  },
  finance_property: {
    id: 'finance_property',
    code: '05',
    nameAm: 'ሒሳብ እና ንብረት አስተዳደር ክፍል',
    nameEn: 'Finance & Property Administration Department',
    loginSubtitleAm:
      'የሰንበት ት/ቤቱን ገቢና ወጪ መዝገብ፣ የደረሰኝ ቁጥጥርን እና የንብረት ቆጠራን (ከበሮ፣ መጻሕፍት፣ ንዋያት) ለመመዝገብ ይግቡ።',
    loginSubtitleEn:
      'Sign in to manage income & expense vouchers, financial transparency ledgers, and parish Sunday School asset inventory.',
    capabilitiesAm: [
      'የአባላት መዋጮ፣ ስጦታ እና የበጎ አድራጎት ገቢ መዝገብ (በብር)',
      'የተፈቀዱ ወጪዎች እና የደረሰኝ ቁጥር ክትትል',
      'የመዝሙር መሳሪያዎች፣ አልባሳትና መጻሕፍት ንብረት ቆጠራ',
    ],
    capabilitiesEn: [
      'Log member dues, offerings, and project income in ETB',
      'Track authorized expenses with voucher numbers for Audit Council review',
      'Maintain live counts of Kabaro drums, vestments, and library books',
    ],
    dutiesAm: [
      'የድርጅቱን ገቢና ወጪ በሥርዓት መመዝገብ።',
      'የበጀት ዝግጅትና የገንዘብ ወጪ ቁጥጥርን ማስተባበር።',
      'የድርጅቱን ንብረት መመዝገብ፣ መለየትና መጠበቅ።',
      'ንብረት ሲገባና ሲወጣ በተገቢው ሰነድ መመዝገብ።',
      'የሒሳብ ሰነዶችን፣ ደረሰኞችንና የንብረት መዝገቦችን በአግባቡ ማስቀመጥ።',
      'የገቢ፣ ወጪና ንብረት ሪፖርቶችን በየጊዜው ማዘጋጀት።',
      'ግልጽነትንና ተጠያቂነትን በገንዘብና በንብረት አስተዳደር ማረጋገጥ።',
    ],
    recordTypes: [
      { value: 'income', labelAm: 'የገቢ መዝገብ (ETB)', labelEn: 'Income Entry (ETB)' },
      { value: 'expense', labelAm: 'የወጪ መዝገብ (ETB)', labelEn: 'Expense Entry (ETB)' },
      { value: 'budget_control', labelAm: 'የበጀት ዝግጅትና የወጪ ቁጥጥር', labelEn: 'Budget & Expense Control' },
      { value: 'inventory', labelAm: 'የንብረት ምዝገባ፣ ልየታና ጥበቃ', labelEn: 'Property Registry & Care' },
      { value: 'property_io', labelAm: 'ንብረት ሲገባና ሲወጣ ሰነድ (Gate Pass)', labelEn: 'Property In/Out Voucher' },
      { value: 'financial_report', labelAm: 'የገቢ፣ ወጪና ንብረት ሪፖርት', labelEn: 'Periodic Finance & Asset Report' },
    ],
    metricLabelHintAm: 'ደረሰኝ ቁጥር / ሁኔታ (ለምሳሌ፡ ደረሰኝ #104)',
    metricLabelHintEn: 'Voucher / Condition (e.g., Receipt #104)',
    amountLabelAm: 'መጠን (በብር ወይም በንብረት ብዛት)',
    amountLabelEn: 'Amount (ETB) or Asset Qty',
    amountUnitAm: 'ብር / ቁጥር',
    amountUnitEn: 'ETB / Qty',
    starterRecords: [
      {
        recordType: 'income',
        titleAm: 'የሕዳር ወር የአባላት ወርሃዊ መዋጮ እና ስጦታ ገቢ',
        titleEn: 'Hidar Monthly Member Contributions & Offerings',
        detailsAm: 'በይፋዊ ደረሰኝ ተሰብስቦ በሰንበት ት/ቤቱ የባንክ ሒሳብ የገባ ወርሃዊ መዋጮ።',
        detailsEn: 'Verified monthly member contributions deposited into the parish Sunday School account.',
        status: 'completed',
        dateLabel: 'Hidar 15, 2019',
        metricLabel: 'ደረሰኝ #2019-018',
        amount: 18500,
        ownerName: 'ወንድም አበበ',
      },
      {
        recordType: 'expense',
        titleAm: 'ለመዝሙር መሳሪያዎች ጥገና እና ለመጻሕፍት ህትመት ወጪ',
        titleEn: 'Instrument Maintenance & Study Guide Printing',
        detailsAm: 'ለሁለት ከበሮዎች ቆዳ ቅየራ እና ለሕጻናት የጸሎት መማሪያ ቡክሌቶች ህትመት የወጣ።',
        detailsEn: 'Paid for two Kabaro drum repairs and children’s prayer booklet printing.',
        status: 'completed',
        dateLabel: 'Hidar 16, 2019',
        metricLabel: 'ወጪ ሰነድ #PV-09',
        amount: 4200,
        ownerName: 'ወንድም አበበ',
      },
      {
        recordType: 'inventory',
        titleAm: 'የመዝሙር ክፍል ከበሮ፣ ጸናጽል እና የመዘምራን ልብስ ቆጠራ',
        titleEn: 'Choir Instruments & Liturgical Vestments Inventory',
        detailsAm: '6 ከበሮዎች፣ 14 ጸናጽሎች እና 45 የመዘምራን ነጠላና ልብሶች በጥሩ ሁኔታ ላይ ይገኛሉ።',
        detailsEn: '6 Kabaro drums, 14 Tsenatsils, and 45 choir vestments verified in storage.',
        status: 'active',
        dateLabel: 'Hidar 10, 2019',
        metricLabel: 'ሙሉ በሙሉ ጤናማ / Good Condition',
        amount: 65,
        ownerName: 'እህት ትዕግሥት',
      },
    ],
  },
  info_relations: {
    id: 'info_relations',
    code: '06',
    nameAm: 'መረጃ እና የውስጥ ግንኙነት ክፍል',
    nameEn: 'Information & Internal Relations Department',
    loginSubtitleAm:
      'የውስጥ መልዕክቶችን፣ የድረ-ገጽ ማስታወቂያዎችን፣ የፎቶና ድምፅ ማህደሮችን እና ከሰንበት ት/ቤቶች አንድነት ጋር ያለውን ግንኙነት ለመምራት ይግቡ።',
    loginSubtitleEn:
      'Sign in to manage internal circulars, digital media archives, website notices, and Diocese / EOTC GSSU liaison reports.',
    capabilitiesAm: [
      'የውስጥ ደብዳቤዎችንና የአባላት መግለጫዎችን ማዘጋጀት',
      'ከወረዳ እና ከሀገረ ስብከት ጋር የሚደረግ ግንኙነት መመዝገብ',
      'የበዓላት ፎቶ፣ ቪዲዮ እና የድምፅ መዛግብት መዝገብ',
    ],
    capabilitiesEn: [
      'Draft official parish circulars and internal announcements',
      'Log communications with Diocese & EOTC Global Sunday School Union',
      'Catalog photography, audio recordings, and historical documents',
    ],
    dutiesAm: [
      'ከድርጅቱና ከክፍሎቹ የሚወጡ መረጃዎችን መሰብሰብና ማደራጀት።',
      'የውስጥ የመረጃ ልውውጥንና የክፍሎች ግንኙነትን ማስተባበር።',
      'ማስታወቂያዎችን፣ የዜና ዘገባዎችንና የመረጃ ጽሑፎችን ማዘጋጀት።',
      'የፎቶግራፍ፣ የቪዲዮ፣ የግራፊክስ ዲዛይንና የሚዲያ ሥራዎችን ማከናወን።',
      'የድርጅቱን የተከናወኑ ሥራዎችና የመርሐ ግብሮች መረጃ በሥርዓት ማስቀመጥ።',
      'በተፈቀደው ሥርዓት መሠረት መረጃዎችን ለአባላትና ለሕዝብ ማሰራጨት።',
      'የድርጅቱን መልካም ገጽታ የሚያጠናክሩ የመረጃና የሚዲያ ሥራዎችን ማቀድ።',
    ],
    recordTypes: [
      { value: 'circular', labelAm: 'የውስጥ መረጃ ልውውጥና የክፍሎች ግንኙነት', labelEn: 'Internal Info & Liaison' },
      { value: 'public_dispatch', labelAm: 'ማስታወቂያ፣ የዜና ዘገባና ለሕዝብ ማሰራጫ', labelEn: 'News, Notices & Dispatch' },
      { value: 'media_production', labelAm: 'የፎቶግራፍ፣ ቪዲዮ፣ ግራፊክስና ሚዲያ ሥራ', labelEn: 'Photo, Video & Graphics' },
      { value: 'archive_log', labelAm: 'የተከናወኑ ሥራዎችና መርሐ ግብር ማህደር', labelEn: 'Activities & Event Archive' },
      { value: 'union_report', labelAm: 'የአንድነት ግንኙነትና መልካም ገጽታ ዕቅድ', labelEn: 'Union Report & PR Plan' },
    ],
    metricLabelHintAm: 'መድረክ / ተቀባይ (ለምሳሌ፡ ሁሉም አባላት / ወረዳ ቤ/ክ)',
    metricLabelHintEn: 'Channel / Audience (e.g., All Members / Diocese)',
    amountLabelAm: 'የተደረሱ አባላት / ሰነዶች ብዛት',
    amountLabelEn: 'Recipients / Archived Items',
    amountUnitAm: 'ሰነዶች',
    amountUnitEn: 'items',
    starterRecords: [
      {
        recordType: 'union_report',
        titleAm: 'ለደቡብ ጎንደር ሀገረ ስብከት ሰ/ት/ቤቶች አንድነት የሩብ ዓመት ሪፖርት',
        titleEn: 'Quarterly Report to South Gondar Diocese Sunday School Union',
        detailsAm: 'በምድብ ሦስት አጥቢያ መዋቅር መሠረት የተከናወኑ የትምህርት፣ የመዝሙርና የአባላት ሥራዎች ማጠቃለያ።',
        detailsEn: 'Summary of Mideb 3 departmental progress submitted in alignment with EOTC GSSU standards.',
        status: 'completed',
        dateLabel: 'Hidar 18, 2019',
        metricLabel: 'ደብዳቤ #IR-2019-04',
        amount: 12,
        ownerName: 'መምህርት ሰላም',
      },
      {
        recordType: 'archive_log',
        titleAm: 'የሕዳር ቅዱስ ሚካኤል በዓል የፎቶና የዝማሬ ቅጂ ማህደር',
        titleEn: 'Hidar St. Michael Feast Audio & Photo Archive',
        detailsAm: 'በአውደ ምሕረቱ የቀረቡ ወረቦችና የበዓሉ ፎቶግራፎች በመረጃ ክፍል ማህደር ተሰንደዋል።',
        detailsEn: 'High-resolution photography and choir audio recordings cataloged in parish storage.',
        status: 'active',
        dateLabel: 'Hidar 12, 2019',
        metricLabel: 'ዲጂታል ማህደር / Digital Vault',
        amount: 84,
        ownerName: 'ወንድም ሳሙኤል',
      },
    ],
  },
  planning_dev: {
    id: 'planning_dev',
    code: '07',
    nameAm: 'ዕቅድ እና ልማት ክፍል',
    nameEn: 'Planning & Development Department',
    loginSubtitleAm:
      'ዓመታዊ ስልታዊ ዕቅዶችን፣ የአፈጻጸም መለኪያዎችን፣ የበጎ አድራጎት ፕሮጀክቶችን እና የደብሩን የልማት ሥራዎች ለመምራት ይግቡ።',
    loginSubtitleEn:
      'Sign in to steer annual strategic plans, track milestone progress, manage charity outreach, and develop sustainable ministry projects.',
    capabilitiesAm: [
      'ከ2018–2021 ስልታዊ እቅድ ጋር የተጣጣሙ ዓመታዊ ግቦች',
      'የአቅመ ደካሞች ጉብኝት እና የተማሪዎች የትምህርት ቁሳቁስ ድጋፍ',
      'የሰንበት ት/ቤቱ መጻሕፍት ቤትና የገቢ ማስገኛ ልማት ፕሮጀክቶች',
    ],
    capabilitiesEn: [
      'Monitor annual KPIs aligned with the 2018–2021 Strategic Plan',
      'Manage charity sponsorships for elders and parish students',
      'Coordinate library expansion and sustainable development initiatives',
    ],
    dutiesAm: [
      'የድርጅቱን የአጭር፣ የመካከለኛና የረጅም ጊዜ ዕቅዶች ማዘጋጀት።',
      'የልማት ፍላጎቶችንና የሚያስፈልጉ ሀብቶችን መለየት።',
      'አዳዲስ የልማት ፕሮጀክቶችንና የገቢ ማስገኛ ሐሳቦችን ማፍለቅ።',
      'የልማት ሥራዎችን ከሚመለከታቸው ክፍሎች ጋር ማቀድና ማስተባበር።',
      'የተያዙ ዕቅዶች አፈጻጸምን፣ የጊዜ ሰሌዳንና ውጤታማነትን መከታተል።',
      'የልማት ፕሮጀክቶችን ወጪ፣ ጥቅምና ዘላቂነት መገምገም።',
      'በዕቅድ አፈጻጸም ላይ ሪፖርት ማዘጋጀትና ለአመራሩ የማሻሻያ ሐሳብ ማቅረብ።',
    ],
    recordTypes: [
      { value: 'strategic_goal', labelAm: 'የአጭር/መካከለኛ/ረጅም ጊዜ ዕቅድ', labelEn: 'Short/Mid/Long-Term Plan' },
      { value: 'resource_needs', labelAm: 'የልማት ፍላጎትና የሀብት ልየታ', labelEn: 'Needs & Resource Mapping' },
      { value: 'income_project', labelAm: 'የገቢ ማስገኛና ልማት ፕሮጀክት', labelEn: 'Income & Development Project' },
      { value: 'dev_initiative', labelAm: 'የጋራ ልማት ቅንጅትና አፈጻጸም ክትትል', labelEn: 'Joint Dev & Timeline Tracking' },
      { value: 'cost_benefit_review', labelAm: 'የወጪ፣ ጥቅምና ዘላቂነት ግምገማ', labelEn: 'Cost, Benefit & Sustainability' },
      { value: 'charity_project', labelAm: 'የበጎ አድራጎት እና የአፈጻጸም ሪፖርት', labelEn: 'Charity & Executive Report' },
    ],
    metricLabelHintAm: 'ዒላማ / ምዕራፍ (ለምሳሌ፡ 2019 ሩብ 1)',
    metricLabelHintEn: 'Target / Quarter (e.g., 2019 Q1)',
    amountLabelAm: 'የአፈጻጸም መቶኛ (0–100%)',
    amountLabelEn: 'Completion Progress (0–100%)',
    amountUnitAm: '%',
    amountUnitEn: '%',
    starterRecords: [
      {
        recordType: 'strategic_goal',
        titleAm: 'የ2019 ዓ.ም. የመጻሕፍት ቤት እና የግዕዝ ማህደር ማጠናከሪያ ዕቅድ',
        titleEn: '2019 Library & Ge’ez Study Center Expansion',
        detailsAm: '150 አዳዲስ መንፈሳዊ መጻሕፍትን በማሰባሰብ ለተማሪዎች የንባብ አገልግሎትን ማስፋፋት።',
        detailsEn: 'Acquiring 150 canonical & Ge’ez study books to expand weekly student lending.',
        status: 'active',
        dateLabel: '2019 Q1–Q2',
        metricLabel: 'ዒላማ፡ 150 መጻሕፍት',
        amount: 72,
        ownerName: 'ወንድም ዮሐንስ',
      },
      {
        recordType: 'charity_project',
        titleAm: 'ለአቅመ ደካሞችና ለተማሪዎች የበዓል ድጋፍ መርሐግብር',
        titleEn: 'Parish Elders & Student Support Outreach',
        detailsAm: 'በወርሃዊ 12 በቅዱስ ሚካኤል ቀን ለ15 አቅመ ደካማ ወገኖች የሚደረግ ምግብና አልባሳት ድጋፍ።',
        detailsEn: 'Monthly 12th St. Michael charity visits supporting 15 elders and students in need.',
        status: 'active',
        dateLabel: 'Monthly 12th',
        metricLabel: '15 ቤተሰቦች / 15 Families',
        amount: 85,
        ownerName: 'እህት ራሄል',
      },
    ],
  },
};
