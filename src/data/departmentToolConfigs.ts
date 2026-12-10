import { OfficialDepartment } from '../types';

export interface DeptTaskActionPreset {
  recordType: string;
  buttonLabelAm: string;
  defaultTitlePrefix?: string;
  defaultStatus: 'planned' | 'active' | 'completed';
}

export interface DeptFieldSpec {
  titleLabelAm: string;
  titlePlaceholderAm: string;
  detailsLabelAm: string;
  detailsPlaceholderAm: string;
  metricLabelAm: string;
  metricPlaceholderAm: string;
  metricOptions?: string[];
  amountLabelAm: string;
  amountUnitAm: string;
  maxAmount?: number;
  ownerLabelAm: string;
  ownerPlaceholderAm: string;
}

export const DEPARTMENT_QUICK_ACTIONS: Record<OfficialDepartment, DeptTaskActionPreset[]> = {
  education_training: [
    { recordType: 'curriculum', buttonLabelAm: '+ የትምህርት/ስልጠና ዕቅድ', defaultStatus: 'planned' },
    { recordType: 'training_session', buttonLabelAm: '+ የአገልጋዮች/አባላት ስልጠና', defaultStatus: 'active' },
    { recordType: 'quality_tracking', buttonLabelAm: '+ የጥራትና ውጤታማነት ክትትል', defaultStatus: 'completed' },
    { recordType: 'training_materials', buttonLabelAm: '+ የመርጃ ጽሑፍ/ሰነድ', defaultStatus: 'active' },
    { recordType: 'study_circle', buttonLabelAm: '+ የትምህርት አገልግሎት ቅንጅት', defaultStatus: 'active' },
  ],
  mezmur_arts: [
    { recordType: 'rehearsal', buttonLabelAm: '+ የመዘምራን ምደባና ልምምድ', defaultStatus: 'active' },
    { recordType: 'liturgy_prep', buttonLabelAm: '+ የበዓላት/ጉባኤ ዝማሬ', defaultStatus: 'planned' },
    { recordType: 'talent_scouting', buttonLabelAm: '+ ችሎታ ያለው አባል መዝግብ', defaultStatus: 'active' },
    { recordType: 'arts_piece', buttonLabelAm: '+ የሥነ-ጥበብ ሥራ', defaultStatus: 'planned' },
    { recordType: 'instrument_care', buttonLabelAm: '+ የመሣሪያ አያያዝና ጥበቃ', defaultStatus: 'active' },
  ],
  hr_admin: [
    { recordType: 'servant_registry', buttonLabelAm: '+ አገልጋይ መዝግብ', defaultStatus: 'active' },
    { recordType: 'placement', buttonLabelAm: '+ ለክፍል መድብ', defaultStatus: 'active' },
    { recordType: 'service_roles', buttonLabelAm: '+ የሥራ ኃላፊነት/ድርሻ ስጥ', defaultStatus: 'active' },
    { recordType: 'attendance_log', buttonLabelAm: '+ ተሳትፎና አፈጻጸም መዝግብ', defaultStatus: 'completed' },
    { recordType: 'conflict_resolution', buttonLabelAm: '+ የችግር/ግጭት አፈታት መዝግብ', defaultStatus: 'active' },
    { recordType: 'orientation', buttonLabelAm: '+ አዲስ አገልጋይ አቀባበል/ስልጠና', defaultStatus: 'planned' },
  ],
  program_gubae: [
    { recordType: 'gubae_program', buttonLabelAm: '+ የዓመት/ወር/ሳምንት ዕቅድ', defaultStatus: 'planned' },
    { recordType: 'feast_prep', buttonLabelAm: '+ የበዓል/ጉባኤ ዝግጅት', defaultStatus: 'active' },
    { recordType: 'servant_allocation', buttonLabelAm: '+ የአገልጋዮች ሥራ ክፍፍል', defaultStatus: 'active' },
    { recordType: 'pilgrimage_plan', buttonLabelAm: '+ ቦታ/ሰዓት/ልዩ መርሐግብር', defaultStatus: 'planned' },
    { recordType: 'program_review', buttonLabelAm: '+ የመርሐግብር ግምገማና ማሻሻያ', defaultStatus: 'completed' },
  ],
  finance_property: [
    { recordType: 'income', buttonLabelAm: '+ ገቢ መዝግብ (ETB)', defaultStatus: 'completed' },
    { recordType: 'expense', buttonLabelAm: '+ ወጪ መዝግብ (ETB)', defaultStatus: 'completed' },
    { recordType: 'budget_control', buttonLabelAm: '+ በጀትና ወጪ ቁጥጥር', defaultStatus: 'active' },
    { recordType: 'inventory', buttonLabelAm: '+ ንብረት መዝግብ', defaultStatus: 'active' },
    { recordType: 'property_io', buttonLabelAm: '+ ንብረት መግቢያ/መውጫ ሰነድ', defaultStatus: 'active' },
    { recordType: 'financial_report', buttonLabelAm: '+ የገቢ/ወጪ/ንብረት ሪፖርት', defaultStatus: 'completed' },
  ],
  info_relations: [
    { recordType: 'circular', buttonLabelAm: '+ ከክፍላት መረጃ/ውስጥ ልውውጥ', defaultStatus: 'active' },
    { recordType: 'public_dispatch', buttonLabelAm: '+ ማስታወቂያ/ዜና ዘገባ', defaultStatus: 'completed' },
    { recordType: 'media_production', buttonLabelAm: '+ ፎቶ/ቪዲዮ/ግራፊክስ ሥራ', defaultStatus: 'active' },
    { recordType: 'archive_log', buttonLabelAm: '+ የተከናወኑ ሥራዎች ማህደር', defaultStatus: 'completed' },
    { recordType: 'union_report', buttonLabelAm: '+ ለሕዝብ ማሰራጫ/ገጽታ ዕቅድ', defaultStatus: 'planned' },
  ],
  planning_dev: [
    { recordType: 'strategic_goal', buttonLabelAm: '+ አጭር/መካከለኛ/ረጅም ዕቅድ', defaultStatus: 'active' },
    { recordType: 'resource_needs', buttonLabelAm: '+ የልማት ፍላጎትና ሀብት ልየታ', defaultStatus: 'planned' },
    { recordType: 'income_project', buttonLabelAm: '+ የገቢ ማስገኛ/ልማት ፕሮጀክት', defaultStatus: 'active' },
    { recordType: 'dev_initiative', buttonLabelAm: '+ ከክፍላት ጋር የጋራ ልማት', defaultStatus: 'active' },
    { recordType: 'cost_benefit_review', buttonLabelAm: '+ ወጪ፣ ጥቅምና ዘላቂነት ግምገማ', defaultStatus: 'completed' },
    { recordType: 'charity_project', buttonLabelAm: '+ ለአመራር የአፈጻጸም ሪፖርት', defaultStatus: 'completed' },
  ],
};

const ALL_SEVEN_DEPT_NAMES = [
  'ትምህርትና ስልጠና ክፍል',
  'መዝሙርና ሥነ ጥበብ ክፍል',
  'የሰው ሀብት አስተዳደር ክፍል',
  'መርሐ ግብርና ጉባኤያት ክፍል',
  'ሒሳብና ንብረት ክፍል',
  'መረጃና ውስጥ ግንኙነት ክፍል',
  'ዕቅድና ልማት ክፍል',
];

export function getDeptFieldSpec(dept: OfficialDepartment, recordType: string): DeptFieldSpec {
  if (dept === 'hr_admin') {
    if (recordType === 'servant_registry' || recordType === 'placement' || recordType === 'service_roles') {
      return {
        titleLabelAm: 'የአገልጋዩ ሙሉ ስም እና ክርስትና ስም *',
        titlePlaceholderAm: 'ለምሳሌ፡ ዲያቆን ዳዊት ተስፋዬ (ወልደ ሚካኤል)',
        detailsLabelAm: 'ስልክ፣ ሙያ/ችሎታ፣ ፍላጎት እና የተሰጠው የሥራ ኃላፊነት *',
        detailsPlaceholderAm: 'ስልክ: 09... | ችሎታ/ሙያ: ... | የተመደበበት ድርሻና ኃላፊነት: ...',
        metricLabelAm: 'የሚመደብበት / የሚያገለግልበት ክፍል',
        metricPlaceholderAm: 'ክፍል ይምረጡ...',
        metricOptions: ALL_SEVEN_DEPT_NAMES,
        amountLabelAm: 'የተሳትፎ / የአፈጻጸም ነጥብ (0–100)',
        amountUnitAm: '%',
        maxAmount: 100,
        ownerLabelAm: 'የመዘገበው የሰው ሀብት አስተባባሪ *',
        ownerPlaceholderAm: 'የአስተባባሪ ስም',
      };
    }
    if (recordType === 'conflict_resolution') {
      return {
        titleLabelAm: 'የችግሩ / የሥራ ግጭቱ ርዕስ *',
        titlePlaceholderAm: 'ጉዳዩን በአጭሩ ይግለጹ',
        detailsLabelAm: 'የጉዳዩ ዝርዝር፣ የማስታረቅ ሂደት እና የተሰጠ ውሳኔ *',
        detailsPlaceholderAm: 'ችግሩ እንዴት እንደተፈታና የቀጣይ ስምምነትን ይጻፉ...',
        metricLabelAm: 'የሚመለከተው ክፍል / ወገን',
        metricPlaceholderAm: 'ክፍል ይምረጡ...',
        metricOptions: ['ሁሉም ክፍሎች / አጠቃላይ', ...ALL_SEVEN_DEPT_NAMES],
        amountLabelAm: 'የተሳተፉ አካላት ብዛት',
        amountUnitAm: 'ሰዎች',
        ownerLabelAm: 'አስታራቂ / ጉዳዩን የያዘ አስተባባሪ *',
        ownerPlaceholderAm: 'የኃላፊ ስም',
      };
    }
    return {
      titleLabelAm: 'የተሳትፎ / የአቀባበል / የቅንጅት ርዕስ *',
      titlePlaceholderAm: 'ለምሳሌ፡ የ2019 አዲስ አገልጋዮች አቀባበልና ከትምህርት ክፍል ጋር ስልጠና',
      detailsLabelAm: 'ዝርዝር የአፈጻጸም፣ የታማኝነት ክትትል ወይም የስልጠና ቅንጅት መረጃ *',
      detailsPlaceholderAm: 'ዝርዝሩን እዚህ ይጻፉ...',
      metricLabelAm: 'ክፍል / ቡድን',
      metricPlaceholderAm: 'ለምሳሌ፡ ሁሉም ክፍሎች',
      metricOptions: ['ሁሉም ክፍሎች', ...ALL_SEVEN_DEPT_NAMES],
      amountLabelAm: 'የአገልጋዮች ብዛት',
      amountUnitAm: 'አገልጋዮች',
      ownerLabelAm: 'አስተባባሪ ስም *',
      ownerPlaceholderAm: 'የአስተባባሪ ስም',
    };
  }

  if (dept === 'finance_property') {
    if (recordType === 'inventory' || recordType === 'property_io') {
      return {
        titleLabelAm: 'የንብረቱ ስም እና መለያ ቁጥር *',
        titlePlaceholderAm: 'ለምሳሌ፡ ከበሮ #02 ወይም የመዘምራን አልባሳት',
        detailsLabelAm: 'የንብረቱ ዝርዝር መግለጫ እና የርክክብ/ጥበቃ ማስታወሻ *',
        detailsPlaceholderAm: 'ንብረቱ የት እንደገባ/እንደወጣ እና ያለበትን ሁኔታ ይጻፉ...',
        metricLabelAm: 'የእንቅስቃሴ ዓይነት እና ሁኔታ',
        metricPlaceholderAm: 'ሁኔታ ይምረጡ...',
        metricOptions: [
          'የገባ (Check-In) · በጥሩ ሁኔታ',
          'የወጣ (Check-Out) · በአገልግሎት ላይ',
          'የወጣ (Check-Out) · ለጥገና',
          'ቋሚ ንብረት · በክምችት ጤናማ',
        ],
        amountLabelAm: 'የንብረት ብዛት (ቁጥር) *',
        amountUnitAm: 'ዕቃ/ቁጥር',
        ownerLabelAm: 'ተረካቢ / መላሽ / ንብረት ጠባቂ *',
        ownerPlaceholderAm: 'የወሰደው ወይም የመለሰው ስም',
      };
    }
    return {
      titleLabelAm:
        recordType === 'income'
          ? 'የገቢው ምንጭ እና ርዕስ *'
          : recordType === 'expense'
          ? 'የወጪው ምክንያት እና ርዕስ *'
          : 'የበጀት / የሒሳብ ሪፖርት ርዕስ *',
      titlePlaceholderAm: 'ለምሳሌ፡ የወሩ የአባላት መዋጮ / ለመዝሙር መሣሪያ ጥገና',
      detailsLabelAm: 'የሒሳብ ሰነድ ዝርዝር፣ የበጀት አርዕስት እና ግልጽነት ማረጋገጫ *',
      detailsPlaceholderAm: 'ዝርዝር መግለጫውን ይጻፉ...',
      metricLabelAm: 'የደረሰኝ / የሰነድ ቁጥር',
      metricPlaceholderAm: 'ለምሳሌ፡ ደረሰኝ #2019-045 / PV-12',
      amountLabelAm: 'የገንዘብ መጠን (በብር ETB) *',
      amountUnitAm: 'ETB',
      ownerLabelAm: 'ገቢ/ወጪ የፈጸመው ኃላፊ *',
      ownerPlaceholderAm: 'የገንዘብ ያዥ / ተቀባይ ስም',
    };
  }

  if (dept === 'mezmur_arts') {
    if (recordType === 'talent_scouting') {
      return {
        titleLabelAm: 'ተሰጥኦ ያለው አባል ሙሉ ስም *',
        titlePlaceholderAm: 'ለምሳሌ፡ ወንድም ዮናታን / እህት ማርያም',
        detailsLabelAm: 'ስልክ ቁጥር፣ የልምምድ ፍላጎት እና የተሰጠው ማበረታቻ/ምደባ *',
        detailsPlaceholderAm: 'ችሎታውን፣ ስልኩን እና በየትኛው ቡድን እንደተካተተ ይጻፉ...',
        metricLabelAm: 'የችሎታ ዘርፍ',
        metricPlaceholderAm: 'ዘርፍ ይምረጡ...',
        metricOptions: ['ድምፅና ዝማሬ', 'ከበሮና ጸናጽል', 'በገና / ክራር', 'መንፈሳዊ ግጥምና ሥነ-ጽሑፍ', 'መንፈሳዊ ድራማና ትረካ'],
        amountLabelAm: 'የዝግጁነት / የተሳትፎ ደረጃ (0–100)',
        amountUnitAm: '%',
        maxAmount: 100,
        ownerLabelAm: 'ያገኘው / ያበረታታው አስተባባሪ *',
        ownerPlaceholderAm: 'የአስተባባሪ ስም',
      };
    }
    if (recordType === 'instrument_care') {
      return {
        titleLabelAm: 'የመዝሙር መሣሪያ / መገልገያ ስም *',
        titlePlaceholderAm: 'ለምሳሌ፡ ከበሮ፣ ጸናጽል፣ መቋሚያ፣ የድራማ አልባሳት',
        detailsLabelAm: 'የአጠቃቀም መመሪያ እና የጥበቃ/ጥገና ሁኔታ *',
        detailsPlaceholderAm: 'የመሣሪያውን ሁኔታና የአጠባበቅ ማስታወሻ ይጻፉ...',
        metricLabelAm: 'የመሣሪያው ሁኔታ',
        metricPlaceholderAm: 'ሁኔታ ይምረጡ...',
        metricOptions: ['በጥሩ ሁኔታ ላይ', 'በልምምድ አገልግሎት ላይ', 'ጥገና የሚያስፈልገው'],
        amountLabelAm: 'ብዛት *',
        amountUnitAm: 'መሣሪያዎች',
        ownerLabelAm: 'ተረካቢ / ጠባቂ ስም *',
        ownerPlaceholderAm: 'የንብረት ተረካቢ ስም',
      };
    }
    return {
      titleLabelAm: 'የልምምድ / የዝማሬ / የሥነ-ጥበብ ርዕስ *',
      titlePlaceholderAm: 'ለምሳሌ፡ የቅዳሜ መደበኛ ልምምድ / የበዓል ወረብ ዝግጅት',
      detailsLabelAm: 'የመዘምራን ምደባ፣ የመዝሙራት ዝርዝር ወይም የሥነ-ጥበብ ይዘት *',
      detailsPlaceholderAm: 'ዝርዝሩን እዚህ ይጻፉ...',
      metricLabelAm: 'የዜማ ስልት / በዓል / ዝግጅት',
      metricPlaceholderAm: 'ለምሳሌ፡ ግዕዝ / ዕዝል / ሕዳር ሚካኤል',
      amountLabelAm: 'የተሳታፊ መዘምራን ብዛት *',
      amountUnitAm: 'መዘምራን',
      ownerLabelAm: 'መሪ / አስተባባሪ *',
      ownerPlaceholderAm: 'የዜማ መምህር / አስተባባሪ ስም',
    };
  }

  if (dept === 'program_gubae') {
    return {
      titleLabelAm:
        recordType === 'program_review'
          ? 'የተገመገመው መርሐ ግብር ርዕስ *'
          : 'የመርሐ ግብር / የጉባኤ / የበዓል ርዕስ *',
      titlePlaceholderAm: 'ለምሳሌ፡ የእሑድ መደበኛ ጉባኤ / የታኅሣሥ ገብርኤል ጉባኤ',
      detailsLabelAm:
        recordType === 'program_review'
          ? 'የፕሮግራሙ ግምገማ፣ ጠንካራ ጎኖች እና ለቀጣይ የማሻሻያ ሐሳብ *'
          : 'የፕሮግራም ቅደም ተከተል፣ የአገልጋዮች ሥራ ክፍፍል እና የትብብር ዝርዝር *',
      detailsPlaceholderAm: 'ቅደም ተከተል (ሰዓት በሰዓት)፣ ሰባኪ፣ መድረክ መሪና ተባባሪ ክፍሎችን ይጻፉ...',
      metricLabelAm: 'ቦታ፣ ሰዓት እና የዕቅድ ወቅት',
      metricPlaceholderAm: 'ለምሳሌ፡ ዋናው አውደ ምሕረት · ሳምንታዊ',
      metricOptions: ['ሳምንታዊ መርሐግብር · ዋናው አዳራሽ', 'ወርሃዊ ጉባኤ · አውደ ምሕረት', 'ዓመታዊ ክብረ በዓል', 'ልዩ መንፈሳዊ ጉዞ / ጉባኤ'],
      amountLabelAm:
        recordType === 'program_review' ? 'የፕሮግራም ውጤታማነት ነጥብ (0–100)' : 'የሚጠበቁ / የተገኙ ተሳታፊዎች ብዛት',
      amountUnitAm: recordType === 'program_review' ? '%' : 'ምእመናን',
      maxAmount: recordType === 'program_review' ? 100 : undefined,
      ownerLabelAm: 'የመርሐ ግብር አስተባባሪ / መድረክ መሪ *',
      ownerPlaceholderAm: 'የአስተባባሪ ስም',
    };
  }

  if (dept === 'info_relations') {
    return {
      titleLabelAm: 'የመረጃ / የማስታወቂያ / የሚዲያ ሥራ ርዕስ *',
      titlePlaceholderAm: 'ለምሳሌ፡ የበዓሉ የፎቶ/ቪዲዮ ዘገባ / የክፍላት ወርሃዊ መረጃ',
      detailsLabelAm: 'ሙሉ የመረጃ ይዘት፣ የዜና ዘገባ ወይም የሚዲያ ሥራ ዝርዝር *',
      detailsPlaceholderAm: 'ዝርዝር ጽሑፉን፣ የፎቶ/ቪዲዮ ማህደር አድራሻ ወይም የማስታወቂያ ቃል ይጻፉ...',
      metricLabelAm: 'መድረክ / የመረጃ ዓይነት',
      metricPlaceholderAm: 'መድረክ ይምረጡ...',
      metricOptions: [
        'የውስጥ ክፍላት የመረጃ ልውውጥ',
        'ማስታወቂያ እና የዜና ዘገባ (ለአባላት)',
        'ፎቶ፣ ቪዲዮ እና ግራፊክስ ዲዛይን',
        'ለሕዝብ የተሰራጨ (በተፈቀደ ሥርዓት)',
        'የተከናወኑ ሥራዎች ዲጂታል ማህደር',
      ],
      amountLabelAm: 'የፋይሎች / የተደረሱ አባላት ብዛት',
      amountUnitAm: 'ሰነዶች/ፋይሎች',
      ownerLabelAm: 'አዘጋጅ / የሚዲያ ባለሙያ *',
      ownerPlaceholderAm: 'የአዘጋጅ ስም',
    };
  }

  if (dept === 'planning_dev') {
    return {
      titleLabelAm: 'የዕቅዱ / የፕሮጀክቱ / የግምገማው ርዕስ *',
      titlePlaceholderAm: 'ለምሳሌ፡ የ2019 የገቢ ማስገኛ መጻሕፍት ሽያጭ / የአጭር ጊዜ የንባብ ቤት ዕቅድ',
      detailsLabelAm: 'የልማት ፍላጎት፣ የሚሳተፉ ክፍሎች፣ ወጪና ጥቅም ወይም ለአመራር ማሻሻያ ሐሳብ *',
      detailsPlaceholderAm: 'ዝርዝር ዓላማውን፣ የሚያስፈልገውን ሀብት፣ ዘላቂነቱንና ውጤቱን ይጻፉ...',
      metricLabelAm: 'የዕቅድ አድማስ እና የሚመለከተው ክፍል',
      metricPlaceholderAm: 'አድማስ ይምረጡ...',
      metricOptions: [
        'የአጭር ጊዜ ዕቅድ (እስከ 3 ወር)',
        'የመካከለኛ ጊዜ ዕቅድ (6 ወር–1 ዓመት)',
        'የረጅም ጊዜ ዕቅድ (2–5 ዓመት)',
        'የገቢ ማስገኛ ልማት ፕሮጀክት',
        'ወጪ፣ ጥቅምና ዘላቂነት ግምገማ',
      ],
      amountLabelAm: 'የአፈጻጸም መቶኛ (0–100%) *',
      amountUnitAm: '%',
      maxAmount: 100,
      ownerLabelAm: 'የፕሮጀክቱ / የዕቅዱ ኃላፊ *',
      ownerPlaceholderAm: 'የኃላፊ ስም',
    };
  }

  // education_training
  return {
    titleLabelAm: 'የትምህርት ዕቅድ / ስልጠና / መርጃ ሰነድ ርዕስ *',
    titlePlaceholderAm: 'ለምሳሌ፡ የአገልጋዮች የማስተማር ክህሎት ስልጠና / የጥራት ግምገማ',
    detailsLabelAm: 'የዕቅድ፣ የስልጠና ሂደት፣ የጥራት ክትትል ወይም የቅንጅት ዝርዝር *',
    detailsPlaceholderAm: 'ዝርዝሩን እዚህ ይጻፉ...',
    metricLabelAm: 'ክፍል / የትምህርት ደረጃ',
    metricPlaceholderAm: 'ክፍል ይምረጡ...',
    metricOptions: ['ቀዳማይ ክፍል', 'ካዕላይ ክፍል', 'ሳልሣይ ክፍል', 'ራብዓይ ክፍል', 'ለአገልጋዮችና መምህራን', 'ሁሉም ክፍሎች'],
    amountLabelAm:
      recordType === 'quality_tracking' ? 'የጥራትና ውጤታማነት ነጥብ (0–100)' : 'የተሳታፊዎች / ሰነዶች ብዛት',
    amountUnitAm: recordType === 'quality_tracking' ? '%' : 'ተሳታፊዎች',
    maxAmount: recordType === 'quality_tracking' ? 100 : undefined,
    ownerLabelAm: 'አሰልጣኝ / አዘጋጅ / ተከታታይ *',
    ownerPlaceholderAm: 'የመምህር ወይም አስተባባሪ ስም',
  };
}

export function formatRecordAmountUnit(
  dept: OfficialDepartment,
  recordType: string,
  defaultUnitAm: string
): string {
  const spec = getDeptFieldSpec(dept, recordType);
  return spec.amountUnitAm || defaultUnitAm;
}

export type ResponsibilityStatus = 'pending' | 'in_progress' | 'completed';

export const RESPONSIBILITY_STATUS_META: Record<
  ResponsibilityStatus,
  { labelAm: string; labelEn: string; badgeClass: string; dotClass: string }
> = {
  pending: {
    labelAm: 'በመጠባበቅ ላይ (Pending)',
    labelEn: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    dotClass: 'bg-amber-500',
  },
  in_progress: {
    labelAm: 'በሂደት ላይ (In Progress)',
    labelEn: 'In Progress',
    badgeClass: 'bg-[#0B53A6]/10 text-[#0B53A6] border-[#0B53A6]/30',
    dotClass: 'bg-[#0B53A6]',
  },
  completed: {
    labelAm: 'ተጠናቋል (Completed)',
    labelEn: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    dotClass: 'bg-emerald-600',
  },
};

export interface DeptDutyDetail {
  dutyNumber: number;
  dutyTextAm: string;
  linkedRecordType: string;
  guidanceAm: string;
  defaultStatus: 'planned' | 'active' | 'completed';
  status: ResponsibilityStatus;
}

export const DEPT_DUTY_DETAILS: Record<OfficialDepartment, DeptDutyDetail[]> = {
  education_training: [
    {
      dutyNumber: 1,
      dutyTextAm: 'የትምህርትና የስልጠና ዕቅድ ማዘጋጀትና ማስፈጸም።',
      linkedRecordType: 'curriculum',
      guidanceAm: 'የየክፍሉን ሥርዓተ ትምህርት፣ የዓመት መርሐ ግብርና የማስፈጸሚያ የጊዜ ሰሌዳ እዚህ ይመዘገባሉ።',
      defaultStatus: 'planned',
      status: 'pending',
    },
    {
      dutyNumber: 2,
      dutyTextAm: 'ለአገልጋዮችና ለአባላት የእውቀትና የክህሎት ማሻሻያ ስልጠናዎችን ማዘጋጀት።',
      linkedRecordType: 'training_session',
      guidanceAm: 'የአሰልጣኞችና የአገልጋዮች ሴሚናር፣ የተሳታፊ ብዛትና የስልጠና ውጤቶች ክትትል።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 3,
      dutyTextAm: 'የትምህርት ፕሮግራሞችንና የስልጠና ሂደቶችን ማስተባበር።',
      linkedRecordType: 'training_session',
      guidanceAm: 'በመካሄድ ላይ ያሉ የትምህርት ፕሮግራሞችና የመምህራን ድልድል ቅንጅት።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 4,
      dutyTextAm: 'የትምህርት ጥራትና የስልጠና ውጤታማነትን መከታተል።',
      linkedRecordType: 'quality_tracking',
      guidanceAm: 'የመምህራን ግምገማ፣ የተማሪዎች መረዳት ደረጃ (%) እና የጥራት ማሻሻያ ነጥቦች።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 5,
      dutyTextAm: 'የትምህርት መርጃ ጽሑፎችንና የስልጠና ሰነዶችን ማዘጋጀትና ማሰባሰብ።',
      linkedRecordType: 'training_materials',
      guidanceAm: 'መጻሕፍት፣ ማስታወሻዎች፣ ሞጁሎችና የማጣቀሻ ሰነዶች ማሰባሰቢያ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 6,
      dutyTextAm: 'የሰንበት ትምህርትና ሌሎች የትምህርት አገልግሎቶችን ከሚመለከታቸው አካላት ጋር ማስተባበር።',
      linkedRecordType: 'study_circle',
      guidanceAm: 'ከሰባክያን፣ ከወላጆችና ከሌሎች ክፍሎች ጋር የሚደረግ የጋራ የትምህርት ቅንጅት።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
  ],
  mezmur_arts: [
    {
      dutyNumber: 1,
      dutyTextAm: 'የመዝሙርና የሥነ ጥበብ አገልግሎቶችን ማቀድና ማስተባበር።',
      linkedRecordType: 'rehearsal',
      guidanceAm: 'ሳምንታዊና ወርሃዊ የዝማሬና የሥነ ጥበብ አገልግሎት አጠቃላይ ዕቅድና ቅንጅት።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 2,
      dutyTextAm: 'የመዘምራንን ምደባ፣ ልምምድና የአገልግሎት ዝግጅት ማደራጀት።',
      linkedRecordType: 'rehearsal',
      guidanceAm: 'የልምምድ ሰዓት፣ የከበሮ/ጸናጽል አጋዥ ምደባና የመዘምራን ተገኝነት ክትትል።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 3,
      dutyTextAm: 'ለበዓላት፣ ለጉባኤያትና ለልዩ መርሐ ግብሮች የመዝሙር ዝግጅት ማከናወን።',
      linkedRecordType: 'liturgy_prep',
      guidanceAm: 'ለክብረ በዓላት፣ ለጉባኤያትና ለልዩ መንፈሳዊ ፕሮግራሞች የሚቀርቡ ወረቦችና መዝሙራት።',
      defaultStatus: 'planned',
      status: 'pending',
    },
    {
      dutyNumber: 4,
      dutyTextAm: 'የመዝሙርና የሥነ ጥበብ ችሎታ ያላቸውን አባላት ማፈላለግና ማበረታታት።',
      linkedRecordType: 'talent_scouting',
      guidanceAm: 'በድምፅ፣ በዜማ መሣሪያ፣ በግጥምና በሥነ-ጥበብ ተሰጥኦ ያላቸውን አባላት መለየትና ማሳደግ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 5,
      dutyTextAm: 'መንፈሳዊ ይዘት ያላቸውን የሥነ ጥበብ ሥራዎች ማዘጋጀትና ማስተዋወቅ።',
      linkedRecordType: 'arts_piece',
      guidanceAm: 'ሃይማኖታዊ ግጥሞች፣ መንፈሳዊ ትረካዎችና የሥነ-ጥበብ ዝግጅቶች ዝግጅት።',
      defaultStatus: 'planned',
      status: 'pending',
    },
    {
      dutyNumber: 6,
      dutyTextAm: 'የመዝሙር መሣሪያዎችንና የሥነ ጥበብ መገልገያዎችን በአግባቡ መጠቀምና መጠበቅ።',
      linkedRecordType: 'instrument_care',
      guidanceAm: 'የከበሮ፣ ጸናጽል፣ መቋሚያ፣ በገና እና የአልባሳት ቆጠራና የጥገና ክትትል።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
  ],
  hr_admin: [
    {
      dutyNumber: 1,
      dutyTextAm: 'አገልጋዮችን መመዝገብ፣ የግል መረጃቸውን መያዝና ማደራጀት።',
      linkedRecordType: 'servant_registry',
      guidanceAm: 'የአገልጋዮች ሙሉ ስም፣ የክርስትና ስም፣ አድራሻ፣ ሙያና የግል መረጃ መዝገብ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 2,
      dutyTextAm: 'አገልጋዮችን በችሎታቸው፣ በፍላጎታቸውና በሙያቸው መሠረት ለክፍሎች እንዲመደቡ ማስተባበር።',
      linkedRecordType: 'placement',
      guidanceAm: 'እያንዳንዱ አገልጋይ በችሎታው መሠረት ወደ 7ቱ ክፍላት የሚመደብበት ሂደት።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 3,
      dutyTextAm: 'የአገልጋዮችን የሥራ ኃላፊነትና የአገልግሎት ድርሻ ግልጽ ማድረግ።',
      linkedRecordType: 'service_roles',
      guidanceAm: 'የአገልግሎት መግለጫ፣ የተግባር ክፍፍልና የኃላፊነት ደረጃ ሰነድ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 4,
      dutyTextAm: 'የአገልጋዮችን ተሳትፎ፣ ታማኝነትና የሥራ አፈጻጸም መከታተል።',
      linkedRecordType: 'attendance_log',
      guidanceAm: 'የሳምንታዊ ጉባኤና የክፍል ተገኝነት፣ የታማኝነትና የአፈጻጸም ግምገማ።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 5,
      dutyTextAm: 'የአገልጋዮችን ችግሮችና የሥራ ግጭቶች በአግባቡ እንዲፈቱ ማስተባበር።',
      linkedRecordType: 'conflict_resolution',
      guidanceAm: 'የአገልግሎት ወቅት ችግሮች፣ የምክርና የማስታረቅ ሂደቶችና የውሳኔ ማህደር።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 6,
      dutyTextAm: 'አዳዲስ አገልጋዮችን ለመቀበልና ለማስለመድ ሥርዓት ማዘጋጀት።',
      linkedRecordType: 'orientation',
      guidanceAm: 'የአዲስ አገልጋዮች የአቀባበል ፕሮግራምና የመተዳደሪያ ደንብ ትውውቅ።',
      defaultStatus: 'planned',
      status: 'pending',
    },
    {
      dutyNumber: 7,
      dutyTextAm: 'የአገልጋዮችን አቅም ለማሳደግ ከትምህርትና ስልጠና ክፍል ጋር መሥራት።',
      linkedRecordType: 'orientation',
      guidanceAm: 'ከትምህርትና ስልጠና ክፍል ጋር በጋራ የሚዘጋጁ የአቅም ግንባታ መርሐ ግብሮች።',
      defaultStatus: 'planned',
      status: 'pending',
    },
  ],
  program_gubae: [
    {
      dutyNumber: 1,
      dutyTextAm: 'የዓመት፣ የወርና የሳምንት መርሐ ግብሮችን ማቀድ።',
      linkedRecordType: 'gubae_program',
      guidanceAm: 'የእሑድ መደበኛ ጉባኤና የወቅቱ መርሐ ግብር የጊዜ ሰሌዳ ዝግጅት።',
      defaultStatus: 'planned',
      status: 'pending',
    },
    {
      dutyNumber: 2,
      dutyTextAm: 'የበዓላት፣ የጉባኤያትና የልዩ መንፈሳዊ ዝግጅቶችን ማደራጀት።',
      linkedRecordType: 'feast_prep',
      guidanceAm: 'የዓመታዊ ክብረ በዓላት፣ የዐውደ ምሕረት ጉባኤያትና የልዩ መድረኮች ዝግጅት።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 3,
      dutyTextAm: 'ለመርሐ ግብሮች የሚያስፈልጉ አገልጋዮችንና የሥራ ክፍፍልን ማስተባበር።',
      linkedRecordType: 'servant_allocation',
      guidanceAm: 'የሰባኪ፣ የመድረክ መሪ፣ የመዘምራንና የአስተናጋጆች ድልድል።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 4,
      dutyTextAm: 'የዝግጅት ቦታ፣ ጊዜ፣ የፕሮግራም ቅደም ተከተልና ሌሎች ዝግጅቶችን መከታተል።',
      linkedRecordType: 'pilgrimage_plan',
      guidanceAm: 'የአዳራሽ፣ የድምፅ መሣሪያ፣ የጉዞ መስመርና የፕሮግራም ቅደም ተከተል ክትትል።',
      defaultStatus: 'planned',
      status: 'pending',
    },
    {
      dutyNumber: 5,
      dutyTextAm: 'ከሌሎች ክፍሎች ጋር በመተባበር መርሐ ግብሮችን በተያዘላቸው ጊዜ ማከናወን።',
      linkedRecordType: 'feast_prep',
      guidanceAm: 'ከመዝሙር፣ ከመረጃና ከትምህርት ክፍሎች ጋር በጋራ የሚፈጸም የጊዜ አጠባበቅ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 6,
      dutyTextAm: 'የተከናወኑ መርሐ ግብሮችን መገምገምና ለቀጣይ ሥራ ማሻሻያ ሐሳብ ማቅረብ።',
      linkedRecordType: 'program_review',
      guidanceAm: 'ከእያንዳንዱ ጉባኤ በኋላ የሚሰጥ ግምገማና ለቀጣይ ዝግጅት ማሻሻያ ነጥብ።',
      defaultStatus: 'completed',
      status: 'completed',
    },
  ],
  finance_property: [
    {
      dutyNumber: 1,
      dutyTextAm: 'የድርጅቱን ገቢና ወጪ በሥርዓት መመዝገብ።',
      linkedRecordType: 'income',
      guidanceAm: 'የአባላት መዋጮ፣ ስጦታ፣ የበጎ አድራጎት ገቢና የተፈቀዱ ወጪዎች በETB።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 2,
      dutyTextAm: 'የበጀት ዝግጅትና የገንዘብ ወጪ ቁጥጥርን ማስተባበር።',
      linkedRecordType: 'budget_control',
      guidanceAm: 'የክፍላት የበጀት ጥያቄዎችን ማመጣጠንና የወጪ ገደብ ቁጥጥር ማድረግ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 3,
      dutyTextAm: 'የድርጅቱን ንብረት መመዝገብ፣ መለየትና መጠበቅ።',
      linkedRecordType: 'inventory',
      guidanceAm: 'የመዝሙር መሣሪያዎች፣ አልባሳት፣ መጻሕፍትና የቢሮ ዕቃዎች ቆጠራና መለያ ቁጥር።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 4,
      dutyTextAm: 'ንብረት ሲገባና ሲወጣ በተገቢው ሰነድ መመዝገብ።',
      linkedRecordType: 'property_io',
      guidanceAm: 'የንብረት መግቢያ (Check-In) እና መውጫ (Check-Out) የርክክብ ሰነዶች።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 5,
      dutyTextAm: 'የሒሳብ ሰነዶችን፣ ደረሰኞችንና የንብረት መዝገቦችን በአግባቡ ማስቀመጥ።',
      linkedRecordType: 'expense',
      guidanceAm: 'የወጪና የገቢ ደረሰኝ ቁጥሮች እና የኦዲት ማጣቀሻ ማህደሮች።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 6,
      dutyTextAm: 'የገቢ፣ ወጪና ንብረት ሪፖርቶችን በየጊዜው ማዘጋጀት።',
      linkedRecordType: 'financial_report',
      guidanceAm: 'ወርሃዊና ዓመታዊ የሒሳብ ሚዛን እና የንብረት ሪፖርት ዝግጅት።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 7,
      dutyTextAm: 'ግልጽነትንና ተጠያቂነትን በገንዘብና በንብረት አስተዳደር ማረጋገጥ።',
      linkedRecordType: 'financial_report',
      guidanceAm: 'ለኦዲትና ለጠቅላላ ጉባኤ የሚቀርብ የተረጋገጠ የግልጽነት ሪፖርት።',
      defaultStatus: 'completed',
      status: 'completed',
    },
  ],
  info_relations: [
    {
      dutyNumber: 1,
      dutyTextAm: 'ከድርጅቱና ከክፍሎቹ የሚወጡ መረጃዎችን መሰብሰብና ማደራጀት።',
      linkedRecordType: 'circular',
      guidanceAm: 'ከ7ቱ ክፍላት የሚላኩ የሥራ ሪፖርቶችና የውስጥ መረጃዎችን ማሰባሰብ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 2,
      dutyTextAm: 'የውስጥ የመረጃ ልውውጥንና የክፍሎች ግንኙነትን ማስተባበር።',
      linkedRecordType: 'circular',
      guidanceAm: 'የውስጥ ሰርኩላሮች፣ ማስታወሻዎችና የክፍላት መረጃ ልውውጥ ቅንጅት።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 3,
      dutyTextAm: 'ማስታወቂያዎችን፣ የዜና ዘገባዎችንና የመረጃ ጽሑፎችን ማዘጋጀት።',
      linkedRecordType: 'public_dispatch',
      guidanceAm: 'የበዓላት፣ የጉባኤያትና የወቅቱ መልዕክቶች ዜናና ማስታወቂያ ጽሑፍ።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 4,
      dutyTextAm: 'የፎቶግራፍ፣ የቪዲዮ፣ የግራፊክስ ዲዛይንና የሚዲያ ሥራዎችን ማከናወን።',
      linkedRecordType: 'media_production',
      guidanceAm: 'ፖስተሮች፣ የበዓል ፎቶግራፎች፣ የድምፅና የቪዲዮ ቅጂ ሥራዎች።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 5,
      dutyTextAm: 'የድርጅቱን የተከናወኑ ሥራዎችና የመርሐ ግብሮች መረጃ በሥርዓት ማስቀመጥ።',
      linkedRecordType: 'archive_log',
      guidanceAm: 'የተጠናቀቁ ሥራዎች ዲጂታል ታሪክና የመርሐ ግብር ማህደር።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 6,
      dutyTextAm: 'በተፈቀደው ሥርዓት መሠረት መረጃዎችን ለአባላትና ለሕዝብ ማሰራጨት።',
      linkedRecordType: 'public_dispatch',
      guidanceAm: 'በተፈቀደ አግባብ ለአባላትና ለምእመናን የሚደርሱ ይፋዊ መልዕክቶች።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 7,
      dutyTextAm: 'የድርጅቱን መልካም ገጽታ የሚያጠናክሩ የመረጃና የሚዲያ ሥራዎችን ማቀድ።',
      linkedRecordType: 'union_report',
      guidanceAm: 'ከሰ/ት/ቤቶች አንድነት ጋር ግንኙነትና መልካም ገጽታ ግንባታ ዕቅድ።',
      defaultStatus: 'planned',
      status: 'pending',
    },
  ],
  planning_dev: [
    {
      dutyNumber: 1,
      dutyTextAm: 'የድርጅቱን የአጭር፣ የመካከለኛና የረጅም ጊዜ ዕቅዶች ማዘጋጀት።',
      linkedRecordType: 'strategic_goal',
      guidanceAm: 'የ2018–2021 ስልታዊ ዕቅድና ወቅታዊ የልማት ግቦች መዝገብ።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 2,
      dutyTextAm: 'የልማት ፍላጎቶችንና የሚያስፈልጉ ሀብቶችን መለየት።',
      linkedRecordType: 'resource_needs',
      guidanceAm: 'የሰው ኃይል፣ የገንዘብና የቁሳቁስ ፍላጎቶች ቅድመ ጥናትና ልየታ።',
      defaultStatus: 'planned',
      status: 'pending',
    },
    {
      dutyNumber: 3,
      dutyTextAm: 'አዳዲስ የልማት ፕሮጀክቶችንና የገቢ ማስገኛ ሐሳቦችን ማፍለቅ።',
      linkedRecordType: 'income_project',
      guidanceAm: 'ዘላቂ የገቢ ምንጭ የሚፈጥሩ የመጻሕፍት፣ የሥልጠናና የልማት ሐሳቦች።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 4,
      dutyTextAm: 'የልማት ሥራዎችን ከሚመለከታቸው ክፍሎች ጋር ማቀድና ማስተባበር።',
      linkedRecordType: 'dev_initiative',
      guidanceAm: 'ከሒሳብ፣ ከሰው ሀብትና ከሌሎች ክፍሎች ጋር የሚከናወን የጋራ የልማት ቅንጅት።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 5,
      dutyTextAm: 'የተያዙ ዕቅዶች አፈጻጸምን፣ የጊዜ ሰሌዳንና ውጤታማነትን መከታተል።',
      linkedRecordType: 'dev_initiative',
      guidanceAm: 'የየሩብ ዓመቱ የአፈጻጸም መቶኛ (%) እና የጊዜ ሰሌዳ ክትትል።',
      defaultStatus: 'active',
      status: 'in_progress',
    },
    {
      dutyNumber: 6,
      dutyTextAm: 'የልማት ፕሮጀክቶችን ወጪ፣ ጥቅምና ዘላቂነት መገምገም።',
      linkedRecordType: 'cost_benefit_review',
      guidanceAm: 'የፕሮጀክቶች የኢኮኖሚና መንፈሳዊ ፋይዳ እና የረጅም ጊዜ ዘላቂነት ግምገማ።',
      defaultStatus: 'completed',
      status: 'completed',
    },
    {
      dutyNumber: 7,
      dutyTextAm: 'በዕቅድ አፈጻጸም ላይ ሪፖርት ማዘጋጀትና ለአመራሩ የማሻሻያ ሐሳብ ማቅረብ።',
      linkedRecordType: 'charity_project',
      guidanceAm: 'ለሥራ አመራር ጉባኤ የሚቀርብ የዕቅድ አፈጻጸም ሪፖርትና የማሻሻያ ምክረ ሐሳብ።',
      defaultStatus: 'completed',
      status: 'completed',
    },
  ],
};

export function getDeptDutyDetails(dept: OfficialDepartment): DeptDutyDetail[] {
  return DEPT_DUTY_DETAILS[dept] || [];
}

