import { ChurchEvent, Mezmur, OfficialDepartment, Teaching } from '../types';

export interface DepartmentItem {
  id: OfficialDepartment;
  code: string;
  nameAm: string;
  nameEn: string;
  scheduleAm: string;
  scheduleEn: string;
  leadAm: string;
  leadEn: string;
  descAm: string;
  descEn: string;
  dutiesAm: string[];
  dutiesEn: string[];
}

export const DEPARTMENTS: DepartmentItem[] = [
  {
    id: 'education_training',
    code: '01',
    nameAm: 'ትምህርት እና ስልጠና ክፍል',
    nameEn: 'Education & Training Department',
    scheduleAm: 'እሑድ 2:30 – 4:00',
    scheduleEn: 'Sundays 8:30 AM – 10:00 AM',
    leadAm: 'መምህር ገብረ ሚካኤል',
    leadEn: 'Memhir Gebre Mikael',
    descAm:
      'በሰንበት ት/ቤቶች አንድነት ሥርዓተ ትምህርት መሠረት ትምህርተ ሃይማኖት፣ መጽሐፍ ቅዱስ፣ የቤተክርስቲያን ታሪክና የአገልጋዮች ስልጠና ይሰጣል።',
    descEn:
      'Teaches Orthodox doctrine, Holy Scripture, Church history, and leadership training aligned with the official EOTC Sunday School curriculum.',
    dutiesAm: [
      'የቀዳማይ፣ ካዕላይ፣ ሳልሣይ እና ራብዓይ ክፍሎች መደበኛ ትምህርት መምራት',
      'ተተኪ መምህራንንና ሰባክያነ ወንጌልን ማሰልጠን',
      'የመጻሕፍት ቤትና የጥናት ማህደርን ማደራጀት',
    ],
    dutiesEn: [
      'Deliver graded classes for Kedamay, Kaelay, Salsay, and Rabay levels',
      'Train emerging teachers and Sunday School instructors',
      'Curate library study guides and doctrinal archives',
    ],
  },
  {
    id: 'mezmur_arts',
    code: '02',
    nameAm: 'መዝሙር እና ሥነ ጥበባት ክፍል',
    nameEn: 'Mezmur & Sacred Arts Department',
    scheduleAm: 'ቅዳሜ 9:00 – 11:30',
    scheduleEn: 'Saturdays 3:00 PM – 5:30 PM',
    leadAm: 'ዲያቆን ተስፋዬ',
    leadEn: 'Deacon Tesfaye',
    descAm:
      'የቅዱስ ያሬድ ዜማ፣ የበዓላትና የዘወትር መዝሙራት ልምምድ እንዲሁም የቤተክርስቲያን ሥነ-ጥበብና መንፈሳዊ ድራማ ያዘጋጃል።',
    descEn:
      'Leads St. Yared liturgical hymnody, Kabaro & Tsenatsil choir rehearsals, sacred poetry, and Christian dramatic arts.',
    dutiesAm: [
      'ሳምንታዊ የመዘምራን እና የዜማ መሳሪያዎች ልምምድ',
      'ለወርሃዊና ዓመታዊ ክብረ በዓላት ወረብና መዝሙር ማቅረብ',
      'መንፈሳዊ ሥነ-ጽሑፍ፣ ግጥምና ሥነ-ጥበባትን ማጎልበት',
    ],
    dutiesEn: [
      'Conduct weekly choir and traditional instrument rehearsals',
      'Lead liturgical hymns for monthly and annual feast days',
      'Foster sacred literature, poetry, and spiritual arts',
    ],
  },
  {
    id: 'hr_admin',
    code: '03',
    nameAm: 'የሰው ሀብት አስተዳደር ክፍል',
    nameEn: 'Human Resources Administration Department',
    scheduleAm: 'ቅዳሜና እሑድ',
    scheduleEn: 'Saturdays & Sundays',
    leadAm: 'እህት ማርታ',
    leadEn: 'Sister Marta',
    descAm:
      'አዳዲስ አባላትን መመዝገብ፣ የአባላትን መረጃ ማደራጀት፣ የተማሪዎችን ተሳትፎ መከታተል እና የክፍል ምደባን ያከናውናል።',
    descEn:
      'Manages member enrollment, maintains member records, tracks attendance, and assigns members across service departments.',
    dutiesAm: [
      'የአዲስ አባላት ምዝገባና የማንነት መዝገብ መያዝ',
      'በየክፍሉ ያሉ አገልጋዮችን ምደባና ክትትል ማድረግ',
      'የአባላትን መንፈሳዊ ተሳትፎና አንድነት ማጠናከር',
    ],
    dutiesEn: [
      'Onboard new students and maintain membership directories',
      'Coordinate department placements and service rosters',
      'Support member care and spiritual fellowship retention',
    ],
  },
  {
    id: 'program_gubae',
    code: '04',
    nameAm: 'መርሐ ግብርና ጉባኤያት ክፍል',
    nameEn: 'Program & Assemblies Department',
    scheduleAm: 'ዘወትር እሑድ 2:00 – 5:30',
    scheduleEn: 'Sundays 8:00 AM – 11:30 AM',
    leadAm: 'ዲያቆን ዳዊት',
    leadEn: 'Deacon Dawit',
    descAm:
      'ሳምንታዊ ጉባኤያትን፣ የበዓላት መርሐግብሮችን፣ መንፈሳዊ ጉዞዎችን እና ልዩ የአውደ ምሕረት ዝግጅቶችን ያቀናጃል።',
    descEn:
      'Organizes weekly Sunday Gubae gatherings, annual parish feast programs, pilgrimages, and special liturgical assemblies.',
    dutiesAm: [
      'ሳምንታዊ የእሑድ መደበኛ ጉባኤ መርሐግብር ማዘጋጀት',
      'መንፈሳዊ ጉዞዎችንና የወጣቶች ጉባኤያትን ማስተባበር',
      'የበዓላት አቀባበልና የመድረክ ሥነ-ሥርዓት መምራት',
    ],
    dutiesEn: [
      'Prepare weekly Sunday School Gubae schedules',
      'Coordinate spiritual pilgrimages and youth conferences',
      'Manage feast-day assembly hospitality and staging',
    ],
  },
  {
    id: 'finance_property',
    code: '05',
    nameAm: 'ሒሳብ እና ንብረት አስተዳደር ክፍል',
    nameEn: 'Finance & Property Administration Department',
    scheduleAm: 'ማክሰኞ እና እሑድ',
    scheduleEn: 'Tuesdays & Sundays',
    leadAm: 'ወንድም አበበ',
    leadEn: 'Brother Abebe',
    descAm:
      'የሰንበት ት/ቤቱን ገቢና ወጪ በታማኝነት ይመዘግባል፤ ንዋያተ ቅዱሳትን፣ የመዝሙር መሳሪያዎችንና መጻሕፍትን ይጠብቃል።',
    descEn:
      'Stewards Sunday School finances transparently and safeguards liturgical items, choir instruments, books, and parish property.',
    dutiesAm: [
      'የአባላት መዋጮና የበጎ አድራጎት ገቢ ወጪ መመዝገብ',
      'የመዝሙር መሳሪያዎችን፣ አልባሳትንና መጻሕፍትን መቆጠር',
      'ለቁጥጥር ጉባኤ ወቅታዊ የሒሳብ ሪፖርት ማቅረብ',
    ],
    dutiesEn: [
      'Record member contributions and ministry disbursements',
      'Inventory choir instruments, vestments, and books',
      'Submit transparent reports to the Audit Council',
    ],
  },
  {
    id: 'info_relations',
    code: '06',
    nameAm: 'መረጃ እና የውስጥ ግንኙነት ክፍል',
    nameEn: 'Information & Internal Relations Department',
    scheduleAm: 'ረቡዕ እና እሑድ',
    scheduleEn: 'Wednesdays & Sundays',
    leadAm: 'መምህርት ሰላም',
    leadEn: 'Memhirt Selam',
    descAm:
      'ወቅታዊ መረጃዎችንና ማስታወቂያዎችን ለአባላት ያደርሳል፤ የሰንበት ት/ቤቱን ድረ-ገጽ፣ ማህደርና ከሌሎች አጥቢያዎች ጋር ያለውን ግንኙነት ይመራል።',
    descEn:
      'Distributes official announcements, manages digital archives and this portal, and coordinates sister-parish and union relations.',
    dutiesAm: [
      'የድረ-ገጽ እና የዲጂታል ማስታወቂያዎችን መረጃ ማዘመን',
      'ከወረዳና ከሀገረ ስብከት ሰ/ት/ቤቶች አንድነት ጋር መገናኘት',
      'የፎቶ፣ የድምፅና የታሪክ ሰነዶችን በማህደር ማስቀመጥ',
    ],
    dutiesEn: [
      'Publish timely parish notices and maintain the web portal',
      'Liaise with Diocese and Global Sunday School Union bodies',
      'Archive photography, recordings, and historical records',
    ],
  },
  {
    id: 'planning_dev',
    code: '07',
    nameAm: 'ዕቅድ እና ልማት ክፍል',
    nameEn: 'Planning & Development Department',
    scheduleAm: 'ወርሃዊ በ12',
    scheduleEn: 'Monthly on the 12th',
    leadAm: 'ወንድም ዮሐንስ',
    leadEn: 'Brother Yohannes',
    descAm:
      'የሰንበት ት/ቤቱን ዓመታዊ ስልታዊ ዕቅድ ያዘጋጃል፤ የልማትና የበጎ አድራጎት ሥራዎችን በመምራት አቅመ ደካሞችንና ተማሪዎችን ይደግፋል።',
    descEn:
      'Prepares annual strategic plans, leads parish development initiatives, and coordinates charity outreach for students and elders.',
    dutiesAm: [
      'ዓመታዊ የሰንበት ት/ቤቱን ዕቅድና ግብ ማዘጋጀት',
      'የአቅመ ደካሞች ጉብኝትና የተማሪዎች ድጋፍ ማስተባበር',
      'የደብሩን ዘላቂ ልማትና የገቢ ማስገኛ ፕሮጀክቶች መምራት',
    ],
    dutiesEn: [
      'Draft annual and multi-year strategic ministry plans',
      'Coordinate elderly care visits and student support funds',
      'Develop sustainable parish growth projects',
    ],
  },
];

export const STARTER_TEACHINGS: Omit<Teaching, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [];

export const STARTER_MEZMURS: Omit<Mezmur, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [];

export const STARTER_EVENTS: Omit<ChurchEvent, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>[] = [];
